'use server'

import { revalidatePath } from 'next/cache'
import type { Company, Session, Student } from '@/types'
import { COLLABORATION_TYPE_LABEL } from '@/lib/constants'
import { mapDbError } from '@/lib/errors'
import { getConnectionTtlOptions } from '@/lib/queries/catalog'
import { getMyCompany } from '@/lib/queries/companies'
import * as accounts from '@/lib/services/accounts'
import * as conn from '@/lib/services/connections'
import * as posts from '@/lib/services/posts'
import {
  attachmentRecordSchema, companySchema, createConnectionSchema, endConnectionSchema, forgotPasswordSchema, joinCodeSchema,
  loginSchema, portfolioItemSchema, problemSchema, proposalDecisionSchema, registerSchema, respondConnectionSchema, reviewSchema,
  spamResolveSchema, studentProfileSchema, teamSchema, updateConnectionRequestSchema,
} from '@/lib/validation/schemas'
import { createClient } from '@/lib/supabase/server'
import type { ActionState, CollaborationType, ReasonContext } from '@/types/backend'
import type { DB } from '@/lib/db'
import type { ZodError } from 'zod'
import { BridgeError, getViewer, requireUser, toFrontendRole, type Viewer } from './context'
import { FIELD_ALIAS, type BridgeResult } from './types'

// Các thao tác GHI của lớp nối frontend <-> backend (Server Action). Mỗi hàm: kiểm tra đăng nhập / vai trò -> Zod ->
// service (src/lib/services, trả ActionState) -> { ok, data } | { ok: false, error }. Database là chốt chặn cuối
// (RLS, trigger, RPC); kiểm tra ở đây chỉ để báo lỗi sớm và đúng ô.

// ---------------------------------------------------------------- tiện ích
function zodFail(error: ZodError): BridgeResult<never> {
  const issue = error.issues[0]
  const key = issue?.path.join('.') ?? ''
  return { ok: false, error: issue?.message ?? 'Dữ liệu chưa hợp lệ', field: FIELD_ALIAS[key] ?? FIELD_ALIAS[key.split('.')[0]] ?? key.split('.')[0] }
}

function fromState<T>(res: ActionState, data: T): BridgeResult<T> {
  if (!res?.ok) return { ok: false, error: res?.error ?? 'Có lỗi xảy ra, vui lòng thử lại' }
  return { ok: true, data }
}

async function run<T>(fn: (v: Viewer) => Promise<BridgeResult<T>>): Promise<BridgeResult<T>> {
  try {
    return await fn(await getViewer())
  } catch (e) {
    if (e instanceof BridgeError) return { ok: false, error: e.message, field: e.field }
    const err = e as { code?: string; message?: string }
    if (err?.code) return { ok: false, error: mapDbError({ code: err.code, message: err.message ?? '' }) }
    console.error('[bridge action]', e)
    return { ok: false, error: 'Có lỗi xảy ra, vui lòng thử lại' }
  }
}

// Lý do chọn trong popup của frontend là NHÃN (CONNECTION_REJECT_REASONS…) -> id ReasonOption cùng nhãn; không khớp
// thì dùng lựa chọn "khác" và ghép nhãn vào ghi chú.
async function reasonId(db: DB, context: ReasonContext, label: string, note: string) {
  const { data, error } = await db.from('ReasonOption').select('id, label, is_other').eq('reason_context', context).eq('is_active', true)
  if (error) throw error
  const exact = data.find((r) => r.label === label)
  if (exact) return { reasonOptionId: exact.id, reasonNote: note }
  const other = data.find((r) => r.is_other)
  if (!other) throw new BridgeError('Không tìm thấy lý do phù hợp')
  return { reasonOptionId: other.id, reasonNote: [label, note].filter(Boolean).join(' — ') }
}

const COLLAB_BY_LABEL = Object.fromEntries(Object.entries(COLLABORATION_TYPE_LABEL).map(([k, v]) => [v, k])) as Record<string, CollaborationType>
function collaborationOf(label: string): CollaborationType {
  if (COLLAB_BY_LABEL[label]) return COLLAB_BY_LABEL[label]
  const t = label.toLowerCase()
  if (t.includes('nghiên cứu')) return /không (kinh phí|hỗ trợ|tài trợ)/.test(t) ? 'research_unfunded' : 'research_funded'
  if (t.includes('thực tập')) return 'internship'
  return 'other'
}

const lines = (text: string) => text.split('\n').map((l) => l.replace(/^[•\-\s]+/, '').trim()).filter(Boolean)
const done = (...paths: string[]) => paths.forEach((p) => revalidatePath(p))

// ---------------------------------------------------------------- Đăng nhập / đăng ký (B-01, C-01, C-04, L-23)
export async function signInAction(email: string, password: string): Promise<BridgeResult<Session>> {
  const parsed = loginSchema.safeParse({ email, password })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) {
    if (error.code === 'email_not_confirmed') return { ok: false, error: 'Tài khoản chưa xác nhận email. Hãy mở thư xác nhận rồi đăng nhập lại.' }
    if (error.code === 'user_banned') return { ok: false, error: 'Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.' }
    // L-23: một câu chung, không cho người ngoài dò email nào đã đăng ký
    return { ok: false, error: 'Email hoặc mật khẩu không đúng' }
  }
  const { data: profile } = await supabase.from('Profile').select('role, is_active').eq('id', data.user.id).single()
  if (!profile?.is_active) {
    await supabase.auth.signOut()
    return { ok: false, error: 'Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.' }
  }
  return { ok: true, data: { userId: data.user.id, role: toFrontendRole(profile.role) } }
}

export async function signOutAction(): Promise<BridgeResult<true>> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  return { ok: true, data: true }
}

export type RegisterInput = {
  role: 'student' | 'company'
  name: string
  email: string
  password: string
  phone?: string
  faculty?: string
  cohort?: string
  website?: string
}

// C-02: nhận mọi email. C-04 (thay C-03): đăng ký xong giữ phiên Supabase vừa tạo, trình duyệt vào thẳng trang chính
// của vai trò (U-11: SV /problems, DN /products; trước là trang hồ sơ).
// Project bật xác nhận email thì Supabase không trả phiên: confirm = true, trình duyệt về /?registered=confirm.
export async function registerAction(input: RegisterInput): Promise<BridgeResult<{ confirm: boolean; session: Session | null }>> {
  const supabase = await createClient()
  let facultyCode: string | undefined
  if (input.role === 'student' && input.faculty) {
    const { data } = await supabase.from('Faculty').select('code').eq('name', input.faculty).maybeSingle()
    facultyCode = data?.code
  }
  const website = input.website?.trim() ? (/^https?:\/\//i.test(input.website.trim()) ? input.website.trim() : `https://${input.website.trim()}`) : undefined
  const parsed = registerSchema.safeParse(input.role === 'student'
    ? { role: 'student', full_name: input.name, email: input.email, password: input.password, phone: input.phone,
        faculty_code: facultyCode, cohort: input.cohort, accepted_terms: true }
    : { role: 'company', full_name: input.name, company_name: input.name, email: input.email, password: input.password,
        phone: input.phone, website, accepted_terms: true })
  if (!parsed.success) return zodFail(parsed.error)
  const d = parsed.data
  const { data, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: {
      data: d.role === 'student'
        ? { role: 'student', full_name: d.full_name, faculty_code: d.faculty_code, cohort: d.cohort, phone: d.phone, accepted_terms: true }
        : { role: 'company', full_name: d.full_name, company_name: d.company_name, phone: d.phone, website: d.website, accepted_terms: true },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm`,
    },
  })
  if (error) {
    if (error.code === 'user_already_exists' || error.code === 'email_exists') return { ok: false, error: 'Email này đã được đăng ký.', field: 'email' }
    if (error.code === 'weak_password') return { ok: false, error: 'Mật khẩu quá yếu', field: 'password' }
    return { ok: false, error: 'Không đăng ký được. Hãy kiểm tra lại thông tin.' }
  }
  if (data.user && data.user.identities?.length === 0) return { ok: false, error: 'Email này đã được đăng ký.', field: 'email' }
  if (!data.session || !data.user) return { ok: true, data: { confirm: true, session: null } }
  return { ok: true, data: { confirm: false, session: { userId: data.user.id, role: d.role } } }
}

export async function requestPasswordResetAction(email: string): Promise<BridgeResult<true>> {
  const parsed = forgotPasswordSchema.safeParse({ email })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await createClient()
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/reset-password`,
  })
  return { ok: true, data: true } // luôn thành công: không lộ email nào đã đăng ký
}

// ---------------------------------------------------------------- Bài toán (luồng 10, 12, 13, 15)
export type ProblemIn = {
  title: string
  summary: string
  description: string[]
  field: string
  skills: string[]
  collaboration: string
  deadline: string
  teamSize: string
  benefitsText: string
  expectedText: string
  requirementsText?: string
}

function problemPayload(i: ProblemIn, resubmit?: boolean) {
  const size = /(\d+)\D+(\d+)/.exec(i.teamSize ?? '')
  return {
    title: i.title, summary: i.summary, description: i.description.join('\n\n'),
    collaboration_type: collaborationOf(i.collaboration), deadline_on: i.deadline,
    team_size_min: size?.[1], team_size_max: size?.[2],
    requirements: lines(i.requirementsText ?? '').join('\n'),
    deliverables: lines(i.expectedText).join('\n'),
    benefits: lines(i.benefitsText).map((l) => { const [t, ...rest] = l.split(':'); return rest.length ? `${t.trim()} | ${rest.join(':').trim()}` : t }).join('\n'),
    tag_names: { fields: i.field ? [i.field] : [], techs: i.skills },
    resubmit,
  }
}

export async function createProblemAction(input: ProblemIn): Promise<BridgeResult<string>> {
  return run(async (v) => {
    requireUser(v, 'company')
    const parsed = problemSchema.safeParse(problemPayload(input))
    if (!parsed.success) return zodFail(parsed.error)
    const res = await posts.createProblem(v.db, parsed.data)
    if (res?.ok) done('/manage/company-posts')
    return fromState(res, res?.id ?? '')
  })
}

export async function updateProblemAction(id: string, input: ProblemIn, resubmit = false): Promise<BridgeResult<string>> {
  return run(async (v) => {
    requireUser(v, 'company')
    const parsed = problemSchema.safeParse(problemPayload(input, resubmit))
    if (!parsed.success) return zodFail(parsed.error)
    const res = await posts.updatePost(v.db, id, parsed.data, 'problem')
    if (res?.ok) done('/manage/company-posts', `/problems/${id}`)
    return fromState(res, id)
  })
}

// ---------------------------------------------------------------- Project / product / paper (luồng 9, 12, 13, 15)
export type ProductIn = {
  kind: 'project' | 'product' | 'paper'
  title: string
  summary: string
  description: string[]
  field: string
  tech: string[]
  groupId: string
  advisor?: string
  highlightsText: string
  link: string
}

// GVHD nhập bằng tên (có thể kèm học hàm) -> tài khoản giảng viên
async function advisorId(db: DB, name: string | undefined) {
  const clean = (name ?? '').replace(/^((PGS|GS|TS|ThS|CN)\.\s*)+/i, '').trim()
  if (!clean) return undefined
  const { data, error } = await db.from('Profile').select('id, full_name').eq('role', 'lecturer').eq('is_active', true)
    .ilike('full_name', clean.replace(/[\\%_]/g, (c) => `\\${c}`)).limit(1)
  if (error) throw error
  if (!data.length) throw new BridgeError(`Không tìm thấy giảng viên hướng dẫn "${name}"`, 'advisor')
  return data[0].id
}

async function productPayload(db: DB, i: ProductIn, keepMetricsOf?: string, resubmit?: boolean) {
  // Form frontend không sửa ô số liệu: giữ các kết quả nổi bật dạng số liệu đang có khi sửa bài
  let metrics: string[] = []
  if (keepMetricsOf) {
    const { data } = await db.from('PostContentItem').select('title, metric_value, sort_order')
      .eq('post_id', keepMetricsOf).eq('content_kind', 'highlight').not('metric_value', 'is', null).order('sort_order')
    metrics = (data ?? []).map((m) => `${m.metric_value} | ${m.title}`)
  }
  const link = i.link.trim() ? (/^https?:\/\//i.test(i.link.trim()) ? i.link.trim() : `https://${i.link.trim()}`) : ''
  return {
    // groupId rỗng = sản phẩm cá nhân (U-03)
    post_type: i.kind, team_id: i.groupId || undefined, title: i.title, summary: i.summary, description: i.description.join('\n\n'),
    advisor_id: await advisorId(db, i.advisor),
    highlights: [...metrics, ...lines(i.highlightsText).map((l) => l.replace(/\|/g, '/'))].join('\n'),
    links: link ? `${/github\.com/i.test(link) ? 'GitHub' : 'Liên kết'} | ${link}` : '',
    tag_names: { fields: i.field ? [i.field] : [], techs: i.tech },
    resubmit,
  }
}

export async function createProductAction(input: ProductIn): Promise<BridgeResult<string>> {
  return run(async (v) => {
    requireUser(v, 'student')
    const parsed = portfolioItemSchema.safeParse(await productPayload(v.db, input))
    if (!parsed.success) return zodFail(parsed.error)
    const res = await posts.createPortfolioItem(v.db, parsed.data)
    if (res?.ok) done('/manage/student-posts')
    return fromState(res, res?.id ?? '')
  })
}

export async function updateProductAction(id: string, input: ProductIn, resubmit = false): Promise<BridgeResult<string>> {
  return run(async (v) => {
    requireUser(v, 'student')
    const parsed = portfolioItemSchema.safeParse(await productPayload(v.db, input, id, resubmit))
    if (!parsed.success) return zodFail(parsed.error)
    const res = await posts.updatePost(v.db, id, parsed.data, 'item')
    if (res?.ok) done('/manage/student-posts', `/products/${id}`)
    return fromState(res, id)
  })
}

export async function deletePostAction(id: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'student', 'company')
    return fromState(await posts.deletePost(v.db, id), true)
  })
}

export async function setPostHiddenAction(id: string, hidden: boolean): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'student', 'company')
    return fromState(await posts.setPostHidden(v.db, id, hidden), true)
  })
}

export async function resubmitPostAction(id: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    const me = requireUser(v, 'student', 'company')
    return fromState(await posts.resubmitPost(v.db, me.id, id), true)
  })
}

export async function recordViewAction(id: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    await posts.recordPostView(v.db, id)
    return { ok: true, data: true }
  })
}

// Luồng 16 + T-01: duyệt / từ chối / gỡ duyệt / duyệt lại
export async function reviewPostAction(
  postId: string, decision: 'approve' | 'reject', reason = '', note = '', allowResubmit = true,
): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'lecturer', 'admin')
    const r = decision === 'reject' ? await reasonId(v.db, 'post_rejection', reason, note) : {}
    const parsed = reviewSchema.safeParse({ postId, decision, allowResubmit, ...r })
    if (!parsed.success) return zodFail(parsed.error)
    const res = await posts.reviewPost(v.db, parsed.data)
    if (res?.ok) done('/review')
    return fromState(res, true)
  })
}

// ---------------------------------------------------------------- Tệp đính kèm (trình duyệt đã tải lên Storage)
export async function recordAttachmentAction(input: {
  target: 'post' | 'connection'; targetId: string; kind: 'post_file' | 'proposal' | 'deliverable' | 'termination_agreement' | 'handover_photo'
  storagePath: string; fileName: string; mimeType: string; sizeBytes: number; isPublic?: boolean; label?: string
}): Promise<BridgeResult<string>> {
  return run(async (v) => {
    const me = requireUser(v, 'student', 'company')
    const parsed = attachmentRecordSchema.safeParse(input)
    if (!parsed.success) return zodFail(parsed.error)
    const res = await conn.recordAttachment(v.db, me.id, parsed.data)
    return fromState(res, res?.id ?? '')
  })
}

// ---------------------------------------------------------------- Kết nối (luồng 4 → 8)
export async function createConnectionAction(input: {
  problemId?: string; productId?: string; mode?: 'individual' | 'group'; groupId?: string
}): Promise<BridgeResult<string>> {
  return run(async (v) => {
    const me = requireUser(v, 'student', 'company')
    const ttl = await getConnectionTtlOptions(v.db)
    let payload: Record<string, unknown>
    if (input.problemId) {
      const { data: p } = await v.db.from('Post').select('title, summary').eq('id', input.problemId).maybeSingle()
      if (!p) throw new BridgeError('Bài toán không tồn tại.')
      payload = {
        problemId: input.problemId,
        applicantType: input.mode === 'group' ? 'team' : 'individual',
        teamId: input.mode === 'group' ? input.groupId : undefined,
        contextGoal: p.summary,
        technicalProposal: 'Nhóm sẽ gửi đề cương chi tiết sau khi doanh nghiệp chấp nhận kết nối.',
      }
      if (input.mode === 'group' && !input.groupId) throw new BridgeError('Vui lòng chọn một nhóm.', 'groupId')
    } else {
      // L-15: doanh nghiệp kết nối thẳng tới sản phẩm; nội dung tự sinh từ tóm tắt sản phẩm (FLOW mục 4b).
      // Bên nhận do trigger tính: nhóm sở hữu sản phẩm, hoặc chính sinh viên với sản phẩm cá nhân (U-03).
      const [{ data: item }, company] = await Promise.all([
        v.db.from('Post').select('title, summary').eq('id', input.productId ?? '').maybeSingle(),
        getMyCompany(v.db, me.id),
      ])
      if (!item) throw new BridgeError('Sản phẩm không tồn tại.')
      if (!company) throw new BridgeError('Hãy hoàn thiện hồ sơ doanh nghiệp trước khi kết nối')
      const context = `${company.name} quan tâm tới sản phẩm “${item.title}” và mong muốn hợp tác phát triển, thử nghiệm trên dữ liệu thực tế.`
      payload = { itemId: input.productId, applicantType: 'team', message: context, contextGoal: context, technicalProposal: item.summary }
    }
    const parsed = createConnectionSchema.safeParse({ ...payload, ttlDays: ttl.defaultDays })
    if (!parsed.success) return zodFail(parsed.error)
    const res = await conn.createConnectionRequest(v.db, { id: me.id, role: me.role }, parsed.data, ttl.options)
    if (res?.ok) done('/connections')
    return fromState(res, res?.id ?? '')
  })
}

export async function withdrawConnectionAction(id: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'student', 'company')
    return fromState(await conn.withdrawConnection(v.db, id), true)
  })
}

export async function updateConnectionRequestAction(
  id: string, patch: { context: string; proposal: string; resourcesText: string },
): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'student', 'company')
    const parsed = updateConnectionRequestSchema.safeParse({
      id, contextGoal: patch.context, technicalProposal: patch.proposal, resourcesSupport: lines(patch.resourcesText).join('\n'),
    })
    if (!parsed.success) return zodFail(parsed.error)
    return fromState(await conn.updateConnectionRequest(v.db, parsed.data), true)
  })
}

export async function acceptConnectionAction(id: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'student', 'company')
    return fromState(await conn.respondConnection(v.db, { id, decision: 'accept' }), true)
  })
}

// Từ chối: yêu cầu đang chờ -> bên nhận từ chối; kết nối đang ở giai đoạn Chờ phê duyệt proposal -> doanh nghiệp từ chối proposal
export async function rejectConnectionAction(id: string, reason: string, note: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'student', 'company')
    const { data: c } = await v.db.from('ConnectionRequest').select('status').eq('id', id).maybeSingle()
    if (!c) throw new BridgeError('Không tìm thấy kết nối')
    const r = await reasonId(v.db, 'connection_rejection', reason, note)
    if (c.status === 'in_progress') {
      const parsed = proposalDecisionSchema.safeParse({ id, decision: 'reject', ...r })
      if (!parsed.success) return zodFail(parsed.error)
      return fromState(await conn.decideProposal(v.db, parsed.data), true)
    }
    const parsed = respondConnectionSchema.safeParse({ id, decision: 'reject', ...r })
    if (!parsed.success) return zodFail(parsed.error)
    return fromState(await conn.respondConnection(v.db, parsed.data), true)
  })
}

export async function approveProposalAction(id: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'company')
    return fromState(await conn.decideProposal(v.db, { id, decision: 'approve' }), true)
  })
}

export async function reportProgressAction(id: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'student')
    return fromState(await conn.reportProgress(v.db, id), true)
  })
}

export async function completeConnectionAction(
  id: string, completion: { rating: number; deliverable: string; result: string; comment: string },
): Promise<BridgeResult<true>> {
  return run(async (v) => {
    const me = requireUser(v, 'company')
    const parsed = endConnectionSchema.safeParse({
      id, outcome: 'completed', rating: completion.rating, comment: completion.comment,
      deliverableName: completion.deliverable, outcomeSummary: completion.result,
    })
    if (!parsed.success) return zodFail(parsed.error)
    return fromState(await conn.endConnection(v.db, me.id, parsed.data), true)
  })
}

// L-16: trình duyệt đã tải biên bản lên Storage và ghi Attachment (termination_agreement) trước khi gọi hàm này
export async function cancelConnectionAction(id: string, reason: string, note: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    const me = requireUser(v, 'student', 'company')
    const r = await reasonId(v.db, 'connection_cancellation', reason, note)
    const parsed = endConnectionSchema.safeParse({ id, outcome: 'cancelled', ...r })
    if (!parsed.success) return zodFail(parsed.error)
    return fromState(await conn.endConnection(v.db, me.id, parsed.data), true)
  })
}

// ---------------------------------------------------------------- Nhóm
export async function createGroupAction(name: string, description: string, type?: string): Promise<BridgeResult<string>> {
  return run(async (v) => {
    const me = requireUser(v, 'student')
    const parsed = teamSchema.safeParse({ name, description, team_type: type })
    if (!parsed.success) return zodFail(parsed.error)
    const res = await accounts.createTeam(v.db, me.id, parsed.data)
    if (!res?.ok && res?.error?.includes('Tên nhóm')) return { ok: false, error: `Tên nhóm “${name.trim()}” đã tồn tại, vui lòng chọn tên khác.`, field: 'name' }
    return fromState(res, res?.id ?? '')
  })
}

export async function respondGroupInviteAction(groupId: string, accept: boolean): Promise<BridgeResult<true>> {
  return run(async (v) => {
    const me = requireUser(v, 'student')
    return fromState(await accounts.respondTeamInvitation(v.db, me.id, groupId, accept), true)
  })
}

export async function teamMemberAction(op: 'invite' | 'remove' | 'transfer', groupId: string, studentId: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    const me = requireUser(v, 'student')
    return fromState(await accounts.teamMemberOp(v.db, me.id, op, groupId, studentId), true)
  })
}

export async function leaveGroupAction(groupId: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    const me = requireUser(v, 'student')
    return fromState(await accounts.leaveTeam(v.db, me.id, groupId), true)
  })
}

// T-08: liên kết mời /groups/join?code=…
export async function joinGroupByCodeAction(code: string): Promise<BridgeResult<string>> {
  return run(async (v) => {
    requireUser(v, 'student')
    const parsed = joinCodeSchema.safeParse({ code })
    if (!parsed.success) return zodFail(parsed.error)
    const res = await accounts.joinTeamByCode(v.db, parsed.data.code)
    return fromState(res, res?.id ?? '')
  })
}

export async function setGroupJoinCodeAction(groupId: string, enable: boolean): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'student')
    return fromState(await accounts.setTeamJoinCode(v.db, groupId, enable), true)
  })
}

// ---------------------------------------------------------------- Hồ sơ (T-04)
function periodDates(period: string): { started_on: string; ended_on?: string } | null {
  const m = /(\d{1,2})\/(\d{4})\s*[–-]\s*(?:(\d{1,2})\/(\d{4})|nay|hiện tại)/i.exec(period)
  if (!m) return null
  const pad = (x: string) => x.padStart(2, '0')
  return { started_on: `${m[2]}-${pad(m[1])}-01`, ended_on: m[3] ? `${m[4]}-${pad(m[3])}-01` : undefined }
}

export async function updateStudentAction(patch: Partial<Student>): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'student')
    let facultyId: number | undefined
    if (patch.faculty) {
      const { data } = await v.db.from('Faculty').select('id').eq('name', patch.faculty).maybeSingle()
      facultyId = data?.id
    }
    const experiences = patch.experiences?.map((e) => {
      const d = periodDates(e.period)
      if (!d) throw new BridgeError(`Thời gian "${e.period}" chưa đúng dạng MM/YYYY – MM/YYYY (hoặc NAY)`, 'experiences')
      return { id: e.id, title: e.title, organization: e.organization, description: e.description, ...d }
    })
    const input = {
      profile: {
        full_name: patch.name, headline: patch.headline, bio: patch.bio?.join('\n\n'), cohort: patch.cohort,
        contact_email: patch.email, phone: patch.phone, github_url: patch.github, portfolio_url: patch.portfolio,
        avatar_url: patch.avatarUrl, faculty_id: facultyId,
      },
      skills: patch.skills && [
        ...patch.skills.languages.map((name) => ({ group: 'languages', name })),
        ...patch.skills.tools.map((name) => ({ group: 'tools', name })),
        ...patch.skills.foreign.map((f) => { const [name, level] = f.split(/\s+—\s+/); return { group: 'foreign', name, level } }),
      ],
      experiences,
      achievements: patch.achievements?.map((a) => ({ id: a.id, title: a.title, year: a.year })),
    }
    const parsed = studentProfileSchema.safeParse(JSON.parse(JSON.stringify(input)))
    if (!parsed.success) return zodFail(parsed.error)
    const res = await accounts.saveStudentProfile(v.db, parsed.data)
    if (res?.ok) done('/settings/student')
    return fromState(res, true)
  })
}

export async function updateCompanyAction(patch: Partial<Company>): Promise<BridgeResult<true>> {
  return run(async (v) => {
    const me = requireUser(v, 'company')
    const cur = await getMyCompany(v.db, me.id)
    const pick = <T,>(next: T | undefined, prev: T) => (next === undefined ? prev : next)
    const input = {
      name: pick(patch.name, cur?.name ?? ''),
      short_description: pick(patch.tagline, cur?.short_description ?? ''),
      contact_email: pick(patch.email, cur?.contact_email ?? ''),
      phone: pick(patch.phone, cur?.phone ?? ''),
      website: pick(patch.website, cur?.website ?? '') && !/^https?:\/\//i.test(pick(patch.website, cur?.website ?? '') ?? '')
        ? `https://${pick(patch.website, cur?.website ?? '')}` : pick(patch.website, cur?.website ?? ''),
      description: patch.about ? patch.about.join('\n\n') : cur?.description ?? '',
      logo_url: pick(patch.logoUrl, cur?.logo_url ?? ''),
      partner_since_year: patch.partnerSince ?? cur?.partner_since_year ?? undefined,
      representative_name: pick(patch.representative?.name, cur?.representative_name ?? ''),
      representative_email: pick(patch.representative?.email, cur?.representative_email ?? ''),
      representative_phone: pick(patch.representative?.phone, cur?.representative_phone ?? ''),
      representative_website: pick(patch.representative?.website, cur?.representative_website ?? ''),
      extra: {
        short_name: patch.shortName, legal_name: patch.legalName,
        capabilities: patch.capabilities, directions: patch.directions,
      },
    }
    const parsed = companySchema.safeParse(JSON.parse(JSON.stringify(input)))
    if (!parsed.success) return zodFail(parsed.error)
    const res = await accounts.upsertCompany(v.db, me.id, parsed.data)
    if (res?.ok) done('/settings/company')
    return fromState(res, true)
  })
}

// ---------------------------------------------------------------- Thông báo
export async function markNotificationsReadAction(ids: string[] | 'all'): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v)
    return fromState(await posts.markNotificationsRead(v.db, ids), true)
  })
}

// ---------------------------------------------------------------- Spam (B-08)
export async function scanSpamAction(): Promise<BridgeResult<string>> {
  return run(async (v) => {
    requireUser(v, 'lecturer', 'admin')
    const res = await conn.scanSpam(v.db)
    return fromState(res, res?.message ?? '')
  })
}

export async function resolveSpamAction(id: string, status: 'dismissed' | 'confirmed', note?: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'lecturer', 'admin')
    const parsed = spamResolveSchema.safeParse({ id, status, note })
    if (!parsed.success) return zodFail(parsed.error)
    return fromState(await conn.resolveSpamReport(v.db, parsed.data.id, parsed.data.status, parsed.data.note), true)
  })
}
