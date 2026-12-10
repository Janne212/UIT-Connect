/**
 * Sinh `supabase/seed/01_demo.sql` từ dữ liệu mock của frontend (`src/api/mock/seed.ts`) — FLAW B-07.
 *
 *   npm run seed:gen     ghi lại file SQL
 *   npm run seed:check   sinh lại trong bộ nhớ rồi so với file đã commit; khác nhau thì thoát với mã 1
 *
 * - Id dạng chữ của mock (vd `p-agile`) → UUID v5 cố định: cùng đầu vào cho cùng UUID trên mọi máy.
 * - Ngày trong mock tính tương đối so với REF_DATE (07/12/2026, giờ VN): lúc nạp, "07/12/2026" = hôm nay. Nhờ vậy
 *   lượt duyệt đang chờ, lời mời, yêu cầu kết nối đang chờ và hạn chót không tự hết hạn khi nạp lại về sau.
 * - Dữ liệu mock vi phạm luật database thì script báo lỗi kèm id, không âm thầm bỏ qua.
 * - Đã sửa các chỗ mock vi phạm luật (ghi ở FIXES bên dưới), để dữ liệu khớp backend.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import * as mock from '../src/api/mock/seed'

const OUT = resolve(__dirname, '..', 'supabase', 'seed', '01_demo.sql')
const REF_DATE = '2026-12-07'
const REF_MS = Date.parse(`${REF_DATE}T00:00:00+07:00`)
const NS = '5eed0001-75c0-4e1e-9c0a-75697463636e' // namespace UUID v5 riêng của dữ liệu mock

/* ------------------------------------------------------------------ tiện ích */

function fail(id: string, msg: string): never {
  throw new Error(`[seed] ${id}: ${msg}`)
}

function uuid5(name: string): string {
  const ns = Buffer.from(NS.replace(/-/g, ''), 'hex')
  const b = createHash('sha1').update(Buffer.concat([ns, Buffer.from(name, 'utf8')])).digest().subarray(0, 16)
  b[6] = (b[6] & 0x0f) | 0x50
  b[8] = (b[8] & 0x3f) | 0x80
  const h = b.toString('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

const id = {
  profile: (mockId: string) => uuid5(`profile/${mockId}`),
  company: (mockId: string) => uuid5(`company/${mockId}`),
  team: (mockId: string) => uuid5(`team/${mockId}`),
  post: (mockId: string) => uuid5(`post/${mockId}`),
  conn: (mockId: string) => uuid5(`connection/${mockId}`),
  other: (key: string) => uuid5(`row/${key}`),
}

type Raw = { raw: string }
type Val = string | number | boolean | null | undefined | Raw
const raw = (sql: string): Raw => ({ raw: sql })

function lit(v: Val): string {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'object') return v.raw
  if (typeof v === 'number') return String(v)
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  return `'${v.replace(/'/g, "''")}'`
}
const json = (v: unknown): Raw => raw(`${lit(JSON.stringify(v))}::jsonb`)

/** Thời điểm trong mock ('YYYY-MM-DD' hoặc 'YYYY-MM-DDTHH:MM:SS', giờ VN) → phút lệch so với REF_DATE */
function minutesOf(when: string, ctx: string): number {
  const iso = when.length === 10 ? `${when}T00:00:00+07:00` : `${when}+07:00`
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) fail(ctx, `ngày không hợp lệ "${when}"`)
  return Math.round((ms - REF_MS) / 60_000)
}
const atMin = (min: number): Raw => raw(`pg_temp.seed_at(${Math.round(min)})`)
const at = (when: string, ctx: string, addMinutes = 0): Raw => atMin(minutesOf(when, ctx) + addMinutes)
const day = (when: string, ctx: string): Raw => raw(`pg_temp.seed_day(${Math.round(minutesOf(when, ctx) / 1440)})`)

class Table {
  rows: string[] = []
  constructor(readonly name: string, readonly cols: string[], readonly tail = '') {}
  add(values: Val[]) {
    if (values.length !== this.cols.length) throw new Error(`[seed] ${this.name}: sai số cột`)
    this.rows.push(`  (${values.map(lit).join(', ')})`)
  }
  sql(): string {
    if (!this.rows.length) return ''
    return `insert into ${this.name} (${this.cols.join(', ')}) values\n${this.rows.join(',\n')}${this.tail};\n`
  }
}

/* ------------------------------------------------------------------ bảng ánh xạ */

const FACULTY_BY_NAME: Record<string, { code: string; major?: string }> = {
  'Khoa học Máy tính': { code: 'CS' },
  'Kỹ thuật Phần mềm': { code: 'SE' },
  'Công nghệ Phần mềm': { code: 'SE' }, // tên chính thức (dữ liệu mẫu, trang chủ); database còn tên cũ ở trên
  'Hệ thống Thông tin': { code: 'IS' },
  'Mạng máy tính & Truyền thông': { code: 'NC' },
  'An toàn Thông tin': { code: 'NC', major: 'An toàn Thông tin' },
  'Kỹ thuật Máy tính': { code: 'FCE' },
  'Công nghệ Thông tin': { code: 'FIT' },
  'Khoa học và Kỹ thuật Thông tin': { code: 'FIT' }, // tên chính thức; database còn "Công nghệ Thông tin"
}
const FACULTY_CODE_ALIAS: Record<string, string> = { CE: 'FCE', ISE: 'FIT' }
const FACULTY_CODES = ['CS', 'SE', 'IS', 'NC', 'FCE', 'FIT', 'TL']

const POST_REJECTION: Record<string, string> = {
  'Chưa đủ minh chứng thực nghiệm/thiếu số liệu': 'insufficient_evidence',
  'Thiếu chữ ký/ý kiến xác nhận của GVHD': 'missing_advisor_confirmation',
  'Trùng lặp đề tài từng được nghiệm thu': 'duplicate_topic',
  'Định dạng hồ sơ chưa đúng quy chuẩn': 'invalid_format',
}
const CONNECTION_REJECTION: Record<string, string> = {
  'Định hướng chưa bám sát với bài toán': 'misaligned_direction',
  'Nguồn lực / thời gian hiện tại chưa phù hợp': 'resource_mismatch',
  'Đã lựa chọn đối tác khác phù hợp hơn': 'chose_other_partner',
}
const reason = (context: string, code: string): Raw =>
  raw(`(select id from public."ReasonOption" where reason_context = '${context}' and code = '${code}')`)

const PHONE_RE = /^\+?[0-9 .()-]{8,20}$/
function phone(v: string | undefined, ctx: string): string | null {
  if (!v) return null
  const p = v.replace(/[()]/g, '').replace(/\s+/g, ' ').trim()
  if (!PHONE_RE.test(p)) fail(ctx, `số điện thoại không hợp lệ "${v}"`)
  return p
}
const url = (v: string | undefined) => (!v ? null : /^https?:\/\//i.test(v) ? v : `https://${v}`)

function collaboration(text: string, ctx: string): string {
  const t = text.toLowerCase()
  if (t.includes('nghiên cứu') && /không (hỗ trợ|tài trợ|kinh phí)/.test(t)) return 'research_unfunded'
  if (t.includes('nghiên cứu')) return 'research_funded'
  if (t.includes('thực tập')) return 'internship'
  if (t.includes('khác')) return 'other'
  fail(ctx, `hình thức hợp tác "${text}" không ánh xạ được sang 4 giá trị (L-10)`)
}
function projectForm(text: string): string {
  const t = text.toLowerCase()
  if (t.includes('tốt nghiệp')) return 'graduation_project'
  if (t.includes('môn học')) return 'course_project'
  if (t.includes('nghiên cứu')) return 'research_project'
  return 'other'
}
function teamSize(text: string, ctx: string): [number, number] {
  const m = /(\d+)\s*[–-]\s*(\d+)/.exec(text)
  if (!m) fail(ctx, `quy mô nhóm "${text}" không đọc được`)
  return [Number(m[1]), Number(m[2])]
}
function timeline(text: string): [string | null, string | null] {
  const m = /tháng\s*(\d+)\s*[–-]\s*tháng\s*(\d+)\/(\d{4})/i.exec(text)
  if (!m) return [null, null]
  const [s, e, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const last = new Date(Date.UTC(y, e, 0)).getUTCDate()
  return [`${y}-${String(s).padStart(2, '0')}-01`, `${y}-${String(e).padStart(2, '0')}-${last}`]
}
function sizeBytes(text: string): number {
  const m = /([\d.,]+)\s*(KB|MB)/i.exec(text)
  if (!m) return 1_048_576
  const n = Number(m[1].replace(',', '.'))
  return Math.round(n * (m[2].toUpperCase() === 'MB' ? 1_048_576 : 1024))
}
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const STUDENT_CODE_RE = /^([0-9]{6,12})@gm\.uit\.edu\.vn$/i
const TECH_KINDS = `array['technology','skill','programming_language']::public."TagKind"[]`
const techTag = (name: string): Raw => raw(`app.ensure_tag(${lit(name)}, ${TECH_KINDS}, 'technology')`)
const fieldTag = (name: string): Raw => raw(`app.ensure_tag(${lit(name)}, array['field']::public."TagKind"[])`)

/* ------------------------------------------------------------------ sửa chỗ mock vi phạm luật database */

// Mỗi sinh viên chỉ tham gia 1 kết nối đang thực hiện; mỗi bài toán chỉ 1 kết nối đang/đã thực hiện xong;
// kết nối theo nhóm phải do trưởng nhóm gửi (L-03).
const FIXES: Record<string, Partial<{ groupId: string; createdBy: string; problemId: string }>> = {
  // p-recsys còn yêu cầu đang chờ cn-recsys-hoai → kết nối phát hiện gian lận chuyển sang bài toán giám sát an toàn
  'cn-gnn-poc': { problemId: 'p-siem' },
  // Hoài đã ở cn-gnn-poc (NestTech) → chuyển kết nối ví điện tử sang nhóm Horizon
  'cn-gnn-wallet': { groupId: 'g-horizon', createdBy: 's-tunganh' },
  // Huy đã ở cn-gnn-poc; p-agile đã hoàn thành ở cn-fhir → AskUIT, bài toán khác của FPT
  'cn-x1': { groupId: 'g-askuit', createdBy: 's-binh', problemId: 'p-fpt-test' },
  'cn-x2': { createdBy: 's-duy' },
  'cn-x3': { createdBy: 's-tunganh' },
}

/* ------------------------------------------------------------------ dữ liệu */

// D-18: id trùng trong mock sinh hai dòng cùng khóa chính (vd hai bài toán `p-defect`) → báo lỗi ngay khi sinh
const UNIQUE_IDS: [string, { id: string }[]][] = [
  ['tài khoản', [...mock.students, ...mock.companies, ...mock.lecturers]],
  ['nhóm', mock.groups],
  ['bài đăng', [...mock.problems, ...mock.products]],
  ['kết nối', mock.connections],
  ['thông báo', mock.notifications],
]
for (const [kind, rows] of UNIQUE_IDS) {
  const seen = new Set<string>()
  for (const r of rows) {
    if (seen.has(r.id)) fail(r.id, `trùng id ${kind}`)
    seen.add(r.id)
  }
}

const users = new Table('auth.users', [
  'instance_id', 'id', 'aud', 'role', 'email', 'encrypted_password', 'email_confirmed_at', 'raw_app_meta_data',
  'raw_user_meta_data', 'created_at', 'updated_at', 'confirmation_token', 'recovery_token', 'email_change_token_new',
  'email_change',
])
const identities = new Table('auth.identities', [
  'id', 'provider_id', 'user_id', 'identity_data', 'provider', 'last_sign_in_at', 'created_at', 'updated_at',
])
const profiles = new Table('public."Profile"', [
  'id', 'role', 'full_name', 'headline', 'bio', 'faculty_id', 'major', 'cohort', 'student_code', 'academic_title',
  'contact_email', 'phone', 'github_url', 'portfolio_url', 'terms_version_accepted', 'privacy_version_accepted',
  'consented_at', 'created_at', 'updated_at',
])
const profileTags = new Table('public."ProfileTag"', ['profile_id', 'tag_id', 'level_label', 'sort_order'], ' on conflict do nothing')
const experiences = new Table('public."ProfileExperience"', [
  'id', 'profile_id', 'activity_name', 'organization', 'description', 'started_on', 'ended_on', 'sort_order',
])
const achievements = new Table('public."ProfileAchievement"', [
  'id', 'profile_id', 'title', 'achieved_year', 'is_featured', 'sort_order', 'created_at',
])
const companiesT = new Table('public."Company"', [
  'id', 'owner_id', 'name', 'short_description', 'contact_email', 'phone', 'website', 'description', 'partner_since_year',
  'representative_name', 'representative_title', 'representative_email', 'representative_phone', 'representative_website',
  'extra', 'created_at', 'updated_at',
])
const teams = new Table('public."StudentTeam"', [
  'id', 'name', 'description', 'team_type', 'join_code', 'created_by', 'created_at', 'updated_at',
])
const members = new Table('public."TeamMember"', [
  'team_id', 'profile_id', 'member_role', 'membership_status', 'invited_by', 'invited_at', 'expires_at', 'joined_at',
])
const posts = new Table('public."Post"', [
  'id', 'post_type', 'title', 'summary', 'description', 'created_by', 'review_status', 'published_at', 'hidden_at',
  'view_count', 'created_at', 'updated_at',
])
const reviews = new Table('public."PostReview"', [
  'id', 'post_id', 'submission_no', 'submitted_by', 'submitted_at', 'expires_at', 'status', 'reviewer_id', 'decided_at',
  'reason_option_id', 'reason_note', 'allow_resubmit', 'created_at',
])
const problemsT = new Table('public."BusinessProblem"', [
  'id', 'company_id', 'collaboration_type', 'deadline_on', 'team_size_min', 'team_size_max', 'funding_amount_vnd',
  'estimated_duration_days', 'solve_status',
])
const items = new Table('public."PortfolioItem"', [
  'id', 'post_type', 'team_id', 'faculty_id', 'project_form', 'started_on', 'finished_on', 'advisor_id', 'links',
])
const postTags = new Table('public."PostTag"', ['post_id', 'tag_id', 'sort_order'], ' on conflict do nothing')
const contents = new Table('public."PostContentItem"', [
  'id', 'post_id', 'content_kind', 'title', 'description', 'metric_value', 'sort_order',
])
const conns = new Table('public."ConnectionRequest"', [
  'id', 'problem_id', 'item_id', 'company_id', 'applicant_type', 'team_id', 'applicant_id', 'direction', 'requested_by',
  'message', 'context_goal', 'technical_proposal', 'resources_support', 'status', 'phase', 'expires_at', 'responded_by',
  'responded_at', 'reason_option_id', 'reason_note', 'started_at', 'proposal_approved_at', 'expected_end_at', 'ended_at',
  'ended_by', 'deliverable_name', 'outcome_summary', 'is_showcase', 'created_at', 'updated_at',
])
const participants = new Table('public."ConnectionParticipant"', [
  'connection_id', 'profile_id', 'participant_role', 'invited_by', 'notified_at',
], ' on conflict do nothing')
const milestones = new Table('public."ConnectionMilestone"', [
  'id', 'connection_id', 'seq', 'title', 'target_percent', 'status', 'completed_at', 'completed_by',
  'disbursement_amount_vnd', 'created_at',
])
const connReviews = new Table('public."ConnectionReview"', [
  'id', 'connection_id', 'reviewer_side', 'reviewer_id', 'rating', 'comment', 'is_public', 'is_featured', 'created_at',
])
const attachments = new Table('public."Attachment"', [
  'id', 'connection_id', 'attachment_kind', 'label', 'file_name', 'mime_type', 'size_bytes', 'external_url',
  'uploaded_by', 'created_at',
])
const notifications = new Table('public."Notification"', [
  'id', 'recipient_id', 'type', 'title', 'body', 'link_path', 'connection_id', 'post_id', 'team_id', 'read_at',
  'email_status', 'created_at',
])

/* ---------------- tài khoản */

const accountEmail = new Map(mock.accounts.map((a) => [a.id, a.email]))
const emails = new Set<string>()

function addUser(mockId: string, email: string, role: string, fullName: string, createdAt: string) {
  const uid = id.profile(mockId)
  const e = email.toLowerCase()
  if (emails.has(e)) fail(mockId, `email trùng "${e}"`)
  emails.add(e)
  users.add([
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', e, raw('(select h from pg_temp_pw)'),
    at(createdAt, mockId), json({ provider: 'email', providers: ['email'], mock: true }),
    json({ full_name: fullName, role }), at(createdAt, mockId), at(createdAt, mockId), '', '', '', '',
  ])
  identities.add([
    id.other(`identity/${mockId}`), uid, uid, json({ sub: uid, email: e, email_verified: true, phone_verified: false }),
    'email', null, at(createdAt, mockId), at(createdAt, mockId),
  ])
  return uid
}

// D-19: trước '2026-05-01', muộn hơn các bài mẫu ghi ngày 2024–2025 (U-16) nên bộ small / large báo "hoạt động xảy ra
// trước khi tài khoản được tạo"; nay trước mọi hoạt động của dữ liệu mẫu
const ACCOUNT_CREATED = '2024-09-01'
const studentIds = new Set(mock.students.map((s) => s.id))

for (const s of mock.students) {
  const fac = FACULTY_BY_NAME[s.faculty] ?? fail(s.id, `khoa "${s.faculty}" không có trong danh mục`)
  const email = accountEmail.get(s.id) ?? s.email
  const uid = addUser(s.id, email, 'student', s.name, ACCOUNT_CREATED)
  profiles.add([
    uid, 'student', s.name, s.headline || null, s.bio.join('\n\n') || null,
    raw(`(select id from public."Faculty" where code = '${fac.code}')`), fac.major ?? null, s.cohort || null,
    STUDENT_CODE_RE.exec(email)?.[1] ?? null, null, s.email, phone(s.phone, s.id), url(s.github), url(s.portfolio),
    '1.0', '1.0', at(ACCOUNT_CREATED, s.id), at(ACCOUNT_CREATED, s.id), at(ACCOUNT_CREATED, s.id),
  ])
  let ord = 0
  for (const name of s.skills.languages) {
    profileTags.add([uid, raw(`app.ensure_tag(${lit(name)}, array['programming_language']::public."TagKind"[], 'programming_language')`), null, ord++])
  }
  for (const name of s.skills.tools) {
    profileTags.add([uid, techTag(name), null, ord++])
  }
  for (const f of s.skills.foreign) {
    const [name, level] = f.split(/\s+—\s+/)
    profileTags.add([uid, raw(`app.ensure_tag(${lit(name.trim())}, array['foreign_language']::public."TagKind"[], 'foreign_language')`), level?.trim() || null, ord++])
  }
  s.experiences.forEach((e, i) => {
    const m = /(\d{2})\/(\d{4})\s*[–-]\s*(?:(\d{2})\/(\d{4})|NAY)/i.exec(e.period) ?? fail(s.id, `thời gian kinh nghiệm "${e.period}"`)
    experiences.add([
      id.other(`exp/${s.id}/${i}`), uid, e.title, e.organization || null, e.description || null,
      `${m[2]}-${m[1]}-01`, m[3] ? `${m[4]}-${m[3]}-01` : null, i,
    ])
  })
  s.achievements.forEach((a, i) => {
    achievements.add([id.other(`ach/${s.id}/${i}`), uid, a.title, Number(a.year), false, i, at(ACCOUNT_CREATED, s.id)])
  })
}

// Giảng viên: mock + GVHD ghi bằng tên trong sản phẩm (tạo thêm tài khoản giảng viên tương ứng)
const lecturerByName = new Map<string, string>()
const lecturers = [...mock.lecturers]
for (const p of mock.products) {
  if (p.advisor && !lecturers.some((l) => l.name === p.advisor)) {
    const lid = `l-${slug(p.advisor.replace(/^(PGS\.\s*TS\.|TS\.|ThS\.)\s*/, ''))}`
    lecturers.push({ id: lid, name: p.advisor, initials: '', faculty: 'Khoa học Máy tính', email: `${lid.slice(2).replace(/-/g, '')}@uit.edu.vn` })
  }
}
for (const l of lecturers) {
  const m = /^((?:PGS\.\s*)?TS\.|ThS\.)\s*(.+)$/.exec(l.name)
  const fac = FACULTY_BY_NAME[l.faculty] ?? fail(l.id, `khoa "${l.faculty}"`)
  const uid = addUser(l.id, accountEmail.get(l.id) ?? l.email, 'lecturer', l.name, ACCOUNT_CREATED)
  profiles.add([
    uid, 'lecturer', m ? m[2] : l.name, 'Giảng viên', null, raw(`(select id from public."Faculty" where code = '${fac.code}')`),
    null, null, null, m ? m[1] : null, l.email, null, null, null, '1.0', '1.0', at(ACCOUNT_CREATED, l.id),
    at(ACCOUNT_CREATED, l.id), at(ACCOUNT_CREATED, l.id),
  ])
  lecturerByName.set(l.name, uid)
}

// Doanh nghiệp: mỗi doanh nghiệp một tài khoản chủ (mock chỉ có 2 tài khoản đăng nhập; còn lại dùng email liên hệ)
const companyOwner = new Map<string, string>()
for (const c of mock.companies) {
  const email = accountEmail.get(c.id) ?? `contact@${c.id.replace(/^c-/, '')}.vn`
  const repName = c.representative.name && c.representative.name !== 'Đại diện doanh nghiệp' ? c.representative.name : null
  const uid = addUser(c.id, email, 'company', repName ?? c.name, ACCOUNT_CREATED)
  companyOwner.set(c.id, uid)
  profiles.add([
    uid, 'company', repName ?? `Đại diện ${c.name}`, null, null, null, null, null, null, null, email, null, null, null,
    '1.0', '1.0', at(ACCOUNT_CREATED, c.id), at(ACCOUNT_CREATED, c.id), at(ACCOUNT_CREATED, c.id),
  ])
  const year = Number(c.partnerSince)
  companiesT.add([
    id.company(c.id), uid, c.name, c.tagline || null, c.email, c.phone || null, url(c.website), c.about.join('\n\n') || null,
    Number.isFinite(year) ? year : null, repName, repName ? 'Đại diện kết nối' : null, repName ? c.representative.email || null : null,
    repName ? c.representative.phone || null : null, repName ? url(c.representative.website) : null,
    json({ short_name: c.shortName, legal_name: c.legalName, capabilities: c.capabilities, directions: c.directions }),
    at(ACCOUNT_CREATED, c.id), at(ACCOUNT_CREATED, c.id),
  ])
}

/* ---------------- nhóm */

const groupById = new Map(mock.groups.map((g) => [g.id, g]))
const leaderOf = (gid: string) => groupById.get(gid)?.members.find((m) => m.role === 'leader')?.studentId ?? fail(gid, 'nhóm không có trưởng nhóm')
for (const g of mock.groups) {
  const leader = leaderOf(g.id)
  if (g.members.filter((m) => m.role === 'leader').length !== 1) fail(g.id, 'phải có đúng 1 trưởng nhóm')
  teams.add([id.team(g.id), g.name, g.description || null, g.type || null, g.inviteCode.toUpperCase(), id.profile(leader), at(g.createdAt, g.id), at(g.createdAt, g.id)])
  for (const m of g.members) {
    if (!studentIds.has(m.studentId)) fail(g.id, `thành viên ${m.studentId} không phải sinh viên`)
    members.add([id.team(g.id), id.profile(m.studentId), m.role, 'active', m.role === 'leader' ? null : id.profile(leader), null, null, at(m.joinedAt, g.id)])
  }
  for (const inv of g.invites) {
    if (g.members.some((m) => m.studentId === inv.studentId)) fail(g.id, `${inv.studentId} vừa là thành viên vừa được mời`)
    // lời mời có hạn 7 ngày: ngày gửi trong mock quá cũ thì dời về 5 ngày trước, để lời mời vẫn còn hiệu lực
    let sent = minutesOf(inv.sentAt, g.id)
    if (sent + 7 * 1440 <= 1440) sent = -5 * 1440
    members.add([id.team(g.id), id.profile(inv.studentId), 'member', 'invited', id.profile(inv.invitedBy), atMin(sent), atMin(sent + 7 * 1440), null])
  }
}

/* ---------------- bài đăng */

const LECTURER_DEFAULT = id.profile(mock.lecturers[0].id)
type Review = (typeof mock.problems)[number]['review']

/** Ghi các lượt duyệt; trả phút của lần duyệt cuối (published_at của bài đã duyệt) */
function addReviews(postId: string, mockId: string, owner: string, status: string, r: Review, postedAt: string): number {
  const n = Math.max(1, r.submitCount)
  const postedMin = minutesOf(postedAt, mockId)
  const submittedMin = Math.max(postedMin, minutesOf(r.submittedAt, mockId))
  const decidedMin = Math.max(submittedMin, r.reviewedAt ? minutesOf(r.reviewedAt, mockId) : submittedMin) + 60
  for (let i = 1; i <= n; i++) {
    const last = i === n
    const sub = last ? submittedMin : postedMin
    const st = !last ? 'rejected' : status === 'hidden' ? 'approved' : status
    const decided = st === 'pending' ? null : last ? decidedMin : sub + 60
    const reviewer = st === 'pending' ? null : (r.reviewerId ? id.profile(r.reviewerId) : LECTURER_DEFAULT)
    let reasonId: Raw | null = null
    let note: string | null = null
    if (st === 'rejected') {
      const code = last ? POST_REJECTION[r.rejectReason ?? ''] ?? (r.rejectReason ? fail(mockId, `lý do "${r.rejectReason}" không có trong ReasonOption`) : 'other') : 'other'
      reasonId = reason('post_rejection', code)
      note = (last ? r.rejectNote : null) ?? 'Bổ sung thông tin theo góp ý của giảng viên.'
    }
    if (st === 'pending' && sub + 7 * 1440 <= 0) fail(mockId, 'lượt duyệt đang chờ đã quá hạn 7 ngày')
    if (decided !== null && decided > 0) fail(mockId, 'thời điểm duyệt ở tương lai')
    reviews.add([
      id.other(`review/${mockId}/${i}`), postId, i, owner, atMin(sub), atMin(sub + 7 * 1440), st, reviewer,
      decided === null ? null : atMin(decided), reasonId, note,
      st === 'rejected' ? (last ? r.allowResubmit ?? true : true) : true, atMin(sub),
    ])
  }
  return decidedMin
}

const postStatus = (status: string) => (status === 'hidden' ? 'approved' : status)

const problemById = new Map(mock.problems.map((p) => [p.id, p]))
for (const p of mock.problems) {
  const owner = companyOwner.get(p.companyId) ?? fail(p.id, `doanh nghiệp ${p.companyId} không tồn tại`)
  const pid = id.post(p.id)
  const decided = addReviews(pid, p.id, owner, p.status, p.review, p.postedAt)
  const published = p.status === 'approved' || p.status === 'hidden' ? atMin(decided) : null
  posts.add([
    pid, 'business_problem', p.title, p.summary, p.description.join('\n\n'), owner, postStatus(p.status), published,
    p.status === 'hidden' ? atMin(Math.max(decided + 60, -2880)) : null, p.views, at(p.postedAt, p.id), at(p.postedAt, p.id),
  ])
  const collab = collaboration(p.collaboration, p.id)
  const [min, max] = teamSize(p.teamSize, p.id)
  const funding = collab === 'research_funded'
    ? Number((p.benefits.map((b) => /([\d.]+)\s*đ/.exec(b.description)?.[1]).find(Boolean) ?? '0').replace(/\./g, '')) || null
    : null
  problemsT.add([pid, id.company(p.companyId), collab, day(p.deadline, p.id), min, max, funding, null, 'open'])
  postTags.add([pid, fieldTag(p.field), 0])
  ;[...new Set([...p.skills, ...p.tags])].forEach((t, i) => postTags.add([pid, techTag(t), i + 1]))
  p.requirements.forEach((t, i) => contents.add([id.other(`pci/${p.id}/req/${i}`), pid, 'requirement', t, null, null, i]))
  p.expectedResults.forEach((t, i) => contents.add([id.other(`pci/${p.id}/del/${i}`), pid, 'deliverable', t, null, null, i]))
  p.benefits.forEach((b, i) => contents.add([id.other(`pci/${p.id}/ben/${i}`), pid, 'benefit', b.title, b.description || null, null, i]))
}

const productById = new Map(mock.products.map((p) => [p.id, p]))
for (const p of mock.products) {
  if (!groupById.has(p.groupId)) fail(p.id, `nhóm ${p.groupId} không tồn tại`)
  const owner = id.profile(leaderOf(p.groupId))
  const pid = id.post(p.id)
  const code = FACULTY_CODE_ALIAS[p.faculty] ?? p.faculty
  if (!FACULTY_CODES.includes(code)) fail(p.id, `mã khoa "${p.faculty}" không có trong danh mục`)
  const decided = addReviews(pid, p.id, owner, p.status, p.review, p.postedAt)
  const published = p.status === 'approved' || p.status === 'hidden' ? atMin(decided) : null
  posts.add([
    pid, p.kind, p.title, p.summary, p.description.join('\n\n'), owner, postStatus(p.status), published,
    p.status === 'hidden' ? atMin(Math.max(decided + 60, -2880)) : null, p.views, at(p.postedAt, p.id), at(p.postedAt, p.id),
  ])
  const [start, end] = timeline(p.timeline)
  const links = [
    ...(p.githubUrl ? [{ type: 'github', label: 'GitHub', url: p.githubUrl }] : []),
    ...(p.demoUrl ? [{ type: 'demo', label: 'Demo', url: p.demoUrl }] : []),
  ]
  const advisor = p.advisor ? lecturerByName.get(p.advisor) ?? fail(p.id, `GVHD "${p.advisor}" không có tài khoản`) : null
  items.add([
    pid, p.kind, id.team(p.groupId), raw(`(select id from public."Faculty" where code = '${code}')`),
    p.kind === 'project' ? projectForm(p.collaboration) : null, start, end, advisor, json(links),
  ])
  postTags.add([pid, fieldTag(p.field), 0])
  ;[...new Set(p.tech)].forEach((t, i) => postTags.add([pid, techTag(t), i + 1]))
  p.metrics.forEach((m, i) => contents.add([id.other(`pci/${p.id}/metric/${i}`), pid, 'highlight', m.label, null, m.value, i]))
  p.highlights.forEach((h, i) => contents.add([id.other(`pci/${p.id}/hl/${i}`), pid, 'highlight', h, null, null, p.metrics.length + i]))
}

/* ---------------- kết nối */

const busy = new Map<string, string>() // sinh viên -> kết nối đang thực hiện
const activeProblem = new Map<string, string>() // bài toán -> kết nối đang/đã thực hiện
const PCT = [25, 50, 75, 100]

for (const raw0 of mock.connections) {
  const c = { ...raw0, ...(FIXES[raw0.id] ?? {}) } as typeof raw0 & { groupId?: string }
  const fix = FIXES[raw0.id]
  const student = fix?.groupId ? { groupId: fix.groupId } : c.student
  const problemId = fix?.problemId ?? c.problemId
  const cid = id.conn(c.id)
  const isProduct = c.target === 'product'
  const problem = problemId ? problemById.get(problemId) ?? fail(c.id, `bài toán ${problemId} không tồn tại`) : null
  const product = c.productId ? productById.get(c.productId) ?? fail(c.id, `sản phẩm ${c.productId} không tồn tại`) : null
  if (isProduct && !product) fail(c.id, 'kết nối sản phẩm thiếu productId')
  if (!isProduct && !problem) fail(c.id, 'kết nối bài toán thiếu problemId')
  const companyMock = problem ? problem.companyId : c.companyId
  const companyUid = companyOwner.get(companyMock) ?? fail(c.id, `doanh nghiệp ${companyMock}`)
  const teamMock = isProduct ? product!.groupId : student.groupId
  const direction = c.initiator === 'company' ? 'company_to_team' : 'team_to_company'
  const requestedBy = id.profile(c.createdBy)
  if (direction === 'team_to_company' && teamMock && leaderOf(teamMock) !== c.createdBy) fail(c.id, 'kết nối nhóm phải do trưởng nhóm gửi (L-03)')
  if (direction === 'company_to_team' && c.createdBy !== companyMock) fail(c.id, 'lời mời phải do chính doanh nghiệp gửi')
  if (problem && problem.status !== 'approved') fail(c.id, `bài toán ${problem.id} chưa được duyệt`)
  if (product && product.status !== 'approved') fail(c.id, `sản phẩm ${product.id} chưa được duyệt`)

  const memberIds = teamMock
    ? groupById.get(teamMock)!.members.map((m) => m.studentId)
    : [student.studentId ?? fail(c.id, 'thiếu sinh viên')]
  const started = ['in_progress', 'completed', 'cancelled'].includes(c.status)
  if (c.status === 'in_progress') {
    for (const s of memberIds) {
      if (busy.has(s)) fail(c.id, `${s} đã tham gia kết nối đang thực hiện ${busy.get(s)}`)
      busy.set(s, c.id)
    }
  }
  if (problem && started) {
    if (activeProblem.has(problem.id)) fail(c.id, `bài toán ${problem.id} đã có kết nối ${activeProblem.get(problem.id)}`)
    activeProblem.set(problem.id, c.id)
  }

  const receiverUid = direction === 'team_to_company' ? companyUid : id.profile(teamMock ? leaderOf(teamMock) : student.studentId!)
  const createdMin = minutesOf(c.createdAt, c.id)
  const updatedMin = minutesOf(c.updatedAt, c.id) + 120
  const phase = started ? (c.status === 'completed' ? 'closing' : (['proposal_review', 'execution', 'closing'] as const)[c.stage - 1]) : null
  const startedMin = started ? createdMin + 2 * 1440 + 60 : null
  const respondedMin = c.status === 'rejected' ? updatedMin : startedMin
  const approvedMin = phase === 'execution' || phase === 'closing' ? createdMin + 5 * 1440 + 60 : null
  const endedMin = c.status === 'completed' || c.status === 'cancelled' || c.status === 'withdrawn' ? updatedMin : null
  const est = 70
  if (c.status === 'pending' && createdMin + 30 * 1440 <= 0) fail(c.id, 'yêu cầu đang chờ đã quá hạn phản hồi')
  if (approvedMin !== null && (endedMin ?? 0) <= approvedMin) fail(c.id, 'thời điểm kết thúc phải sau khi duyệt proposal')
  if (updatedMin > 0) fail(c.id, 'updatedAt ở tương lai')
  const companyName = mock.companies.find((x) => x.id === companyMock)!.name
  const message = direction === 'company_to_team'
    ? `${companyName} quan tâm tới ${isProduct ? `sản phẩm “${product!.title}”` : `bài toán “${problem!.title}”`} và mong muốn hợp tác.`
    : null
  let reasonId: Raw | null = null
  let note: string | null = null
  if (c.status === 'rejected') {
    reasonId = reason('connection_rejection', CONNECTION_REJECTION[c.rejectReason ?? ''] ?? 'other')
    note = c.rejectNote ?? c.rejectReason ?? 'Doanh nghiệp chưa phù hợp ở thời điểm này.'
  }
  const funding = problem && collaboration(problem.collaboration, problem.id) === 'research_funded' ? 50_000_000 : null
  conns.add([
    cid, problem ? id.post(problem.id) : null, product ? id.post(product.id) : null, id.company(companyMock),
    teamMock ? 'team' : 'individual', teamMock ? id.team(teamMock) : null, teamMock ? null : id.profile(student.studentId!),
    direction, requestedBy, message, c.context || null, c.proposal || null, c.resources.join('\n') || null, c.status, phase,
    atMin(createdMin + 30 * 1440), respondedMin !== null ? receiverUid : null, respondedMin !== null ? atMin(respondedMin) : null,
    reasonId, note, startedMin !== null ? atMin(startedMin) : null, approvedMin !== null ? atMin(approvedMin) : null,
    startedMin !== null ? atMin(startedMin + est * 1440) : null, endedMin !== null ? atMin(endedMin) : null,
    endedMin !== null ? (c.status === 'withdrawn' ? requestedBy : companyUid) : null,
    c.completion?.deliverable || null, c.completion?.result || null, c.status === 'completed' && (c.completion?.rating ?? 0) >= 5,
    atMin(createdMin), atMin(updatedMin),
  ])

  if (c.attachment) {
    attachments.add([
      id.other(`att/${c.id}`), cid, 'proposal', 'Đề cương / đề xuất', c.attachment.name, 'application/pdf',
      sizeBytes(c.attachment.size), `https://example.com/uit-connect/${encodeURIComponent(c.attachment.name)}`, requestedBy, atMin(createdMin + 10),
    ])
  }

  if (startedMin !== null) {
    for (const s of memberIds) participants.add([cid, id.profile(s), 'member', receiverUid, atMin(startedMin)])
    participants.add([cid, companyUid, 'company_rep', receiverUid, atMin(startedMin)])
    const advisorName = product?.advisor
    if (advisorName) participants.add([cid, lecturerByName.get(advisorName)!, 'advisor', receiverUid, atMin(startedMin)])
  }
  if (approvedMin !== null) {
    const done = c.status === 'completed' ? 4 : PCT.filter((p) => p <= c.progress).length
    const lastMin = endedMin ?? updatedMin
    const reporter = id.profile(teamMock ? leaderOf(teamMock) : student.studentId!)
    PCT.forEach((pct, i) => {
      const completed = i < done
      milestones.add([
        id.other(`ms/${c.id}/${pct}`), cid, i + 1, `Đạt ${pct}% tiến độ`, pct, completed ? 'completed' : 'pending',
        completed ? atMin(approvedMin + ((i + 1) * (lastMin - approvedMin)) / (done + 1)) : null, completed ? reporter : null,
        completed && funding ? Math.floor(funding / 4) : null, atMin(approvedMin),
      ])
    })
  }
  if (c.status === 'completed') {
    if (!c.completion) fail(c.id, 'kết nối đã hoàn thành phải có đánh giá (L-05)')
    connReviews.add([
      id.other(`review-conn/${c.id}`), cid, 'company', companyUid, c.completion.rating, c.completion.comment || null, true,
      c.completion.rating >= 5 && !!c.completion.comment, atMin(endedMin!),
    ])
  }
}

/* ---------------- thông báo */

function notificationType(n: (typeof mock.notifications)[number]): string {
  if (n.category === 'review') return n.badge === 'OK' ? 'review_approved' : n.badge === 'TC' ? 'review_rejected' : 'review_submitted'
  if (n.category === 'connection') return n.badge === 'HT' ? 'connection_completed' : n.badge === 'KN' && /mới|tạo kết nối/i.test(n.title) ? 'connection_received' : 'connection_progress'
  if (n.category === 'group') return /lời mời/i.test(n.title) ? 'team_invitation_received' : 'team_member_joined'
  return /sắp hết hạn/i.test(n.title) ? 'problem_deadline_approaching' : 'system'
}
for (const n of mock.notifications) {
  const href = n.href ?? null
  const postMock = href ? /^\/(?:products|problems)\/([\w-]+)/.exec(href)?.[1] : undefined
  if (postMock && !problemById.has(postMock) && !productById.has(postMock)) fail(n.id, `bài ${postMock} không tồn tại`)
  // U-01: thông báo kết nối -> /connections?open=<id kết nối> (mở thẳng popup)
  const connMock = href?.startsWith('/connections') ? /[?&]open=([\w-]+)/.exec(href)?.[1] : undefined
  if (connMock && !mock.connections.some((c) => c.id === connMock)) fail(n.id, `kết nối ${connMock} không tồn tại`)
  // đường dẫn của mock dùng id phía frontend -> đổi sang uuid của database
  const link = !href ? null
    : postMock ? href.replace(postMock, id.post(postMock))
    : connMock ? href.replace(`open=${connMock}`, `open=${id.conn(connMock)}`)
    : href
  notifications.add([
    id.other(`notification/${n.id}`), id.profile(n.userId), notificationType(n), n.title, n.body, link,
    connMock ? id.conn(connMock) : null, postMock ? id.post(postMock) : null, null,
    n.read ? at(n.createdAt, n.id, 60) : null, 'not_required', at(n.createdAt, n.id),
  ])
}

/* ------------------------------------------------------------------ xuất SQL */

const sql = `-- =====================================================================================
-- DỮ LIỆU MOCK (demo) — SINH TỰ ĐỘNG bởi scripts/generate-seed.ts từ src/api/mock/seed.ts. KHÔNG SỬA TAY:
-- sửa seed.ts hoặc script rồi chạy \`npm run seed:gen\`. Xem docs/MOI-TRUONG.md mục 6.
--
-- CHỈ dùng cho Supabase local / database test: mọi tài khoản dùng chung mật khẩu 12345678.
-- Ngày tương đối: mốc ${REF_DATE} của mock = ngày nạp dữ liệu (giờ Việt Nam).
-- Nạp với session_replication_role = replica (tắt trigger), nên file tự ghi đủ dữ liệu suy ra: hồ sơ, lượt duyệt,
-- người tham gia, mốc tiến độ, đánh giá, solve_status.
-- =====================================================================================

do $$
begin
  if exists (select 1 from auth.users where coalesce(raw_app_meta_data ->> 'mock', '') <> 'true') then
    raise exception 'Database đã có tài khoản thật: chỉ nạp dữ liệu mock vào database local vừa reset';
  end if;
  if exists (select 1 from auth.users) then
    raise exception 'Dữ liệu mock đã được nạp. Chạy "npm run mock:small" hoặc "npm run mock:large" để reset rồi nạp lại';
  end if;
end $$;

set session_replication_role = replica;

-- thời điểm = 00:00 hôm nay (giờ VN) + p_min phút; ngày = hôm nay (giờ VN) + p_days
create or replace function pg_temp.seed_at(p_min integer) returns timestamptz language sql stable as $$
  select (date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') + make_interval(mins => p_min)) at time zone 'Asia/Ho_Chi_Minh' $$;
create or replace function pg_temp.seed_day(p_days integer) returns date language sql stable as $$
  select (now() at time zone 'Asia/Ho_Chi_Minh')::date + p_days $$;
create temp table pg_temp_pw as select extensions.crypt('12345678', extensions.gen_salt('bf', 10)) as h;

${[
  users, identities, profiles, profileTags, experiences, achievements, companiesT, teams, members, posts, reviews,
  problemsT, items, postTags, contents, conns, attachments, participants, milestones, connReviews, notifications,
].map((t) => t.sql()).join('\n')}
-- solve_status suy từ kết nối
update public."BusinessProblem" bp set solve_status = case
    when exists (select 1 from public."ConnectionRequest" cr where cr.problem_id = bp.id and cr.status = 'in_progress') then 'in_progress'
    when exists (select 1 from public."ConnectionRequest" cr where cr.problem_id = bp.id and cr.status = 'completed') then 'solved'
    else 'open' end::public."SolveStatus"
 where bp.id in (select problem_id from public."ConnectionRequest");

-- U-07: tên chủ bài (doanh nghiệp / nhóm + thành viên / sinh viên) để tìm kiếm, vì trigger đang tắt
do $$ begin perform app.refresh_post_owner(array(select id from public."Post")); end $$;

drop table pg_temp_pw;
set session_replication_role = origin;
`

const check = process.argv.includes('--check')
if (check) {
  const current = existsSync(OUT) ? readFileSync(OUT, 'utf8') : ''
  if (current !== sql) {
    console.error('supabase/seed/01_demo.sql chưa khớp src/api/mock/seed.ts. Chạy: npm run seed:gen')
    process.exit(1)
  }
  console.log('01_demo.sql khớp dữ liệu mock.')
} else {
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, sql)
  console.log(`Đã ghi ${OUT} (${users.rows.length} tài khoản, ${posts.rows.length} bài, ${conns.rows.length} kết nối, ${notifications.rows.length} thông báo).`)
}
