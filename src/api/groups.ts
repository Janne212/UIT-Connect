import type { Group } from '@/types'
import { normalize } from '@/lib/format'
import { GROUP_MAX_MEMBERS } from '@/lib/constants'
import { ApiError } from './errors'
import { delay, newId, prime, read, todayISO, write } from './mock/db'
import { pushNotification } from './notifications'
import { BACKEND } from './backend/config'
import { act, call, ensure, remember } from './backend/client'
import {
  createGroupAction,
  joinGroupByCodeAction,
  leaveGroupAction,
  respondGroupInviteAction,
  setGroupJoinCodeAction,
  teamMemberAction,
} from '@/server/bridge/actions'

export function getGroupSync(id: string) {
  const g = read().groups.find((g) => g.id === id) ?? null
  if (BACKEND && !g) ensure('groups', id)
  return g
}

export async function getGroup(id: string) {
  if (BACKEND) {
    const res = await call('getGroup', id)
    if (!res) return null
    remember({ groups: [res.group], students: res.students })
    return res.group
  }
  return delay(getGroupSync(id))
}

/** Nhóm sinh viên đang tham gia */
export function listMyGroupsSync(studentId: string) {
  return read().groups.filter((g) => g.members.some((m) => m.studentId === studentId))
}

export async function listMyGroups(studentId: string) {
  if (BACKEND) {
    const groups = await call('listGroupsOf', studentId)
    remember({ groups })
    return groups
  }
  return delay(listMyGroupsSync(studentId))
}

/** Lời mời vào nhóm sinh viên nhận được (L-31: lời mời đã từ chối / hết hạn không hiện) */
export async function listGroupInvites(studentId: string) {
  if (BACKEND) {
    const res = await call('listGroupInvites')
    remember({ students: res.students })
    prime({ groups: res.groups })
    return res.groups
  }
  return delay(read().groups.filter((g) => g.invites.some((i) => i.studentId === studentId)))
}

export function isLeader(group: Group, studentId: string) {
  return group.members.some((m) => m.studentId === studentId && m.role === 'leader')
}

/** Tên nhóm đã có người dùng chưa (không phân biệt hoa thường, dấu) */
export function isGroupNameTaken(name: string) {
  const n = normalize(name.trim())
  return !!n && read().groups.some((g) => normalize(g.name) === n)
}

/** Tạo nhóm: người tạo là Trưởng nhóm. Tên nhóm không được trùng. */
export async function createGroup(studentId: string, name: string, description: string) {
  if (BACKEND) return act(createGroupAction(name, description))
  if (!name.trim()) throw new ApiError('Vui lòng nhập tên nhóm.', 'name')
  if (isGroupNameTaken(name))
    throw new ApiError(`Tên nhóm “${name.trim()}” đã tồn tại, vui lòng chọn tên khác.`, 'name')
  const id = newId('g')
  write((db) => {
    db.groups.unshift({
      id,
      name: name.trim(),
      description: description.trim(),
      type: 'Nhóm nghiên cứu học thuật',
      members: [{ studentId, role: 'leader', joinedAt: todayISO() }],
      invites: [],
      inviteCode: `UIT-${name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      createdAt: todayISO(),
    })
  })
  return delay(id)
}

/**
 * U-50: nhóm đủ GROUP_MAX_MEMBERS thành viên thì không nhận thêm (mời: tính cả lời mời đang chờ, để không mời quá số chỗ).
 * Chế độ Supabase chỉ kiểm theo bộ nhớ đệm (database chưa có ràng buộc, docs/TRANG-THAI.md mục 21).
 */
function ensureGroupHasRoom(g: Group | null | undefined, countInvites: boolean) {
  if (!g) return
  const taken = g.members.length + (countInvites ? g.invites.length : 0)
  if (taken >= GROUP_MAX_MEMBERS)
    throw new ApiError(
      countInvites && g.members.length < GROUP_MAX_MEMBERS
        ? `Nhóm đã đủ ${GROUP_MAX_MEMBERS} thành viên (tính cả lời mời đang chờ). Thu hồi bớt lời mời để mời người khác.`
        : `Nhóm đã đủ ${GROUP_MAX_MEMBERS} thành viên.`,
    )
}

/** Chấp nhận lời mời -> trở thành thành viên */
export async function acceptGroupInvite(groupId: string, studentId: string) {
  ensureGroupHasRoom(getGroupSync(groupId), false)
  if (BACKEND) return act(respondGroupInviteAction(groupId, true))
  write((db) => {
    const g = db.groups.find((x) => x.id === groupId)
    if (!g) return
    g.invites = g.invites.filter((i) => i.studentId !== studentId)
    if (!g.members.some((m) => m.studentId === studentId)) {
      g.members.push({ studentId, role: 'member', joinedAt: todayISO() })
    }
    const s = db.students.find((x) => x.id === studentId)
    g.members
      .filter((m) => m.role === 'leader')
      .forEach((m) =>
        pushNotification(db, {
          userId: m.studentId,
          category: 'group',
          badge: 'NH',
          tone: 'info',
          title: 'Thành viên mới',
          body: `${s?.name ?? 'Một sinh viên'} đã nhận lời mời tham gia ${g.name}.`,
          href: '/groups',
        }),
      )
  })
  return delay(true)
}

export async function declineGroupInvite(groupId: string, studentId: string) {
  if (BACKEND) return act(respondGroupInviteAction(groupId, false))
  write((db) => {
    const g = db.groups.find((x) => x.id === groupId)
    if (g) g.invites = g.invites.filter((i) => i.studentId !== studentId)
  })
  return delay(true)
}

/** Trưởng nhóm mời thành viên */
export async function inviteToGroup(groupId: string, studentId: string, invitedBy: string) {
  ensureGroupHasRoom(getGroupSync(groupId), true)
  if (BACKEND) return act(teamMemberAction('invite', groupId, studentId))
  write((db) => {
    const g = db.groups.find((x) => x.id === groupId)
    if (!g) return
    if (g.members.some((m) => m.studentId === studentId) || g.invites.some((i) => i.studentId === studentId))
      return
    g.invites.push({ studentId, invitedBy, sentAt: todayISO() })
    pushNotification(db, {
      userId: studentId,
      category: 'group',
      badge: 'NH',
      tone: 'info',
      title: 'Lời mời vào nhóm',
      body: `Bạn được mời tham gia nhóm ${g.name}.`,
      href: '/groups?tab=invites',
    })
  })
  return delay(true)
}

/** Thu hồi lời mời */
export async function revokeGroupInvite(groupId: string, studentId: string) {
  if (BACKEND) return act(teamMemberAction('remove', groupId, studentId))
  return declineGroupInvite(groupId, studentId)
}

/** Gắn sản phẩm của thành viên vào nhóm (tab "Sản phẩm" trong popup chi tiết nhóm) */
export async function attachProductToGroup(groupId: string, productId: string) {
  // L-18: sản phẩm thuộc nhóm đăng bài ngay từ đầu, không chuyển nhóm sau khi đăng
  if (BACKEND) throw new ApiError('Sản phẩm đã thuộc nhóm đăng bài, không chuyển sang nhóm khác được.')
  write((db) => {
    const p = db.products.find((x) => x.id === productId)
    if (p) p.groupId = groupId
  })
  return delay(true)
}

/** Sản phẩm của các thành viên chưa thuộc nhóm này */
export async function listAttachableProducts(groupId: string) {
  if (BACKEND) return []
  const db = read()
  const g = db.groups.find((x) => x.id === groupId)
  if (!g) return delay([])
  const memberIds = g.members.map((m) => m.studentId)
  return delay(
    db.products.filter((p) => p.groupId !== groupId && p.authorIds.some((a) => memberIds.includes(a))),
  )
}

/** Thành viên rời nhóm (Trưởng nhóm không rời được khi nhóm còn thành viên khác) */
export async function leaveGroup(groupId: string, studentId: string) {
  // T-07: trưởng nhóm phải chuyển quyền trước nếu nhóm còn người; người cuối cùng rời thì nhóm giải tán
  if (BACKEND) return act(leaveGroupAction(groupId))
  const g = getGroupSync(groupId)
  if (g && isLeader(g, studentId) && g.members.length > 1) {
    throw new ApiError('Trưởng nhóm cần chuyển quyền trước khi rời nhóm.')
  }
  write((db) => {
    const grp = db.groups.find((x) => x.id === groupId)
    if (!grp) return
    grp.members = grp.members.filter((m) => m.studentId !== studentId)
    if (grp.members.length === 0) db.groups = db.groups.filter((x) => x.id !== groupId)
  })
  return delay(true)
}

/** Trưởng nhóm mời ra khỏi nhóm một thành viên */
export async function removeGroupMember(groupId: string, studentId: string) {
  if (BACKEND) return act(teamMemberAction('remove', groupId, studentId))
  write((db) => {
    const g = db.groups.find((x) => x.id === groupId)
    if (g) g.members = g.members.filter((m) => m.studentId !== studentId || m.role === 'leader')
  })
  return delay(true)
}

/** Trưởng nhóm chuyển quyền trưởng nhóm cho một thành viên */
export async function transferGroupLeader(groupId: string, studentId: string) {
  if (BACKEND) return act(teamMemberAction('transfer', groupId, studentId))
  write((db) => {
    const g = db.groups.find((x) => x.id === groupId)
    if (!g || !g.members.some((m) => m.studentId === studentId)) return
    g.members.forEach((m) => (m.role = m.studentId === studentId ? 'leader' : 'member'))
  })
  return delay(true)
}

/** T-08: vào nhóm bằng mã tham gia (đường dẫn /groups/join?code=…). Trả về id nhóm */
export async function joinGroupByCode(code: string, studentId: string) {
  if (BACKEND) return act(joinGroupByCodeAction(code))
  const g = read().groups.find((x) => x.inviteCode && x.inviteCode.toUpperCase() === code.trim().toUpperCase())
  if (!g) throw new ApiError('Mã tham gia không đúng hoặc đã bị tắt.', 'code')
  if (!g.members.some((m) => m.studentId === studentId)) {
    ensureGroupHasRoom(g, false)
    write((db) => {
      db.groups.find((x) => x.id === g.id)?.members.push({ studentId, role: 'member', joinedAt: todayISO() })
    })
  }
  return delay(g.id)
}

/** Trưởng nhóm bật (tạo mã mới) / tắt mã tham gia */
export async function setGroupJoinCode(groupId: string, enable: boolean) {
  if (BACKEND) return act(setGroupJoinCodeAction(groupId, enable))
  write((db) => {
    const g = db.groups.find((x) => x.id === groupId)
    if (g) g.inviteCode = enable ? Math.random().toString(36).slice(2, 8).toUpperCase() : ''
  })
  return delay(true)
}
