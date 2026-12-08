import type { Connection, Session } from '@/types'
import { matches } from '@/lib/format'
import { ApiError } from './errors'
import { delay, newId, nowISO, prime, read, todayISO, write, type MockDB } from './mock/db'
import { pushNotification } from './notifications'
import { BACKEND } from './backend/config'
import { act, call, ensure, remember } from './backend/client'
import { uploadAttachments } from './backend/upload'
import {
  acceptConnectionAction,
  approveProposalAction,
  cancelConnectionAction,
  completeConnectionAction,
  createConnectionAction,
  rejectConnectionAction,
  reportProgressAction,
  updateConnectionRequestAction,
  withdrawConnectionAction,
} from '@/server/bridge/actions'

/* ------------------------------------------------------------------ */
/* Ai đứng ở bên nào của kết nối                                       */
/* ------------------------------------------------------------------ */

export function isCompanySide(c: Connection, s: Session) {
  return s.role === 'company' && c.companyId === s.userId
}

export function isStudentSide(c: Connection, s: Session) {
  if (s.role !== 'student') return false
  if (c.student.studentId === s.userId) return true
  const g = c.student.groupId ? read().groups.find((x) => x.id === c.student.groupId) : null
  if (BACKEND && c.student.groupId && !g) ensure('groups', c.student.groupId)
  return !!g?.members.some((m) => m.studentId === s.userId)
}

/** Sinh viên được thao tác thay cho nhóm: cá nhân gửi, người tạo yêu cầu hoặc Trưởng nhóm */
export function canActForStudentSide(c: Connection, s: Session) {
  if (!isStudentSide(c, s)) return false
  if (c.student.studentId === s.userId || c.createdBy === s.userId) return true
  const g = c.student.groupId ? read().groups.find((x) => x.id === c.student.groupId) : null
  return !!g?.members.some((m) => m.studentId === s.userId && m.role === 'leader')
}

/**
 * Ai được cập nhật tiến độ: kết nối của nhóm -> chỉ Trưởng nhóm; kết nối cá nhân -> chính sinh viên đó.
 * Doanh nghiệp chỉ xem.
 */
export function canReportProgress(c: Connection, s: Session) {
  if (s.role !== 'student') return false
  if (!c.student.groupId) return c.student.studentId === s.userId
  const g = read().groups.find((x) => x.id === c.student.groupId)
  return !!g?.members.some((m) => m.studentId === s.userId && m.role === 'leader')
}

export function isParticipant(c: Connection, s: Session) {
  return isCompanySide(c, s) || isStudentSide(c, s)
}

/** sent = mình là bên gửi yêu cầu | received = mình là bên nhận */
export function getDirection(c: Connection, s: Session): 'sent' | 'received' {
  return c.initiator === s.role ? 'sent' : 'received'
}

/** Tên bên sinh viên (nhóm hoặc cá nhân) */
export function studentPartyName(c: Connection, db: MockDB = read()) {
  if (BACKEND) ensure(c.student.groupId ? 'groups' : 'students', c.student.groupId ?? c.student.studentId)
  if (c.student.groupId) return db.groups.find((g) => g.id === c.student.groupId)?.name ?? 'Nhóm sinh viên'
  return db.students.find((s) => s.id === c.student.studentId)?.name ?? 'Sinh viên'
}

/* ------------------------------------------------------------------ */
/* Đọc                                                                 */
/* ------------------------------------------------------------------ */

// U-21: trang Tiến trình kết nối dùng 3 tab pending / active / other (sent, received là bộ lọc con của pending)
export type ConnectionTab = 'all' | 'pending' | 'sent' | 'received' | 'active' | 'other'

export function listMyConnectionsSync(session: Session) {
  return read()
    .connections.filter((c) => isParticipant(c, session))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function listMyConnections(session: Session, tab: ConnectionTab = 'all', query = '') {
  if (BACKEND) {
    const res = await call('listMyConnections')
    remember(res.entities)
    prime({ connections: res.connections }, ['connections'])
  }
  const db = read()
  let items = listMyConnectionsSync(session)
  if (tab === 'pending') items = items.filter((c) => c.status === 'pending')
  if (tab === 'sent')
    items = items.filter((c) => c.status === 'pending' && getDirection(c, session) === 'sent')
  if (tab === 'received')
    items = items.filter((c) => c.status === 'pending' && getDirection(c, session) === 'received')
  if (tab === 'active') items = items.filter((c) => c.status === 'in_progress')
  if (tab === 'other') items = items.filter((c) => !['pending', 'in_progress'].includes(c.status))
  items = items.filter((c) =>
    matches(
      query,
      c.title,
      c.id,
      studentPartyName(c, db),
      db.companies.find((x) => x.id === c.companyId)?.name,
    ),
  )
  return delay(items)
}

export async function getConnection(id: string) {
  if (BACKEND) {
    const res = await call('getConnection', id)
    if (!res) return null
    remember(res.entities)
    prime({ connections: [res.connection] })
    return res.connection
  }
  return delay(read().connections.find((c) => c.id === id) ?? null)
}

export function connectionStats(session: Session) {
  const items = listMyConnectionsSync(session)
  const active = items.filter((c) => c.status === 'in_progress')
  return {
    total: items.length,
    pending: items.filter((c) => c.status === 'pending').length,
    pendingReceived: items.filter((c) => c.status === 'pending' && getDirection(c, session) === 'received')
      .length,
    active: active.length,
    avgProgress: active.length
      ? Math.round(
          active.reduce((sum, c) => sum + (c.stage === 1 ? 0 : c.stage === 3 ? 100 : c.progress), 0) /
            active.length,
        )
      : 0,
    completed: items.filter((c) => c.status === 'completed').length,
    excellent: items.filter((c) => c.status === 'completed' && (c.completion?.rating ?? 0) >= 5).length,
  }
}

/** Kết nối còn hiệu lực giữa người dùng và bài toán/sản phẩm (để đổi nút "Đã gửi kết nối") */
export function findOpenConnectionSync(session: Session, target: { problemId?: string; productId?: string }) {
  return (
    read().connections.find(
      (c) =>
        (target.problemId ? c.problemId === target.problemId : c.productId === target.productId) &&
        ['pending', 'in_progress'].includes(c.status) &&
        isParticipant(c, session),
    ) ?? null
  )
}

/* ------------------------------------------------------------------ */
/* Thông báo cho bên còn lại                                            */
/* ------------------------------------------------------------------ */

function notifyOtherSide(
  db: MockDB,
  c: Connection,
  actor: Session,
  title: string,
  body: string,
  badge = 'KN',
) {
  const tone = badge === 'TC' ? 'danger' : badge === 'HT' ? 'success' : 'info'
  const targets: string[] = []
  if (actor.role === 'company') {
    if (c.student.studentId) targets.push(c.student.studentId)
    const g = c.student.groupId ? db.groups.find((x) => x.id === c.student.groupId) : null
    g?.members.forEach((m) => targets.push(m.studentId))
  } else {
    targets.push(c.companyId)
  }
  // U-01: bấm thông báo -> trang Tiến trình kết nối, mở luôn popup của kết nối này
  new Set(targets).forEach((userId) =>
    pushNotification(db, {
      userId,
      category: 'connection',
      badge,
      tone,
      title,
      body,
      href: `/connections?open=${c.id}`,
    }),
  )
}

function mutate(id: string, actor: Session, fn: (c: Connection, db: MockDB) => void) {
  write((db) => {
    const c = db.connections.find((x) => x.id === id)
    if (!c) return
    fn(c, db)
    c.updatedAt = nowISO()
  })
}

/* ------------------------------------------------------------------ */
/* Luồng 4: Tạo yêu cầu kết nối                                        */
/* ------------------------------------------------------------------ */

export interface ProblemConnectionInput {
  mode: 'individual' | 'group'
  groupId?: string
}

/** Sinh viên gửi yêu cầu tới bài toán (cá nhân hoặc đại diện nhóm) */
export async function createProblemConnection(
  problemId: string,
  session: Session,
  input: ProblemConnectionInput,
) {
  if (BACKEND) {
    if (input.mode === 'group' && !input.groupId) throw new ApiError('Vui lòng chọn một nhóm.', 'groupId')
    return act(createConnectionAction({ problemId, mode: input.mode, groupId: input.groupId }))
  }
  const db = read()
  const problem = db.problems.find((p) => p.id === problemId)
  if (!problem) throw new ApiError('Bài toán không tồn tại.')
  if (input.mode === 'group' && !input.groupId) throw new ApiError('Vui lòng chọn một nhóm.', 'groupId')
  const party = input.mode === 'group' ? { groupId: input.groupId } : { studentId: session.userId }
  const duplicated = db.connections.some(
    (c) =>
      c.problemId === problemId &&
      ['pending', 'in_progress'].includes(c.status) &&
      (party.groupId ? c.student.groupId === party.groupId : c.student.studentId === party.studentId),
  )
  if (duplicated) throw new ApiError('Bạn (hoặc nhóm) đã gửi yêu cầu kết nối tới bài toán này.')

  const id = newId('cn')
  write((d) => {
    const c: Connection = {
      id,
      target: 'problem',
      problemId,
      companyId: problem.companyId,
      student: party,
      initiator: 'student',
      createdBy: session.userId,
      title: problem.title,
      context: problem.summary,
      proposal: 'Nhóm sẽ gửi đề cương chi tiết sau khi doanh nghiệp chấp nhận kết nối.',
      resources: [],
      status: 'pending',
      stage: 1,
      progress: 0,
      createdAt: todayISO(),
      updatedAt: nowISO(),
    }
    d.connections.unshift(c)
    notifyOtherSide(
      d,
      c,
      session,
      'Yêu cầu kết nối mới',
      `${studentPartyName(c, d)} gửi đề xuất cho bài toán “${problem.title}”.`,
    )
  })
  return delay(id, 300)
}

/** Doanh nghiệp gửi yêu cầu tới sản phẩm (tới nhóm sở hữu sản phẩm, hoặc sinh viên đăng sản phẩm cá nhân) */
export async function createProductConnection(productId: string, session: Session) {
  if (BACKEND) return act(createConnectionAction({ productId }))
  const db = read()
  const product = db.products.find((p) => p.id === productId)
  if (!product) throw new ApiError('Sản phẩm không tồn tại.')
  if (findOpenConnectionSync(session, { productId }))
    throw new ApiError('Bạn đã gửi yêu cầu kết nối tới sản phẩm này.')
  const company = db.companies.find((c) => c.id === session.userId)
  const id = newId('cn')
  write((d) => {
    const c: Connection = {
      id,
      target: 'product',
      productId,
      companyId: session.userId,
      // U-03: sản phẩm cá nhân (không có nhóm) -> kết nối gửi tới chính sinh viên đăng sản phẩm
      student: product.groupId ? { groupId: product.groupId } : { studentId: product.authorIds[0] },
      initiator: 'company',
      createdBy: session.userId,
      title: product.title,
      context: `${company?.name ?? 'Doanh nghiệp'} quan tâm tới sản phẩm “${product.title}” và mong muốn hợp tác phát triển, thử nghiệm trên dữ liệu thực tế.`,
      proposal: product.summary,
      resources: [],
      status: 'pending',
      stage: 1,
      progress: 0,
      createdAt: todayISO(),
      updatedAt: nowISO(),
    }
    d.connections.unshift(c)
    notifyOtherSide(
      d,
      c,
      session,
      product.groupId ? 'Doanh nghiệp tạo kết nối với sản phẩm của nhóm' : 'Doanh nghiệp tạo kết nối với sản phẩm của bạn',
      `${company?.name} vừa gửi yêu cầu kết nối tới ${studentPartyName(c, d)}.`,
    )
  })
  return delay(id, 300)
}

/* ------------------------------------------------------------------ */
/* Luồng 5 & 6: Xóa / chỉnh sửa yêu cầu (bên gửi, khi còn chờ phản hồi)  */
/* ------------------------------------------------------------------ */

export async function withdrawConnection(id: string, session: Session) {
  if (BACKEND) {
    await act(withdrawConnectionAction(id))
    return true
  }
  write((db) => {
    const c = db.connections.find((x) => x.id === id)
    if (!c || c.status !== 'pending' || getDirection(c, session) !== 'sent') return
    db.connections = db.connections.filter((x) => x.id !== id)
    notifyOtherSide(
      db,
      c,
      session,
      'Yêu cầu kết nối đã được rút',
      `Yêu cầu “${c.title}” đã được bên gửi rút lại.`,
      'HT',
    )
  })
  return delay(true)
}

export async function updateConnectionRequest(
  id: string,
  session: Session,
  patch: Pick<Connection, 'context' | 'proposal'> & { resourcesText: string },
) {
  if (BACKEND) return act(updateConnectionRequestAction(id, patch))
  mutate(id, session, (c) => {
    if (c.status !== 'pending') return
    c.context = patch.context.trim()
    c.proposal = patch.proposal.trim()
    c.resources = patch.resourcesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
  })
  return delay(true)
}

/* ------------------------------------------------------------------ */
/* Bên nhận phản hồi                                                    */
/* ------------------------------------------------------------------ */

export async function acceptConnection(id: string, session: Session) {
  if (BACKEND) return act(acceptConnectionAction(id))
  mutate(id, session, (c, db) => {
    if (c.status !== 'pending') return
    c.status = 'in_progress'
    c.stage = 1
    notifyOtherSide(
      db,
      c,
      session,
      'Yêu cầu kết nối được chấp nhận',
      `“${c.title}” đã chuyển sang giai đoạn triển khai.`,
    )
  })
  return delay(true)
}

export async function rejectConnection(id: string, session: Session, reason: string, note: string) {
  if (BACKEND) return act(rejectConnectionAction(id, reason, note))
  mutate(id, session, (c, db) => {
    if (!['pending', 'in_progress'].includes(c.status)) return
    c.status = 'rejected'
    c.rejectReason = reason
    c.rejectNote = note
    notifyOtherSide(db, c, session, 'Yêu cầu kết nối bị từ chối', `“${c.title}”: ${reason}.`, 'TC')
  })
  return delay(true)
}

/* ------------------------------------------------------------------ */
/* Tiến trình (3 giai đoạn)                                              */
/* ------------------------------------------------------------------ */

/** Giai đoạn 1: doanh nghiệp phê duyệt proposal */
export async function approveProposal(id: string, session: Session) {
  if (BACKEND) return act(approveProposalAction(id))
  mutate(id, session, (c, db) => {
    if (c.status !== 'in_progress' || c.stage !== 1) return
    c.stage = 2
    c.progress = 0
    notifyOtherSide(
      db,
      c,
      session,
      'Proposal đã được phê duyệt',
      `Bắt đầu giai đoạn Thực hiện cho “${c.title}”.`,
      'OK',
    )
  })
  return delay(true)
}

/** Giai đoạn 2: bên sinh viên báo cáo tiến độ (25% / 50% / 75% / 100%) */
export async function reportProgress(id: string, session: Session) {
  if (BACKEND) return act(reportProgressAction(id))
  mutate(id, session, (c, db) => {
    if (c.status !== 'in_progress' || c.stage !== 2) return
    if (!canReportProgress(c, session)) throw new ApiError('Chỉ Trưởng nhóm được cập nhật tiến độ.')
    if (c.progress >= 100) {
      c.stage = 3
      notifyOtherSide(
        db,
        c,
        session,
        'Hoàn tất giai đoạn thực hiện',
        `“${c.title}” đã sẵn sàng bàn giao.`,
        'OK',
      )
      return
    }
    c.progress = Math.min(100, c.progress + 25)
    notifyOtherSide(db, c, session, 'Cập nhật tiến độ', `“${c.title}” đã đạt ${c.progress}% tiến độ.`)
  })
  return delay(true)
}

/** Luồng 7: Hoàn thành kết nối (doanh nghiệp đánh giá & kết thúc) */
export async function completeConnection(
  id: string,
  session: Session,
  completion: NonNullable<Connection['completion']>,
) {
  if (BACKEND) return act(completeConnectionAction(id, completion))
  mutate(id, session, (c, db) => {
    if (c.status !== 'in_progress') return
    c.status = 'completed'
    c.stage = 3
    c.progress = 100
    c.completion = completion
    notifyOtherSide(
      db,
      c,
      session,
      'Kết nối đã hoàn thành',
      `${db.companies.find((x) => x.id === c.companyId)?.name} xác nhận hoàn thành hợp tác và để lại đánh giá ${completion.rating}/5.`,
      'HT',
    )
  })
  return delay(true)
}

/** Luồng 8: Hủy kết nối (cả hai bên, khi đang triển khai) */
/** Hủy khi đang triển khai. L-16: chế độ BACKEND bắt buộc kèm biên bản thỏa thuận chấm dứt (tải lên trước khi hủy) */
export async function cancelConnection(
  id: string,
  session: Session,
  reason: string,
  note: string,
  agreement?: { name: string; size: string; file?: File },
) {
  if (BACKEND) {
    if (!agreement?.file) throw new ApiError('Hãy đính kèm biên bản thỏa thuận chấm dứt hợp tác.', 'cancelFiles')
    await uploadAttachments('connection', id, [agreement], 'termination_agreement')
    return act(cancelConnectionAction(id, reason, note))
  }
  mutate(id, session, (c, db) => {
    if (c.status !== 'in_progress') return
    c.status = 'cancelled'
    c.cancelReason = reason
    c.cancelNote = note
    c.cancelledBy = session.role
    notifyOtherSide(db, c, session, 'Kết nối đã bị hủy', `“${c.title}”: ${reason}.`, 'TC')
  })
  return delay(true)
}
