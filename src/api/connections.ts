import type {
  Attachment,
  Connection,
  ConnectionMail,
  ConnectionMailDelivery,
  ConnectionMailKind,
  Session,
} from '@/types'
import { daysLeft, matches } from '@/lib/format'
import { CONNECTION_TTL_DEFAULT_DAYS, CONNECTION_TTL_OPTIONS_DAYS } from '@/lib/constants'
import { ApiError } from './errors'
import { delay, newId, nowISO, prime, read, todayISO, write, type MockDB } from './mock/db'
import { storeMockFiles } from './mock/files'
import { pushNotification } from './notifications'
import { BACKEND } from './backend/config'
import { act, bootstrap, call, ensure, meta, refresh, remember } from './backend/client'
import { attachProposal, uploadAttachments } from './backend/upload'
import {
  acceptConnectionAction,
  approveProposalAction,
  cancelConnectionAction,
  completeConnectionAction,
  createConnectionAction,
  deliverConnectionMailAction,
  rejectConnectionAction,
  reportProgressAction,
  respondConnectionAction,
  sendConnectionRequestAction,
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

/**
 * U-52: kết nối đã hoàn thành cho tab "Kết nối đã hoàn thành" ở hồ sơ sinh viên (kết nối cá nhân + kết nối của các nhóm
 * sinh viên đang tham gia) và hồ sơ nhóm. Mới nhất trước.
 * Chế độ Supabase: lớp nối chưa có hàm đọc riêng. RLS của ConnectionRequest chỉ cho hai bên của kết nối (và giảng viên)
 * đọc, nên tạm lọc trong các kết nối của người đang xem: chủ hồ sơ / thành viên nhóm thấy đủ, người khác chỉ thấy kết
 * nối mình tham gia. Việc của backend: RPC đọc thông tin công khai của kết nối đã hoàn thành (docs/TRANG-THAI.md mục 21).
 */
export async function listCompletedConnections(target: { studentId?: string; groupId?: string }) {
  if (BACKEND && !meta.ready) await bootstrap()
  const db = read()
  const groupIds = target.groupId
    ? [target.groupId]
    : db.groups.filter((g) => g.members.some((m) => m.studentId === target.studentId)).map((g) => g.id)
  const items = db.connections
    .filter(
      (c) =>
        c.status === 'completed' &&
        ((!!target.studentId && c.student.studentId === target.studentId) ||
          (!!c.student.groupId && groupIds.includes(c.student.groupId))),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return BACKEND ? items : delay(items)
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

/** UC3: phản hồi lời mời của doanh nghiệp: kết nối nhóm -> chỉ Trưởng nhóm; cá nhân -> chính sinh viên được mời */
export function canRespondInvitation(c: Connection, s: Session) {
  return c.status === 'pending' && c.initiator === 'company' && canReportProgress(c, s)
}

/**
 * UC3: lời mời đang chờ của doanh nghiệp gửi mình / nhóm của mình cho bài toán (email mời mở thẳng trang bài toán).
 * Có nhiều lời mời (nhóm và cá nhân) thì ưu tiên lời mời mình được phản hồi.
 */
export function findInvitationSync(session: Session, problemId: string) {
  if (session.role !== 'student') return null
  const list = read().connections.filter(
    (c) => c.problemId === problemId && c.status === 'pending' && c.initiator === 'company' && isStudentSide(c, session),
  )
  return list.find((c) => canRespondInvitation(c, session)) ?? list[0] ?? null
}

/* ------------------------------------------------------------------ */
/* U-91: thành viên đang tham gia kết nối khác                          */
/* ------------------------------------------------------------------ */

/**
 * Mỗi sinh viên chỉ là thành viên của 1 kết nối đang triển khai (app.tg_participant_check). Chấp nhận kết nối nhóm thì
 * cả nhóm vào kết nối, nên một thành viên đang bận làm cả nhóm không nhận được kết nối mới. Giao diện dùng danh sách này
 * để cảnh báo trước khi gửi (database cũng chặn: trg_cr_busy_check) và khóa nút Chấp nhận / Đồng ý.
 */
export interface BusyMember {
  id: string
  name: string
}

function partyIds(db: MockDB, party: Connection['student']) {
  const g = party.groupId ? db.groups.find((x) => x.id === party.groupId) : null
  if (g) return g.members.map((m) => m.studentId)
  return party.studentId ? [party.studentId] : []
}

/** Chế độ dữ liệu mẫu: giống app.busy_students (trừ kết nối exceptId) */
function mockBusy(db: MockDB, ids: string[], exceptId?: string): BusyMember[] {
  const busy = new Set(
    db.connections
      .filter((c) => c.status === 'in_progress' && c.id !== exceptId)
      .flatMap((c) => partyIds(db, c.student)),
  )
  return [...new Set(ids)]
    .filter((id) => busy.has(id))
    .map((id) => ({ id, name: db.students.find((s) => s.id === id)?.name ?? 'Sinh viên' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
}

/** Chế độ dữ liệu mẫu: chặn gửi yêu cầu như trg_cr_busy_check */
function assertMockSenderFree(db: MockDB, party: Connection['student']) {
  const [first] = mockBusy(db, partyIds(db, party))
  if (!first) return
  throw new ApiError(
    party.groupId
      ? `Thành viên ${first.name} đang tham gia một kết nối khác. Nhóm chỉ gửi được yêu cầu khi mọi thành viên không còn kết nối đang thực hiện`
      : 'Bạn đang tham gia một kết nối khác. Hãy hoàn thành kết nối đó trước khi gửi yêu cầu mới',
  )
}

/** Chế độ dữ liệu mẫu: chặn chấp nhận như app.tg_participant_check */
function assertMockPartyFree(db: MockDB, c: Connection) {
  const [first] = mockBusy(db, partyIds(db, c.student), c.id)
  if (first) throw new ApiError(`Sinh viên ${first.name} đang tham gia một kết nối khác`)
}

/**
 * Người đang bận của: bên sinh viên một kết nối (connectionId), một nhóm mình thuộc (groupId), hoặc chính mình (không
 * truyền gì). Chỉ có tên, không cho biết kết nối họ đang làm.
 */
export async function listBusyMembers(
  session: Session,
  target: { connectionId?: string; groupId?: string } = {},
): Promise<BusyMember[]> {
  if (BACKEND) return call('busyMembers', target)
  const db = read()
  const c = target.connectionId ? db.connections.find((x) => x.id === target.connectionId) : undefined
  const party = c?.student ?? (target.groupId ? { groupId: target.groupId } : { studentId: session.userId })
  return delay(mockBusy(db, partyIds(db, party), c?.id))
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
  assertMockSenderFree(db, party)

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
/* Kết nối kèm email (yêu cầu 10/12/2026: UC1, UC2, UC3; C-05, C-06)     */
/* ------------------------------------------------------------------ */

export interface ConnectionMailDraft {
  body: string
  /** Người nhận (id người dùng; doanh nghiệp = id tài khoản doanh nghiệp), phải thuộc kết nối */
  recipientIds: string[]
}

export interface ConnectionSendResult {
  id: string
  mail: ConnectionMailDelivery
}

/**
 * U-51: thời hạn phản hồi (ngày) của yêu cầu kết nối. Chế độ Supabase đọc SystemSetting (connection_ttl_options_days,
 * connection_default_ttl_days) lúc tải dữ liệu của tôi. U-54: form tạo kết nối dùng cố định defaultDays (7 ngày kể từ
 * ngày gửi), người gửi không chọn.
 */
export function connectionTtlOptions(): { options: number[]; defaultDays: number } {
  if (BACKEND) return meta.ttl
  return { options: CONNECTION_TTL_OPTIONS_DAYS, defaultDays: CONNECTION_TTL_DEFAULT_DAYS }
}

/** Chế độ dữ liệu mẫu: thời điểm hết hạn phản hồi = lúc gửi + thời hạn mặc định (U-54) */
function mockExpiry() {
  return new Date(Date.now() + connectionTtlOptions().defaultDays * 86_400_000).toISOString()
}

export interface ProblemRequestInput extends ProblemConnectionInput {
  /** Mô tả cơ bản ý tưởng triển khai (lưu vào Đề xuất kỹ thuật) */
  idea: string
  /** Hồ sơ proposal (bắt buộc) */
  proposal: Attachment | undefined
  /** Thư ngỏ = nội dung trong ô email, lưu cả khi không gửi email */
  message: string
  /** Email gửi doanh nghiệp (kèm bản sao cho người được chọn); null = không gửi email */
  mail: ConnectionMailDraft | null
}

export type RespondInput =
  | { decision: 'accept'; teamInfo: string; mail: ConnectionMailDraft | null }
  | { decision: 'reject'; reason: string; mail: ConnectionMailDraft }

// Chế độ dữ liệu mẫu: kiểm tra giống server (Zod + database) để popup báo lỗi như nhau ở cả hai chế độ
function checkMockMail(mail: ConnectionMailDraft | null, max = 3000) {
  if (!mail) return
  const body = mail.body.trim()
  if (body.length < 10) throw new ApiError('Nội dung email cần tối thiểu 10 ký tự', 'mailBody')
  if (body.length > max) throw new ApiError(`Nội dung email tối đa ${max} ký tự`, 'mailBody')
  if (!mail.recipientIds.length) throw new ApiError('Hãy chọn ít nhất một người nhận email', 'recipients')
}

/** Chế độ dữ liệu mẫu không gửi email thật: ghi nhận như đã gửi */
function mockMail(kind: ConnectionMailKind, senderId: string, mail: ConnectionMailDraft): ConnectionMail {
  return {
    id: newId('cm'),
    kind,
    senderId,
    body: mail.body.trim(),
    recipientIds: [...new Set(mail.recipientIds)],
    status: 'sent',
    sentAt: nowISO(),
    createdAt: nowISO(),
  }
}

/**
 * UC1: sinh viên (cá nhân) / trưởng nhóm gửi yêu cầu tới bài toán kèm hồ sơ proposal, mô tả ý tưởng triển khai và thư
 * ngỏ; tùy chọn gửi email cho doanh nghiệp (và bản sao cho thành viên được chọn). Yêu cầu nằm ở mục Chờ phản hồi.
 * Supabase: tạo yêu cầu -> tải proposal (lỗi thì gỡ yêu cầu vừa tạo) -> mới gửi email, để doanh nghiệp mở email là
 * thấy đủ hồ sơ.
 */
export async function sendProblemConnection(
  problemId: string,
  session: Session,
  input: ProblemRequestInput,
): Promise<ConnectionSendResult> {
  if (input.mode === 'group' && !input.groupId) throw new ApiError('Vui lòng chọn một nhóm.', 'groupId')
  if (!input.proposal) throw new ApiError('Hãy đính kèm hồ sơ proposal.', 'proposal')
  if (BACKEND) {
    const res = await act(
      sendConnectionRequestAction({
        problemId,
        mode: input.mode,
        groupId: input.mode === 'group' ? input.groupId : undefined,
        idea: input.idea,
        message: input.message,
        mail: input.mail,
        deferMail: true,
      }),
      { refresh: false },
    )
    try {
      await attachProposal(res.id, [input.proposal])
      const mail =
        res.mail === 'queued'
          ? await act(deliverConnectionMailAction(res.id), { refresh: false }).catch(() => 'failed' as const)
          : res.mail
      return { id: res.id, mail }
    } finally {
      await refresh()
    }
  }
  const db = read()
  const problem = db.problems.find((p) => p.id === problemId)
  if (!problem) throw new ApiError('Bài toán không tồn tại.')
  const idea = input.idea.trim()
  if (idea.length < 20) throw new ApiError('Mô tả ý tưởng triển khai cần tối thiểu 20 ký tự', 'idea')
  if (idea.length > 5000) throw new ApiError('Mô tả ý tưởng triển khai tối đa 5000 ký tự', 'idea')
  checkMockMail(input.mail)
  const party = input.mode === 'group' ? { groupId: input.groupId } : { studentId: session.userId }
  const duplicated = db.connections.some(
    (c) =>
      c.problemId === problemId &&
      ['pending', 'in_progress'].includes(c.status) &&
      (party.groupId ? c.student.groupId === party.groupId : c.student.studentId === party.studentId),
  )
  if (duplicated) throw new ApiError('Bạn (hoặc nhóm) đã gửi yêu cầu kết nối tới bài toán này.')
  assertMockSenderFree(db, party)
  const expiresAt = mockExpiry()
  const [attachment] = await storeMockFiles([input.proposal])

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
      proposal: idea,
      resources: [],
      attachment,
      status: 'pending',
      stage: 1,
      progress: 0,
      createdAt: todayISO(),
      updatedAt: nowISO(),
      expiresAt,
      message: input.message.trim() || undefined,
      mails: input.mail ? [mockMail('request', session.userId, input.mail)] : [],
    }
    d.connections.unshift(c)
    notifyOtherSide(
      d,
      c,
      session,
      'Yêu cầu kết nối mới',
      `${studentPartyName(c, d)} gửi đề xuất cho bài toán “${problem.title}”.`,
    )
    // U-54: thành viên nhóm còn trong danh sách người nhận của form được báo trên nền tảng (bỏ khỏi danh sách = không
    // báo, không nhận email). Chế độ Supabase database chưa báo cho thành viên (docs/TRANG-THAI.md mục 21)
    const group = party.groupId ? d.groups.find((g) => g.id === party.groupId) : undefined
    const sender = d.students.find((x) => x.id === session.userId)?.name ?? 'Trưởng nhóm'
    new Set(input.mail?.recipientIds ?? []).forEach((userId) => {
      if (!group || userId === session.userId || !group.members.some((m) => m.studentId === userId)) return
      pushNotification(d, {
        userId,
        category: 'connection',
        badge: 'KN',
        tone: 'info',
        title: 'Nhóm đã gửi yêu cầu kết nối',
        body: `${sender} gửi đề xuất cho bài toán “${problem.title}” thay mặt nhóm ${group.name}.`,
        href: `/connections?open=${id}`,
      })
    })
  })
  return delay({ id, mail: input.mail ? 'sent' : 'none' }, 300)
}

/**
 * UC2 (C-05): doanh nghiệp mời chủ một sản phẩm (nhóm sở hữu / sinh viên đăng sản phẩm cá nhân) vào một bài toán đang mở
 * của mình, kèm email gửi những sinh viên đã xác nhận trong popup (email có thông tin liên hệ của doanh nghiệp).
 */
export async function inviteProductToProblem(
  productId: string,
  session: Session,
  input: { problemId: string; mail: ConnectionMailDraft },
): Promise<ConnectionSendResult> {
  if (!input.problemId) throw new ApiError('Hãy chọn bài toán muốn mời kết nối.', 'problemId')
  if (BACKEND)
    return act(
      sendConnectionRequestAction({ problemId: input.problemId, productId, mail: input.mail }),
    )
  const db = read()
  const product = db.products.find((p) => p.id === productId)
  if (!product) throw new ApiError('Sản phẩm không tồn tại.')
  const problem = db.problems.find((p) => p.id === input.problemId && p.companyId === session.userId)
  if (!problem) throw new ApiError('Hãy chọn một bài toán của doanh nghiệp.', 'problemId')
  const taken = db.connections.some(
    (c) => c.problemId === problem.id && (c.status === 'in_progress' || c.status === 'completed'),
  )
  if (problem.status !== 'approved' || daysLeft(problem.deadline) < 0 || taken)
    throw new ApiError('Bài toán chưa mở nhận kết nối.', 'problemId')
  checkMockMail(input.mail)
  // U-03: sản phẩm cá nhân (không có nhóm) -> lời mời gửi tới chính sinh viên đăng sản phẩm
  const party = product.groupId ? { groupId: product.groupId } : { studentId: product.authorIds[0] }
  const duplicated = db.connections.some(
    (c) =>
      c.problemId === problem.id &&
      c.status === 'pending' &&
      (party.groupId ? c.student.groupId === party.groupId : c.student.studentId === party.studentId),
  )
  if (duplicated) throw new ApiError('Bên sở hữu sản phẩm đã có yêu cầu đang chờ phản hồi cho bài toán này.')
  const expiresAt = mockExpiry()
  const company = db.companies.find((c) => c.id === session.userId)

  const id = newId('cn')
  write((d) => {
    const c: Connection = {
      id,
      target: 'problem',
      problemId: problem.id,
      productId,
      companyId: session.userId,
      student: party,
      initiator: 'company',
      createdBy: session.userId,
      title: problem.title,
      context: problem.summary,
      proposal: product.summary,
      resources: [],
      status: 'pending',
      stage: 1,
      progress: 0,
      createdAt: todayISO(),
      updatedAt: nowISO(),
      expiresAt,
      message: input.mail.body.trim(),
      mails: [mockMail('request', session.userId, input.mail)],
    }
    d.connections.unshift(c)
    notifyOtherSide(
      d,
      c,
      session,
      'Lời mời kết nối từ doanh nghiệp',
      `${company?.name ?? 'Doanh nghiệp'} mời ${studentPartyName(c, d)} kết nối bài toán “${problem.title}”.`,
    )
  })
  return delay({ id, mail: 'sent' }, 300)
}

/**
 * UC3: bên nhận đồng ý (kèm thông tin nhóm) hoặc từ chối (lý do; nội dung email từ chối làm ghi chú) yêu cầu đang chờ,
 * kèm email phản hồi. Kết nối nhóm: chỉ trưởng nhóm phản hồi; thành viên chỉ xem.
 */
export async function respondToConnection(
  id: string,
  session: Session,
  input: RespondInput,
): Promise<ConnectionSendResult> {
  if (input.decision === 'reject' && !input.reason) throw new ApiError('Hãy chọn lý do từ chối', 'reason')
  if (BACKEND) {
    return act(
      respondConnectionAction(id, {
        decision: input.decision,
        teamInfo: input.decision === 'accept' ? input.teamInfo : undefined,
        reason: input.decision === 'reject' ? input.reason : undefined,
        mail: input.mail,
      }),
    )
  }
  const c = read().connections.find((x) => x.id === id)
  if (!c || c.status !== 'pending') throw new ApiError('Yêu cầu kết nối không còn chờ phản hồi.')
  const receiver = getDirection(c, session) === 'received'
  const allowed = session.role === 'company' ? isCompanySide(c, session) : canActForStudentSide(c, session)
  if (!receiver || !allowed) throw new ApiError('Chỉ bên nhận yêu cầu mới được phản hồi (kết nối nhóm: trưởng nhóm).')
  if (input.decision === 'accept' && input.teamInfo.trim().length > 5000)
    throw new ApiError('Thông tin nhóm tối đa 5000 ký tự', 'teamInfo')
  checkMockMail(input.mail, input.decision === 'reject' ? 2000 : 3000)
  if (input.decision === 'accept') assertMockPartyFree(read(), c)
  mutate(id, session, (x, db) => {
    if (input.decision === 'accept') {
      x.status = 'in_progress'
      x.stage = 1
      x.teamInfo = input.teamInfo.trim() || undefined
      notifyOtherSide(db, x, session, 'Yêu cầu kết nối được chấp nhận', `“${x.title}” đã chuyển sang giai đoạn triển khai.`)
    } else {
      x.status = 'rejected'
      x.rejectReason = input.reason
      x.rejectNote = input.mail.body.trim()
      notifyOtherSide(db, x, session, 'Yêu cầu kết nối bị từ chối', `“${x.title}”: ${input.reason}.`, 'TC')
    }
    if (input.mail) x.mails = [...(x.mails ?? []), mockMail(input.decision, session.userId, input.mail)]
  })
  return delay({ id, mail: input.mail ? 'sent' : 'none' })
}

/** Gửi lại các email chờ gửi / gửi lỗi của chính mình cho kết nối */
export async function resendConnectionMails(id: string, session: Session): Promise<ConnectionMailDelivery> {
  if (BACKEND) return act(deliverConnectionMailAction(id))
  let found = false
  mutate(id, session, (c) => {
    c.mails = c.mails?.map((m) => {
      if (m.senderId !== session.userId || m.status === 'sent') return m
      found = true
      return { ...m, status: 'sent', sentAt: nowISO() }
    })
  })
  return delay(found ? 'sent' : 'none')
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
    // U-51: gửi lại thì gia hạn phản hồi thêm đúng thời hạn ban đầu, như RPC update_connection_request
    if (c.expiresAt) {
      const ttl = Math.max(86_400_000, Date.parse(c.expiresAt) - Date.parse(c.createdAt))
      c.expiresAt = new Date(Date.now() + ttl).toISOString()
    }
  })
  return delay(true)
}

/* ------------------------------------------------------------------ */
/* Bên nhận phản hồi                                                    */
/* ------------------------------------------------------------------ */

export async function acceptConnection(id: string, session: Session) {
  if (BACKEND) return act(acceptConnectionAction(id))
  const db = read()
  const pending = db.connections.find((x) => x.id === id)
  if (pending?.status === 'pending') assertMockPartyFree(db, pending)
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

/**
 * U-55: kết nối đã hoàn thành của một bài toán (nhóm / sinh viên thực hiện, sản phẩm hoàn thiện, mô tả kết quả) cho
 * trang bài toán đã giải quyết. Chế độ Supabase chỉ có khi người xem là một bên của kết nối (RLS; docs/TRANG-THAI.md
 * mục 21, U-55 (Supabase)), người khác chỉ thấy nhãn "Đã giải quyết".
 */
export function findProblemSolutionSync(problemId: string): Connection | undefined {
  return read()
    .connections.filter((c) => c.problemId === problemId && c.status === 'completed')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
}

/**
 * Luồng 7: Hoàn thành kết nối (doanh nghiệp đánh giá & kết thúc). U-55: kèm tệp sản phẩm hoàn thiện (không bắt buộc).
 * Supabase: tải tệp lên trước khi hoàn thành (lúc kết nối còn đang triển khai, doanh nghiệp là một bên nên ghi được
 * Attachment); tải lỗi thì chưa hoàn thành, báo để gửi lại.
 */
export async function completeConnection(
  id: string,
  session: Session,
  completion: NonNullable<Connection['completion']>,
) {
  const { deliverableFile, ...rest } = completion
  const deliverable = rest.deliverable.trim() || deliverableFile?.name.replace(/\.[^.]+$/, '') || ''
  if (BACKEND) {
    if (deliverableFile) await uploadAttachments('connection', id, [deliverableFile], 'deliverable')
    return act(completeConnectionAction(id, { ...rest, deliverable }))
  }
  const [file] = deliverableFile ? await storeMockFiles([deliverableFile]) : []
  mutate(id, session, (c, db) => {
    if (c.status !== 'in_progress') return
    c.status = 'completed'
    c.stage = 3
    c.progress = 100
    c.completion = { ...rest, deliverable, deliverableFile: file }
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
