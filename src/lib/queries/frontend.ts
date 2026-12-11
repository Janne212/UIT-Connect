import 'server-only'
import type { DB } from '@/lib/db'
import { normalizeKeyword, prefixTsQuery } from '@/lib/utils'
import { tagSlugs } from '@/lib/format'
import { todayVN } from '@/lib/time'
import type {
  AttachmentRow, CompanyRow, ConnectionRow, ItemRow, MemberRow, NotificationRow, PostBaseRow, ProblemRow, ProfileRow, TeamRow,
} from '@/lib/mappers/rows'

// Truy vấn cho lớp nối frontend (src/server/bridge): đọc đúng các cột mà mapper (src/lib/mappers) cần.
// Theo CLAUDE.md mục 7, 9: nhận db làm tham số đầu, lỗi thì throw (bridge bắt lỗi và trả câu tiếng Việt).
// guest = người xem chưa đăng nhập: chỉ chọn các cột đã cấp cho anon (B-03, B-04), nếu không PostgREST báo lỗi quyền.

// ---------------------------------------------------------------- Cột
const TAGS = 'PostTag(sort_order, Tag(name, tag_kind))'
const CONTENT = 'PostContentItem(content_kind, title, description, metric_value, sort_order)'
const REVIEWS = 'PostReview(submission_no, status, submitted_at, decided_at, reviewer_id, reason_note, allow_resubmit, ReasonOption(label))'
const ATTACHMENTS = 'Attachment(id, attachment_kind, label, file_name, size_bytes, is_public, created_at)'
const POST = 'id, post_type, post_code, title, summary, created_by, review_status, published_at, hidden_at, deleted_at, view_count, created_at'
const MEMBERS_PUBLIC = 'TeamMember(profile_id, member_role, membership_status, joined_at)'
const MEMBERS_AUTH = 'TeamMember(profile_id, member_role, membership_status, joined_at, invited_at, invited_by, expires_at)'
const PROBLEM_PART = `BusinessProblem!inner(company_id, collaboration_type, deadline_on, team_size_min, team_size_max, funding_amount_vnd,
  estimated_duration_days, solve_status, Company(id, owner_id, name, logo_url))`
const ITEM_PART = `PortfolioItem!inner(team_id, project_form, cover_image_url, started_on, finished_on, links, Faculty(code, name),
  advisor:Profile!PortfolioItem_advisor_id_fkey(id, full_name, academic_title), StudentTeam(id, name, ${MEMBERS_PUBLIC}))`
const PROFILE_PUBLIC = 'id, role, full_name, avatar_url, headline, bio, major, cohort, academic_title, github_url, portfolio_url, Faculty(code, name)'
const PROFILE_DETAIL = `ProfileTag(level_label, sort_order, Tag(name, tag_kind)),
  ProfileExperience(id, activity_name, organization, description, started_on, ended_on, sort_order),
  ProfileAchievement(id, title, achieved_year, description, sort_order)`
const COMPANY = `id, owner_id, name, short_description, contact_email, phone, website, description, logo_url, partner_since_year,
  representative_name, representative_email, representative_phone, representative_website, extra, created_at`
const CONNECTION = `id, problem_id, item_id, company_id, applicant_type, team_id, applicant_id, direction, requested_by, message, context_goal,
  technical_proposal, resources_support, team_info, status, phase, reason_note, ended_by, deliverable_name, outcome_summary, revision_no,
  created_at, updated_at, expires_at, ReasonOption(label), Company(id, owner_id, name, logo_url),
  problem:BusinessProblem!ConnectionRequest_problem_id_fkey(id, Post!fk_problem_post(title)),
  item:PortfolioItem!fk_cr_item_id(id, Post!fk_item_post(title)),
  ConnectionMilestone(target_percent, status), ConnectionReview(reviewer_side, rating, comment),
  Attachment(id, attachment_kind, file_name, label, size_bytes),
  ConnectionMail(id, kind, sender_id, body, recipient_ids, status, sent_at, created_at)`

// Câu select ghép động (chuỗi không cố định) làm bộ phân tích kiểu của supabase-js báo lỗi: dùng builder không kiểu,
// kết quả được ép về các kiểu dòng của src/lib/mappers/rows.ts.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const from = (db: DB, table: string): any => db.from(table as 'Post')

// Bảng con nối bằng khóa ghép (id, post_type) nên PostgREST trả mảng: lấy phần tử đầu
const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null))

type Raw = Record<string, unknown>
function normalizeProblem(r: Raw): ProblemRow {
  return { ...(r as unknown as ProblemRow), BusinessProblem: one(r.BusinessProblem as ProblemRow['BusinessProblem'])! }
}
function normalizeItem(r: Raw): ItemRow {
  return { ...(r as unknown as ItemRow), PortfolioItem: one(r.PortfolioItem as ItemRow['PortfolioItem'])! }
}

// ---------------------------------------------------------------- Danh mục (bộ lọc theo TÊN nhãn)
// U-84: so theo slug, không theo tên chính xác. Lúc đăng bài, app.ensure_tag gắn nhãn theo slug, nên nhãn do người
// đầu tiên gõ ("kubernetes") giữ tên đó; trước đây chọn "Kubernetes" ở bộ lọc thì không ra bài nào.
// U-86: tên trong danh mục ("Large Language Models (LLM)", "ROS / ROS 2") khớp cả nhãn cũ chỉ ghi một phần ("LLM", "ROS").
async function tagIdsByName(db: DB, names: string[], field: boolean): Promise<number[]> {
  const slugs = [...new Set(names.flatMap(tagSlugs))]
  if (!slugs.length) return []
  const kinds = field ? ['field' as const] : (['skill', 'programming_language', 'technology'] as const)
  const { data, error } = await db.from('Tag').select('id').in('slug', slugs).in('tag_kind', [...kinds])
  if (error) throw error
  return data.map((t) => t.id)
}

export type CatalogFilters = {
  query?: string
  field?: string
  fields?: string[]
  skill?: string
  /** U-19: nhiều kỹ năng, bài có ít nhất một kỹ năng trong danh sách */
  skills?: string[]
  sort?: 'newest' | 'oldest' | 'views'
  page: number
  pageSize: number
}

// Bài đã duyệt, đang hiện, chưa xóa; lọc lĩnh vực (OR giữa các lĩnh vực chọn) VÀ kỹ năng (OR giữa các kỹ năng chọn, U-19); từ khóa có / không dấu
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function catalog<T>(db: DB, columns: string, f: CatalogFilters, build: (q: any) => unknown): Promise<{ rows: T[]; total: number }> {
  const fieldNames = [...new Set([...(f.fields ?? []), ...(f.field ? [f.field] : [])])]
  const skillNames = [...new Set([...(f.skills ?? []), ...(f.skill ? [f.skill] : [])])]
  const [fieldIds, skillIds] = await Promise.all([tagIdsByName(db, fieldNames, true), tagIdsByName(db, skillNames, false)])
  if ((fieldNames.length && !fieldIds.length) || (skillNames.length && !skillIds.length)) return { rows: [] as T[], total: 0 }
  const cols = [columns, fieldIds.length ? 'tf:PostTag!inner(tag_id)' : '', skillIds.length ? 'ts:PostTag!inner(tag_id)' : '']
    .filter(Boolean).join(', ')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = from(db, 'Post').select(cols, { count: 'exact' })
    .eq('review_status', 'approved').is('hidden_at', null).is('deleted_at', null)
  if (fieldIds.length) q = q.in('tf.tag_id', fieldIds)
  if (skillIds.length) q = q.in('ts.tag_id', skillIds)
  const keyword = normalizeKeyword(f.query)
  if (keyword) q = q.textSearch('search_tsv', prefixTsQuery(keyword), { config: 'simple' })
  q = build(q) ?? q
  q = f.sort === 'views' ? q.order('view_count', { ascending: false }).order('published_at', { ascending: false })
    : q.order('published_at', { ascending: f.sort === 'oldest' })
  const offset = (f.page - 1) * f.pageSize
  const { data, error, count } = await q.range(offset, offset + f.pageSize - 1)
  // D-14: trang vượt quá số trang (kết quả vừa ít đi) -> PostgREST báo PGRST103.
  // Trả trang rỗng kèm tổng số thật để giao diện lùi về trang cuối, không báo lỗi.
  if (error?.code === 'PGRST103' && f.page > 1) {
    const first = await catalog<T>(db, columns, { ...f, page: 1 }, build)
    return { rows: [] as T[], total: first.total }
  }
  if (error) throw error
  return { rows: (data ?? []) as T[], total: count ?? 0 }
}

export async function searchProblems(db: DB, f: CatalogFilters & { state?: 'open' | 'connected' | 'expired' | '' }) {
  const today = todayVN()
  const res = await catalog<Raw>(db, `${POST}, ${PROBLEM_PART}, ${TAGS}`, f, (q) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let x: any = q.eq('post_type', 'business_problem')
    if (f.state === 'open') x = x.eq('BusinessProblem.solve_status', 'open').gte('BusinessProblem.deadline_on', today)
    if (f.state === 'connected') x = x.in('BusinessProblem.solve_status', ['in_progress', 'solved'])
    if (f.state === 'expired') x = x.eq('BusinessProblem.solve_status', 'open').lt('BusinessProblem.deadline_on', today)
    return x
  })
  return { rows: res.rows.map(normalizeProblem), total: res.total }
}

export async function searchItems(db: DB, f: CatalogFilters & { kind?: 'project' | 'product' | 'paper' | '' }) {
  const res = await catalog<Raw>(db, `${POST}, ${ITEM_PART}, ${TAGS}`, f, (q) =>
    f.kind ? q.eq('post_type', f.kind) : q.in('post_type', ['project', 'product', 'paper']))
  return { rows: res.rows.map(normalizeItem), total: res.total }
}

// ---------------------------------------------------------------- Chi tiết bài
export async function getProblemRow(db: DB, id: string, guest: boolean) {
  const { data, error } = await from(db, 'Post').select(`${POST}, description, ${PROBLEM_PART}, ${TAGS}, ${CONTENT}, ${ATTACHMENTS}${guest ? '' : `, ${REVIEWS}`}`)
    .eq('id', id).eq('post_type', 'business_problem').maybeSingle()
  if (error) throw error
  return data ? normalizeProblem(data as Raw) : null
}

export async function getItemRow(db: DB, id: string, guest: boolean) {
  const { data, error } = await from(db, 'Post').select(`${POST}, description, ${ITEM_PART}, ${TAGS}, ${CONTENT}, ${ATTACHMENTS}${guest ? '' : `, ${REVIEWS}`}`)
    .eq('id', id).in('post_type', ['project', 'product', 'paper']).maybeSingle()
  if (error) throw error
  return data ? normalizeItem(data as Raw) : null
}

async function companyIdOfOwner(db: DB, ownerId: string) {
  const { data, error } = await db.from('Company').select('id').eq('owner_id', ownerId).maybeSingle()
  if (error) throw error
  return data?.id ?? null
}

// Bài toán của một doanh nghiệp (theo tài khoản chủ). publicOnly = chỉ bài đang công khai.
export async function listProblemsOfCompany(db: DB, ownerId: string, publicOnly: boolean, limit = 100) {
  const companyId = await companyIdOfOwner(db, ownerId)
  if (!companyId) return []
  let q = from(db, 'Post').select(`${POST}, ${PROBLEM_PART}, ${TAGS}`)
    .eq('post_type', 'business_problem').eq('BusinessProblem.company_id', companyId).is('deleted_at', null)
  if (publicOnly) q = q.eq('review_status', 'approved').is('hidden_at', null)
  const { data, error } = await q.order('created_at', { ascending: false }).limit(limit)
  if (error) throw error
  return (data as Raw[]).map(normalizeProblem)
}

export async function listItemsOfTeams(db: DB, teamIds: string[], publicOnly: boolean, limit = 100) {
  if (!teamIds.length) return []
  let q = from(db, 'Post').select(`${POST}, ${ITEM_PART}, ${TAGS}`)
    .in('post_type', ['project', 'product', 'paper']).in('PortfolioItem.team_id', teamIds).is('deleted_at', null)
  if (publicOnly) q = q.eq('review_status', 'approved').is('hidden_at', null)
  const { data, error } = await q.order('created_at', { ascending: false }).limit(limit)
  if (error) throw error
  return (data as Raw[]).map(normalizeItem)
}

// U-03: sản phẩm cá nhân (không thuộc nhóm) của một sinh viên
export async function listPersonalItems(db: DB, studentId: string, publicOnly: boolean, limit = 100) {
  let q = from(db, 'Post').select(`${POST}, ${ITEM_PART}, ${TAGS}`)
    .in('post_type', ['project', 'product', 'paper']).eq('created_by', studentId).is('PortfolioItem.team_id', null)
    .is('deleted_at', null)
  if (publicOnly) q = q.eq('review_status', 'approved').is('hidden_at', null)
  const { data, error } = await q.order('created_at', { ascending: false }).limit(limit)
  if (error) throw error
  return (data as Raw[]).map(normalizeItem)
}

// Bài cùng lĩnh vực trước, rồi các bài mới nhất khác
export async function listSimilar(db: DB, kind: 'problem' | 'item', id: string, field: string, limit: number) {
  const base = { page: 1, pageSize: limit + 1, sort: 'newest' as const }
  const pick = async (fieldName?: string) => kind === 'problem'
    ? (await searchProblems(db, { ...base, field: fieldName })).rows
    : (await searchItems(db, { ...base, field: fieldName })).rows
  const same = field ? (await pick(field)).filter((r) => r.id !== id) : []
  if (same.length >= limit) return same.slice(0, limit)
  const others = (await pick()).filter((r) => r.id !== id && !same.some((s) => s.id === r.id))
  return [...same, ...others].slice(0, limit)
}

// ---------------------------------------------------------------- Người dùng, doanh nghiệp, nhóm
export async function getProfileRows(db: DB, ids: string[], opts: { guest: boolean; detail: boolean }) {
  if (!ids.length) return [] as ProfileRow[]
  const cols = [PROFILE_PUBLIC, opts.guest ? '' : 'contact_email, phone', opts.detail ? PROFILE_DETAIL : ''].filter(Boolean).join(', ')
  const { data, error } = await from(db, 'Profile').select(cols).in('id', ids)
  if (error) throw error
  return data as unknown as ProfileRow[]
}

export async function getCompanyRows(db: DB, ownerIds: string[]) {
  if (!ownerIds.length) return [] as CompanyRow[]
  const { data, error } = await from(db, 'Company').select(COMPANY).in('owner_id', ownerIds)
  if (error) throw error
  return data as unknown as CompanyRow[]
}

export async function listCompanyRows(db: DB, limit = 200) {
  const { data, error } = await from(db, 'Company').select(COMPANY).order('name').limit(limit)
  if (error) throw error
  return data as unknown as CompanyRow[]
}

export async function getTeamRows(db: DB, ids: string[], guest: boolean) {
  if (!ids.length) return [] as TeamRow[]
  const cols = `id, name, description, team_type, created_at${guest ? '' : ', deleted_at'}, ${guest ? MEMBERS_PUBLIC : MEMBERS_AUTH}`
  const { data, error } = await from(db, 'StudentTeam').select(cols).in('id', ids)
  if (error) throw error
  return data as unknown as TeamRow[]
}

// Nhóm sinh viên đang là thành viên / đang được mời
export async function listMembershipRows(db: DB, userId: string) {
  const { data, error } = await db.from('TeamMember').select('team_id, member_role, membership_status, expires_at')
    .eq('profile_id', userId).in('membership_status', ['active', 'invited'])
  if (error) throw error
  return data as (Pick<MemberRow, 'member_role' | 'membership_status' | 'expires_at'> & { team_id: string })[]
}

// Tên nhóm đã dùng chưa (nhóm còn hoạt động; không phân biệt hoa thường, dấu — giống uq_team_name_active)
export async function teamNameTaken(db: DB, name: string) {
  const { data, error } = await db.from('StudentTeam').select('id, name').is('deleted_at', null).ilike('name', name.trim())
  if (error) throw error
  return (data ?? []).length > 0
}

// ---------------------------------------------------------------- Kết nối
export async function listConnectionRows(db: DB, limit = 500) {
  const { data, error } = await from(db, 'ConnectionRequest').select(CONNECTION).order('updated_at', { ascending: false }).limit(limit)
  if (error) throw error
  return data as unknown as ConnectionRow[]
}

export async function getConnectionRow(db: DB, id: string) {
  const { data, error } = await from(db, 'ConnectionRequest').select(CONNECTION).eq('id', id).maybeSingle()
  if (error) throw error
  return data as unknown as ConnectionRow | null
}

// ---------------------------------------------------------------- Quản lý bài đăng / duyệt bài
const MANAGE = `${POST}, ${REVIEWS}, BusinessProblem(deadline_on, Company(name)), PortfolioItem(team_id, StudentTeam(name)),
  creator:Profile!Post_created_by_fkey(full_name)`
export type ManageRow = PostBaseRow & { author: string; deadline: string | null; proposals: number; team_id: string | null }

function toManageRow(r: Raw): ManageRow {
  const bp = one(r.BusinessProblem as { deadline_on: string; Company: { name: string } | null }[])
  const it = one(r.PortfolioItem as { team_id: string | null; StudentTeam: { name: string } | null }[])
  const creator = one(r.creator as { full_name: string } | null)
  return {
    ...(r as unknown as PostBaseRow),
    // bài toán -> doanh nghiệp; sản phẩm của nhóm -> tên nhóm; sản phẩm cá nhân (U-03) -> tên sinh viên đăng
    author: bp?.Company?.name ?? it?.StudentTeam?.name ?? creator?.full_name ?? '',
    deadline: bp?.deadline_on ?? null,
    proposals: 0,
    team_id: it?.team_id ?? null,
  }
}

async function withProposalCounts(db: DB, rows: ManageRow[]) {
  const ids = rows.map((r) => r.id)
  if (!ids.length) return rows
  const { data, error } = await db.from('ConnectionRequest').select('problem_id, item_id')
    .or(`problem_id.in.(${ids.join(',')}),item_id.in.(${ids.join(',')})`)
  if (error) throw error
  const count = new Map<string, number>()
  for (const c of data ?? []) {
    const key = c.problem_id ?? c.item_id
    if (key) count.set(key, (count.get(key) ?? 0) + 1)
  }
  return rows.map((r) => ({ ...r, proposals: count.get(r.id) ?? 0 }))
}

// Bài người dùng quản lý: doanh nghiệp -> bài toán mình đăng; sinh viên -> sản phẩm của các nhóm mình làm trưởng nhóm (L-25)
// và sản phẩm cá nhân của mình (U-03)
export async function listManagedPosts(db: DB, user: { id: string; role: 'student' | 'company' }) {
  const base = () => from(db, 'Post').select(MANAGE).is('deleted_at', null).order('created_at', { ascending: false }).limit(500)
  if (user.role === 'company') {
    const { data, error } = await base().eq('post_type', 'business_problem').eq('created_by', user.id)
    if (error) throw error
    return withProposalCounts(db, (data as Raw[]).map(toManageRow))
  }
  const { data: lead, error } = await db.from('TeamMember').select('team_id')
    .eq('profile_id', user.id).eq('member_role', 'leader').eq('membership_status', 'active')
  if (error) throw error
  const teams = (lead ?? []).map((t) => t.team_id)
  const items = () => base().in('post_type', ['project', 'product', 'paper'])
  const [ofTeams, personal] = await Promise.all([
    teams.length ? items().in('PortfolioItem.team_id', teams).not('PortfolioItem', 'is', null) : Promise.resolve({ data: [], error: null }),
    items().eq('created_by', user.id).is('PortfolioItem.team_id', null).not('PortfolioItem', 'is', null),
  ])
  if (ofTeams.error) throw ofTeams.error
  if (personal.error) throw personal.error
  const rows = [...(ofTeams.data as Raw[]), ...(personal.data as Raw[])]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  return withProposalCounts(db, rows.map(toManageRow))
}

// B-10: lịch sử bài đang chờ duyệt đã xóa hẳn (chỉ người xóa đọc được)
export async function listDeletedPosts(db: DB, limit = 100) {
  const { data, error } = await db.from('PostDeletionLog').select('post_id, post_code, post_type, title, deleted_at, submitted_at')
    .order('deleted_at', { ascending: false }).limit(limit)
  if (error) throw error
  return data
}

// Trang Duyệt bài (luồng 16, T-03): mọi bài đang chờ + các bài đã chốt gần đây (hoặc kết quả tìm theo từ khóa)
export async function listReviewPosts(db: DB, query: string, decidedLimit = 300) {
  const keyword = normalizeKeyword(query)
  const base = () => {
    let q = from(db, 'Post').select(MANAGE).is('deleted_at', null)
    if (keyword) q = q.textSearch('search_tsv', prefixTsQuery(keyword), { config: 'simple' })
    return q
  }
  const [pending, decided] = await Promise.all([
    base().eq('review_status', 'pending').order('created_at', { ascending: true }).limit(2000),
    base().neq('review_status', 'pending').order('updated_at', { ascending: false }).limit(decidedLimit),
  ])
  if (pending.error) throw pending.error
  if (decided.error) throw decided.error
  return [...(pending.data as Raw[]), ...(decided.data as Raw[])].map(toManageRow)
}

// T-03: bốn ô thống kê của trang Duyệt bài
export async function getReviewStats(db: DB) {
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const head = { count: 'exact' as const, head: true }
  const [pending, approvedWeek, rejected, resubmitted] = await Promise.all([
    db.from('Post').select('id', head).eq('review_status', 'pending').is('deleted_at', null),
    db.from('PostReview').select('id', head).eq('status', 'approved').gte('decided_at', weekAgo),
    db.from('Post').select('id', head).in('review_status', ['rejected', 'expired']).is('deleted_at', null),
    db.from('PostReview').select('id', head).eq('status', 'pending').gt('submission_no', 1),
  ])
  for (const r of [pending, approvedWeek, rejected, resubmitted]) if (r.error) throw r.error
  return {
    pending: pending.count ?? 0,
    approvedThisWeek: approvedWeek.count ?? 0,
    rejected: rejected.count ?? 0,
    resubmitted: resubmitted.count ?? 0,
  }
}

// ---------------------------------------------------------------- Thông báo
export async function listNotificationRows(db: DB, limit = 100) {
  const { data, error } = await db.from('Notification').select('id, recipient_id, type, category, title, body, link_path, read_at, created_at')
    .order('created_at', { ascending: false }).limit(limit)
  if (error) throw error
  return data as unknown as NotificationRow[]
}

export async function countUnread(db: DB) {
  const { count, error } = await db.from('Notification').select('id', { count: 'exact', head: true }).is('read_at', null)
  if (error) throw error
  return count ?? 0
}

// ---------------------------------------------------------------- Tệp
export type { AttachmentRow }

// ---------------------------------------------------------------- Trang chủ (U-41)
// RPC SECURITY DEFINER: khách cũng đọc được số đếm (kể cả bài chưa duyệt, kết nối) mà không đọc được dòng dữ liệu
export async function getHomeOverview(db: DB) {
  const { data, error } = await db.rpc('home_overview')
  if (error) throw error
  return data
}

export async function getPlatformScale(db: DB) {
  const { data, error } = await db.rpc('platform_scale')
  if (error) throw error
  return data
}
