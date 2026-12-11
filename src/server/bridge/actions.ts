'use server'

import { revalidatePath } from 'next/cache'
import type { AdminAccountPatch, Company, ConnectionMailDelivery, Session, Student } from '@/types'
import { COLLABORATION_TYPE_LABEL } from '@/lib/constants'
import { mapDbError } from '@/lib/errors'
import { deliverConnectionMails } from '@/lib/mail/connection-mail'
import { getConnectionTtlOptions } from '@/lib/queries/catalog'
import { getMyCompany } from '@/lib/queries/companies'
import * as accounts from '@/lib/services/accounts'
import * as conn from '@/lib/services/connections'
import * as posts from '@/lib/services/posts'
import {
  attachmentRecordSchema, changeEmailSchema, changePasswordSchema, companySchema, completeSignupSchema, connectionIdeaSchema, connectionMailSchema, createConnectionSchema,
  endConnectionSchema, forgotPasswordSchema, joinCodeSchema, loginSchema, portfolioItemSchema, problemSchema,
  proposalDecisionSchema, registerSchema, resetPasswordSchema, respondConnectionSchema, reviewSchema, spamResolveSchema,
  studentProfileSchema, teamSchema, updateConnectionRequestSchema,
} from '@/lib/validation/schemas'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { ActionState, CollaborationType, ReasonContext } from '@/types/backend'
import type { Json } from '@/types/database'
import { safeInternalPath } from '@/lib/utils'
import { FACULTY_DB_NAME } from '@/constants/options'
import type { DB } from '@/lib/db'
import type { ZodError } from 'zod'
import { BridgeError, getViewer, loginProviders, requireUser, toFrontendRole, type Viewer } from './context'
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
  return { reasonOptionId: other.id, reasonNote: [label, note].filter(Boolean).join(' - ') }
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
  /** SV: họ tên; DN: tên doanh nghiệp */
  name: string
  email: string
  password: string
  phone?: string
  /** L-09: ngành của SV; database tự gán khoa theo ngành */
  major?: string
  cohort?: string
  website?: string
  /** L-08: họ tên người đại diện DN (thành full_name của tài khoản và Company.representative_name) */
  representative?: string
}

// C-02: nhận mọi email. C-04 (thay C-03): đăng ký xong giữ phiên Supabase vừa tạo, trình duyệt vào thẳng trang chính
// của vai trò (U-11: SV /problems, DN /products; trước là trang hồ sơ).
// Project bật xác nhận email thì Supabase không trả phiên: confirm = true, trình duyệt về /?registered=confirm.
export async function registerAction(input: RegisterInput): Promise<BridgeResult<{ confirm: boolean; session: Session | null }>> {
  const supabase = await createClient()
  const website = input.website?.trim() ? (/^https?:\/\//i.test(input.website.trim()) ? input.website.trim() : `https://${input.website.trim()}`) : undefined
  const parsed = registerSchema.safeParse(input.role === 'student'
    ? { role: 'student', full_name: input.name, email: input.email, password: input.password, phone: input.phone,
        major: input.major, cohort: input.cohort, accepted_terms: true }
    : { role: 'company', full_name: input.representative, company_name: input.name, email: input.email, password: input.password,
        phone: input.phone, website, accepted_terms: true })
  if (!parsed.success) {
    const fail = zodFail(parsed.error)
    // L-08: với DN, full_name là ô "Họ tên người đại diện", company_name là ô "Tên doanh nghiệp"
    const path = parsed.error.issues[0]?.path[0]
    if (input.role === 'company' && !fail.ok) fail.field = path === 'full_name' ? 'representative' : path === 'company_name' ? 'name' : fail.field
    return fail
  }
  const d = parsed.data
  const { data, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: {
      data: d.role === 'student'
        ? { role: 'student', full_name: d.full_name, major: d.major, cohort: d.cohort, phone: d.phone, accepted_terms: true }
        : { role: 'company', full_name: d.full_name, representative_name: d.full_name, company_name: d.company_name, phone: d.phone,
            website: d.website, accepted_terms: true },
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

// D-01: chuyển từ lớp cũ src/server/actions/auth.ts (đã xóa). Dùng cho trang /reset-password (L-12, `updatePassword`):
// liên kết khôi phục mở phiên tạm qua /auth/confirm, đổi mật khẩu xong thì đăng xuất để đăng nhập lại.
export async function updatePasswordAction(password: string, confirm: string): Promise<BridgeResult<true>> {
  const parsed = resetPasswordSchema.safeParse({ password, confirm })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims?.sub) return { ok: false, error: 'Liên kết đặt lại mật khẩu đã hết hạn. Hãy yêu cầu lại.' }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) return { ok: false, error: error.code === 'same_password' ? 'Mật khẩu mới phải khác mật khẩu cũ' : 'Không đổi được mật khẩu, hãy thử lại', field: 'password' }
  await supabase.auth.signOut()
  return { ok: true, data: true }
}

// ---------------------------------------------------------------- Bảo mật và riêng tư (U-88, /settings/security)
// Đổi mật khẩu / email phải nhập lại mật khẩu hiện tại: người khác cầm máy đang đăng nhập sẵn không đổi được. Kiểm tra
// bằng cách đăng nhập lại chính tài khoản này (Supabase Auth không có hàm "kiểm tra mật khẩu"); đúng thì phiên mới
// thay phiên cũ trong cookie, sai thì phiên cũ giữ nguyên.
async function currentAuthUser(db: DB) {
  const { data, error } = await db.auth.getUser()
  if (error || !data.user?.email) throw new BridgeError('Phiên đăng nhập đã hết hạn, hãy đăng nhập lại')
  return data.user
}

async function checkCurrentPassword(db: DB, email: string, password: string) {
  const { error } = await db.auth.signInWithPassword({ email, password })
  if (!error) return
  if (error.code === 'over_request_rate_limit') throw new BridgeError('Bạn thử quá nhiều lần, hãy đợi một lúc rồi thử lại', 'current')
  throw new BridgeError('Mật khẩu hiện tại không đúng', 'current')
}

export async function changePasswordAction(current: string, password: string, confirm: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v)
    const parsed = changePasswordSchema.safeParse({ current, password, confirm })
    if (!parsed.success) return zodFail(parsed.error)
    const user = await currentAuthUser(v.db)
    if (!loginProviders(user).includes('email')) {
      throw new BridgeError('Tài khoản đăng nhập bằng Google / Apple chưa có mật khẩu. Hãy dùng "Gửi email đặt mật khẩu".')
    }
    await checkCurrentPassword(v.db, user.email!, parsed.data.current)
    const { error } = await v.db.auth.updateUser({ password: parsed.data.password })
    if (error) {
      const msg = error.code === 'same_password' ? 'Mật khẩu mới phải khác mật khẩu hiện tại'
        : error.code === 'weak_password' ? 'Mật khẩu quá yếu' : 'Không đổi được mật khẩu, hãy thử lại'
      return { ok: false, error: msg, field: 'password' }
    }
    // Đổi mật khẩu xong: đăng xuất mọi thiết bị khác, giữ phiên đang dùng
    await v.db.auth.signOut({ scope: 'others' })
    return { ok: true, data: true }
  })
}

/**
 * Đổi email đăng nhập. Supabase gửi liên kết xác nhận tới CẢ email cũ và email mới (double_confirm_changes); mở đủ
 * hai liên kết thì email mới có hiệu lực. Trả `pending: true` (chờ xác nhận). Email liên hệ công khai trên hồ sơ
 * (`contact_email`) và MSSV không đổi theo.
 */
export async function changeEmailAction(email: string, current: string): Promise<BridgeResult<{ pending: boolean; email: string }>> {
  return run(async (v) => {
    requireUser(v)
    const parsed = changeEmailSchema.safeParse({ email, current })
    if (!parsed.success) return zodFail(parsed.error)
    const user = await currentAuthUser(v.db)
    const next = parsed.data.email.toLowerCase()
    if (next === user.email!.toLowerCase()) return { ok: false, error: 'Email mới trùng email đang dùng', field: 'email' }
    // Tài khoản chỉ dùng Google / Apple không có mật khẩu: liên kết gửi tới email cũ đủ để xác nhận chính chủ
    if (loginProviders(user).includes('email')) {
      if (!parsed.data.current) return { ok: false, error: 'Vui lòng nhập mật khẩu hiện tại', field: 'current' }
      await checkCurrentPassword(v.db, user.email!, parsed.data.current)
    }
    const { error } = await v.db.auth.updateUser(
      { email: next },
      { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=${encodeURIComponent('/settings/security?email=done')}` },
    )
    if (error) {
      if (error.code === 'email_exists') return { ok: false, error: 'Email này đã được đăng ký.', field: 'email' }
      if (error.code === 'email_address_invalid') return { ok: false, error: 'Email mới không hợp lệ', field: 'email' }
      if (error.code === 'over_email_send_rate_limit') return { ok: false, error: 'Bạn vừa gửi yêu cầu, hãy đợi một lúc rồi thử lại' }
      console.error('[changeEmail]', error.code, error.message)
      return { ok: false, error: 'Không gửi được email xác nhận, hãy thử lại' }
    }
    return { ok: true, data: { pending: true, email: next } }
  })
}

/** Đăng xuất khỏi mọi thiết bị (mọi phiên của tài khoản, kể cả phiên đang dùng) */
export async function signOutEverywhereAction(): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v)
    const { error } = await v.db.auth.signOut({ scope: 'global' })
    if (error) return { ok: false, error: 'Không đăng xuất được, hãy thử lại' }
    return { ok: true, data: true }
  })
}

// ---------------------------------------------------------------- Đăng nhập bằng Google / Apple (L-14)
export type OAuthProvider = 'google' | 'apple'
const PROVIDER_LABEL: Record<OAuthProvider, string> = { google: 'Google', apple: 'Apple' }

// Trả URL trang đăng nhập của Google / Apple; trình duyệt chuyển sang đó rồi quay về /auth/callback (đổi mã lấy phiên,
// cookie PKCE ghi ở đây). Lần đầu đăng nhập: trigger handle_new_user tạo hồ sơ "chờ hoàn tất" (signup_pending), trang
// /register/complete hỏi vai trò và thông tin còn thiếu. Email đã đăng ký bằng mật khẩu thì Supabase gộp vào tài khoản cũ.
export async function startOAuthAction(provider: OAuthProvider, next?: string | null): Promise<BridgeResult<string>> {
  if (provider !== 'google' && provider !== 'apple') return { ok: false, error: 'Phương thức đăng nhập không hợp lệ' }
  const label = PROVIDER_LABEL[provider]
  // Provider chưa bật thì Supabase trả lỗi JSON ở trang /authorize: kiểm tra trước để báo câu dễ hiểu
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '' },
      cache: 'no-store',
    })
    const settings = (await res.json()) as { external?: Record<string, boolean> }
    if (!settings.external?.[provider]) return { ok: false, error: `Đăng nhập bằng ${label} chưa được bật. Hãy dùng email và mật khẩu.` }
  } catch {
    return { ok: false, error: 'Không kết nối được tới máy chủ đăng nhập. Hãy thử lại.' }
  }
  const callback = new URL('/auth/callback', process.env.NEXT_PUBLIC_SITE_URL)
  const target = safeInternalPath(next ?? null, '')
  if (target) callback.searchParams.set('next', target)
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: callback.toString(), skipBrowserRedirect: true },
  })
  if (error || !data.url) return { ok: false, error: `Không mở được trang đăng nhập ${label}. Hãy thử lại.` }
  return { ok: true, data: data.url }
}

export type CompleteSignupInput = {
  role: 'student' | 'company'
  /** SV: họ tên; DN: tên doanh nghiệp */
  name: string
  /** DN: họ tên người đại diện */
  representative?: string
  phone?: string
  major?: string
  cohort?: string
  website?: string
}

// L-14: tài khoản Google / Apple chọn vai trò và điền thông tin còn thiếu (RPC complete_signup, SECURITY DEFINER), rồi
// làm mới JWT để claim user_role / signup_pending khớp hồ sơ mới.
export async function completeSignupAction(input: CompleteSignupInput): Promise<BridgeResult<Session>> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const uid = claims?.claims?.sub
  if (!uid) return { ok: false, error: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại bằng Google / Apple.' }
  const website = input.website?.trim() ? (/^https?:\/\//i.test(input.website.trim()) ? input.website.trim() : `https://${input.website.trim()}`) : undefined
  const parsed = completeSignupSchema.safeParse(input.role === 'student'
    ? { role: 'student', full_name: input.name, phone: input.phone, major: input.major, cohort: input.cohort, accepted_terms: true }
    : { role: 'company', full_name: input.representative, company_name: input.name, phone: input.phone, website, accepted_terms: true })
  if (!parsed.success) {
    const fail = zodFail(parsed.error)
    const path = parsed.error.issues[0]?.path[0]
    if (input.role === 'company' && !fail.ok) fail.field = path === 'full_name' ? 'representative' : path === 'company_name' ? 'name' : fail.field
    return fail
  }
  const { error } = await supabase.rpc('complete_signup', { p: JSON.parse(JSON.stringify(parsed.data)) as Json })
  if (error) return { ok: false, error: mapDbError(error) }
  await supabase.auth.refreshSession()
  return { ok: true, data: { userId: uid, role: parsed.data.role } }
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

// ---------------------------------------------------------------- Kết nối kèm email (UC1–UC3, C-05, C-06)
type MailIn = { body: string; recipientIds: string[] }
type SendResult = { id: string; mail: ConnectionMailDelivery }

function parseMail(mail: MailIn) {
  return connectionMailSchema.safeParse({ mailBody: mail.body, recipientIds: mail.recipientIds })
}

// Gửi các email chờ gửi của chính mình cho kết nối (src/lib/mail/connection-mail.ts không ném lỗi)
const deliver = (v: Viewer, userId: string, id: string) => deliverConnectionMails(v.db, userId, id)

/**
 * UC1: sinh viên / trưởng nhóm gửi yêu cầu tới bài toán: mô tả ý tưởng (Đề xuất kỹ thuật), thư ngỏ, email cho doanh
 * nghiệp kèm bản sao cho người chọn (tùy chọn). Hồ sơ proposal (bắt buộc) do trình duyệt tải lên sau khi có id kết nối,
 * nên email gửi sau (deferMail -> deliverConnectionMailAction); tải lỗi thì discardConnectionAction gỡ yêu cầu.
 * UC2 (C-05): doanh nghiệp mời chủ sản phẩm (productId) vào một bài toán đang mở của mình (problemId), email bắt buộc.
 * Lưu email lỗi không hủy yêu cầu đã tạo: trả mail = 'failed' để giao diện báo.
 */
export async function sendConnectionRequestAction(input: {
  problemId: string; productId?: string; mode?: 'individual' | 'group'; groupId?: string
  idea?: string; message?: string; mail?: MailIn | null; deferMail?: boolean
}): Promise<BridgeResult<SendResult>> {
  return run(async (v) => {
    const me = requireUser(v, 'student', 'company')
    const company = me.role === 'company'
    if (company && !input.mail) throw new BridgeError('Hãy nhập nội dung email gửi sinh viên', 'mailBody')
    const mail = input.mail ? parseMail(input.mail) : null
    if (mail && !mail.success) return zodFail(mail.error)
    const [ttl, { data: p }] = await Promise.all([
      getConnectionTtlOptions(v.db),
      v.db.from('Post').select('summary').eq('id', input.problemId).eq('post_type', 'business_problem').maybeSingle(),
    ])
    if (!p) throw new BridgeError('Bài toán không tồn tại.')
    let payload: Record<string, unknown>
    if (company) {
      if (!input.productId) throw new BridgeError('Hãy chọn sản phẩm muốn kết nối.')
      const { data: item } = await v.db.from('Post').select('summary').eq('id', input.productId).maybeSingle()
      if (!item) throw new BridgeError('Sản phẩm không tồn tại.')
      // bên nhận (nhóm sở hữu / sinh viên đăng sản phẩm cá nhân) do trigger lấy theo sản phẩm
      payload = { problemId: input.problemId, itemId: input.productId, message: mail?.data?.mailBody, contextGoal: p.summary,
        technicalProposal: item.summary }
    } else {
      if (input.mode === 'group' && !input.groupId) throw new BridgeError('Vui lòng chọn một nhóm.', 'groupId')
      const idea = connectionIdeaSchema.safeParse({ idea: input.idea })
      if (!idea.success) return zodFail(idea.error)
      payload = {
        problemId: input.problemId,
        applicantType: input.mode === 'group' ? 'team' : 'individual',
        teamId: input.mode === 'group' ? input.groupId : undefined,
        message: input.message ?? mail?.data?.mailBody,
        contextGoal: p.summary,
        technicalProposal: idea.data.idea,
      }
    }
    const parsed = createConnectionSchema.safeParse({ ...payload, ttlDays: ttl.defaultDays }) // U-54: cố định 7 ngày kể từ ngày gửi
    if (!parsed.success) return zodFail(parsed.error)
    const res = await conn.createConnectionRequest(v.db, { id: me.id, role: me.role }, parsed.data, ttl.options)
    if (!res?.ok || !res.id) return { ok: false, error: res?.error ?? 'Có lỗi xảy ra, vui lòng thử lại' }
    let delivery: ConnectionMailDelivery = 'none'
    if (mail?.data) {
      const saved = await conn.saveConnectionMail(v.db, me.id, res.id, 'request', mail.data)
      delivery = !saved?.ok ? 'failed' : input.deferMail ? 'queued' : await deliver(v, me.id, res.id)
    }
    done('/connections', `/problems/${input.problemId}`)
    return { ok: true, data: { id: res.id, mail: delivery } }
  })
}

/**
 * UC3: bên nhận đồng ý (kèm thông tin nhóm) hoặc từ chối (lý do + nội dung email từ chối làm ghi chú lý do) yêu cầu
 * đang chờ, kèm email phản hồi gửi bên còn lại. Trigger kiểm tra người phản hồi (trưởng nhóm / chính sinh viên).
 */
export async function respondConnectionAction(id: string, input: {
  decision: 'accept' | 'reject'; teamInfo?: string; reason?: string; mail?: MailIn | null
}): Promise<BridgeResult<SendResult>> {
  return run(async (v) => {
    const me = requireUser(v, 'student', 'company')
    const mail = input.mail ? parseMail(input.mail) : null
    if (mail && !mail.success) return zodFail(mail.error)
    let parsed
    if (input.decision === 'accept') {
      parsed = respondConnectionSchema.safeParse({ id, decision: 'accept', teamInfo: input.teamInfo })
    } else {
      if (!input.reason) throw new BridgeError('Hãy chọn lý do từ chối', 'reason')
      const note = mail?.data?.mailBody ?? ''
      // nội dung email từ chối làm luôn ghi chú lý do (ConnectionRequest.reason_note tối đa 2000 ký tự)
      if (note.length > 2000) throw new BridgeError('Nội dung email từ chối tối đa 2000 ký tự', 'mailBody')
      parsed = respondConnectionSchema.safeParse({ id, decision: 'reject', ...(await reasonId(v.db, 'connection_rejection', input.reason, note)) })
    }
    if (!parsed.success) return zodFail(parsed.error)
    const res = await conn.respondConnection(v.db, parsed.data)
    if (!res?.ok) return { ok: false, error: res?.error ?? 'Có lỗi xảy ra, vui lòng thử lại' }
    let delivery: ConnectionMailDelivery = 'none'
    if (mail?.data) {
      const saved = await conn.saveConnectionMail(v.db, me.id, id, input.decision, mail.data)
      delivery = saved?.ok ? await deliver(v, me.id, id) : 'failed'
    }
    done('/connections')
    return { ok: true, data: { id, mail: delivery } }
  })
}

// UC1: gửi (lại) các email chờ gửi / gửi lỗi của chính mình cho kết nối
export async function deliverConnectionMailAction(id: string): Promise<BridgeResult<ConnectionMailDelivery>> {
  return run(async (v) => {
    const me = requireUser(v, 'student', 'company')
    return { ok: true, data: await deliver(v, me.id, id) }
  })
}

// UC1: tải hồ sơ proposal lỗi -> gỡ hẳn yêu cầu vừa tạo (giống S-04 với bài đăng)
export async function discardConnectionAction(id: string): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'student')
    const res = await conn.discardConnectionRequest(v.db, id)
    if (res?.ok) done('/connections')
    return fromState(res, true)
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
      // U-44: giao diện dùng tên khoa chính thức, database còn tên cũ ở hai khoa
      const { data } = await v.db.from('Faculty').select('id').eq('name', FACULTY_DB_NAME[patch.faculty] ?? patch.faculty).maybeSingle()
      facultyId = data?.id
    }
    const experiences = patch.experiences?.map((e) => {
      const d = periodDates(e.period)
      if (!d) throw new BridgeError(`Thời gian "${e.period}" chưa đúng dạng MM/YYYY - MM/YYYY (hoặc NAY)`, 'experiences')
      return { id: e.id, title: e.title, organization: e.organization, description: e.description, ...d }
    })
    const input = {
      profile: {
        full_name: patch.name, headline: patch.headline, bio: patch.bio?.join('\n\n'), cohort: patch.cohort,
        contact_email: patch.email, phone: patch.phone, github_url: patch.github, portfolio_url: patch.portfolio,
        // L-09: có ngành thì database tự gán khoa theo ngành (trg_profile_major)
        avatar_url: patch.avatarUrl, faculty_id: facultyId, major: patch.major,
      },
      skills: patch.skills && [
        ...patch.skills.languages.map((name) => ({ group: 'languages', name })),
        ...patch.skills.tools.map((name) => ({ group: 'tools', name })),
        ...patch.skills.foreign.map((f) => { const [name, level] = f.split(/\s+[—–-]\s+/); return { group: 'foreign', name, level } }),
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

// ---------------------------------------------------------------- Quản trị tài khoản (L-13)
// Đổi vai trò / khóa, mở khóa / sửa MSSV qua RPC admin_update_account (database kiểm tra quyền admin và các luật).
// Có SUPABASE_SECRET_KEY thì khóa luôn ở Supabase Auth (ban): tài khoản bị khóa không làm mới phiên được nữa; không có
// khóa thì vẫn chặn được vì mọi đường vào đều kiểm tra Profile.is_active (D-10).
export async function adminUpdateAccountAction(id: string, patch: AdminAccountPatch): Promise<BridgeResult<true>> {
  return run(async (v) => {
    requireUser(v, 'admin')
    const p: Record<string, string | boolean> = {}
    if (patch.role !== undefined) p.role = patch.role
    if (patch.active !== undefined) p.is_active = patch.active
    if (patch.studentCode !== undefined) {
      const code = patch.studentCode.trim()
      if (code && !/^[0-9]{6,12}$/.test(code)) throw new BridgeError('MSSV gồm 6-12 chữ số', 'studentCode')
      p.student_code = code
    }
    if (!Object.keys(p).length) return { ok: true, data: true }
    const { error } = await v.db.rpc('admin_update_account', { p_user: id, p })
    if (error) throw error
    if (patch.active !== undefined && process.env.SUPABASE_SECRET_KEY) {
      const { error: banError } = await createAdminClient().auth.admin.updateUserById(id, {
        ban_duration: patch.active ? 'none' : '876000h',
      })
      if (banError) console.error('[admin] không cập nhật được trạng thái khóa ở Supabase Auth', banError.message)
    }
    done('/admin')
    return { ok: true, data: true }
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
