import type { Group } from '@/types'
import { normalize } from '@/lib/format'
import { ApiError } from './auth'
import { delay, newId, read, todayISO, write } from './mock/db'
import { pushNotification } from './notifications'

export function getGroupSync(id: string) {
  return read().groups.find((g) => g.id === id) ?? null
}

export async function getGroup(id: string) {
  return delay(getGroupSync(id))
}

/** Nhóm sinh viên đang tham gia */
export function listMyGroupsSync(studentId: string) {
  return read().groups.filter((g) => g.members.some((m) => m.studentId === studentId))
}

export async function listMyGroups(studentId: string) {
  return delay(listMyGroupsSync(studentId))
}

/** Lời mời vào nhóm sinh viên nhận được */
export async function listGroupInvites(studentId: string) {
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

/** Chấp nhận lời mời -> trở thành thành viên */
export async function acceptGroupInvite(groupId: string, studentId: string) {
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
  write((db) => {
    const g = db.groups.find((x) => x.id === groupId)
    if (g) g.invites = g.invites.filter((i) => i.studentId !== studentId)
  })
  return delay(true)
}

/** Trưởng nhóm mời thành viên */
export async function inviteToGroup(groupId: string, studentId: string, invitedBy: string) {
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
  return declineGroupInvite(groupId, studentId)
}

/** Gắn sản phẩm của thành viên vào nhóm (tab "Sản phẩm" trong popup chi tiết nhóm) */
export async function attachProductToGroup(groupId: string, productId: string) {
  write((db) => {
    const p = db.products.find((x) => x.id === productId)
    if (p) p.groupId = groupId
  })
  return delay(true)
}

/** Sản phẩm của các thành viên chưa thuộc nhóm này */
export async function listAttachableProducts(groupId: string) {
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
