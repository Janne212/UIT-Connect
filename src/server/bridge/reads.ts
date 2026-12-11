import 'server-only'
import type {
  AdminAccount, AdminAccountFilter, AppNotification, Company, Connection, Group, HomeScale, Lecturer, Problem, Product,
  SecurityInfo, Session, Student,
} from '@/types'
import * as q from '@/lib/queries/frontend'
import { getConnectionTtlOptions, getAttachmentLimits } from '@/lib/queries/catalog'
import { toConnection, toNotification } from '@/lib/mappers/connections'
import { toCompany, toGroup, toLecturer, toStudent } from '@/lib/mappers/people'
import { toPostRow, toProblem, toProduct } from '@/lib/mappers/posts'
import { toHomeOverview, toScale, type HomeOverview } from '@/lib/mappers/home'
import type { DB } from '@/lib/db'
import { BridgeError, loginProviders, requireUser, sessionOf, type Viewer } from './context'

// Các hàm ĐỌC của lớp nối frontend <-> backend. Gọi qua POST /api/bridge (src/app/api/bridge/route.ts) để chạy song
// song (Server Action bị Next.js xếp hàng tuần tự nên chỉ dùng cho thao tác ghi, xem ./actions.ts).
// Mỗi hàm nhận người xem (client Supabase mang phiên + hồ sơ) rồi đến tham số của frontend. Quyền đọc do RLS quyết định.

type Ids = (string | null | undefined)[]
export type EntityRefs = { students?: Ids; companies?: Ids; groups?: Ids; lecturers?: Ids }
export type Entities = { students: Student[]; companies: Company[]; groups: Group[]; lecturers: Lecturer[] }
const ADMIN_PAGE_SIZE = 20
const uniq = (ids: (string | null | undefined)[] = []) => [...new Set(ids.filter((x): x is string => !!x))].slice(0, 200)

async function joinCodes(db: DB, teamIds: string[]) {
  const out = new Map<string, string>()
  await Promise.all(teamIds.map(async (id) => {
    const { data } = await db.rpc('get_team_join_code', { p_team: id })
    if (data) out.set(id, data)
  }))
  return out
}

async function loadEntities(v: Viewer, refs: EntityRefs): Promise<Entities> {
  const guest = !v.user
  const studentIds = uniq(refs.students)
  const lecturerIds = uniq(refs.lecturers)
  const [people, companies, teams] = await Promise.all([
    q.getProfileRows(v.db, uniq([...studentIds, ...lecturerIds]), { guest, detail: true }),
    q.getCompanyRows(v.db, uniq(refs.companies)),
    q.getTeamRows(v.db, uniq(refs.groups), guest),
  ])
  // mã tham gia: chỉ trưởng nhóm đọc được (RPC trả null với người khác)
  const leaderOf = v.user ? teams.filter((t) => t.TeamMember.some((m) => m.profile_id === v.user!.id && m.member_role === 'leader'
    && m.membership_status === 'active')).map((t) => t.id) : []
  const codes = await joinCodes(v.db, leaderOf)
  return {
    students: people.filter((p) => p.role === 'student').map(toStudent),
    lecturers: people.filter((p) => p.role !== 'student' && p.role !== 'company').map(toLecturer),
    companies: companies.map(toCompany),
    groups: teams.filter((t) => !t.deleted_at).map((t) => toGroup(t, codes.get(t.id) ?? '')),
  }
}

// Người, doanh nghiệp, nhóm mà danh sách kết nối nhắc tới (để popup chi tiết hiện tên đúng)
function connectionRefs(list: Connection[]): EntityRefs {
  return {
    companies: list.map((c) => c.companyId),
    groups: list.map((c) => c.student.groupId),
    students: list.map((c) => c.student.studentId),
  }
}
const merge = (...refs: EntityRefs[]): EntityRefs => ({
  students: refs.flatMap((r) => r.students ?? []),
  companies: refs.flatMap((r) => r.companies ?? []),
  groups: refs.flatMap((r) => r.groups ?? []),
  lecturers: refs.flatMap((r) => r.lecturers ?? []),
})

async function myConnections(v: Viewer): Promise<Connection[]> {
  if (!v.user || v.user.role === 'lecturer' || v.user.role === 'admin') return []
  // RLS: chỉ các kết nối mình là một bên
  return (await q.listConnectionRows(v.db)).map((c) => toConnection(c))
}

export type Snapshot = {
  session: Session
  entities: Entities
  connections: Connection[]
  unread: number
  myPosts: ReturnType<typeof toPostRow>[]
  pendingReviews: number
  ttl: { options: number[]; defaultDays: number }
}

export type ProblemFiltersIn = {
  query?: string; field?: string; fields?: string[]; skill?: string; skills?: string[]; state?: 'open' | 'connected' | 'expired' | ''
  sort?: 'newest' | 'oldest' | 'views'
}
export type ProductFiltersIn = {
  query?: string; field?: string; fields?: string[]; skill?: string; skills?: string[]; kind?: 'project' | 'product' | 'paper' | ''
  sort?: 'newest' | 'oldest' | 'views'
}
const pageArgs = (page: number, pageSize: number) => ({
  page: Math.max(1, Math.floor(page) || 1),
  pageSize: Math.min(60, Math.max(1, Math.floor(pageSize) || 6)),
})

export const reads = {
  // Phiên + dữ liệu của chính người dùng (header, popup tài khoản, danh sách nhóm / kết nối của tôi)
  async bootstrap(v: Viewer): Promise<Snapshot | null> {
    const session = sessionOf(v)
    if (!session || !v.user) return null
    const me = v.user
    const isStudent = me.role === 'student'
    const [memberships, connections, unread, myPosts, stats, ttl] = await Promise.all([
      isStudent ? q.listMembershipRows(v.db, me.id) : Promise.resolve([]),
      myConnections(v),
      q.countUnread(v.db),
      me.role === 'student' || me.role === 'company' ? q.listManagedPosts(v.db, { id: me.id, role: me.role }) : Promise.resolve([]),
      me.role === 'lecturer' || me.role === 'admin' ? q.getReviewStats(v.db) : Promise.resolve(null),
      getConnectionTtlOptions(v.db),
    ])
    const groupIds = memberships.map((m) => m.team_id)
    const entities = await loadEntities(v, merge(
      { students: isStudent ? [me.id] : [], companies: me.role === 'company' ? [me.id] : [], lecturers: isStudent || me.role === 'company' ? [] : [me.id] },
      { groups: groupIds },
      connectionRefs(connections),
    ))
    // thành viên + người được mời của các nhóm của tôi
    const more = await loadEntities(v, {
      students: entities.groups.flatMap((g) => [...g.members.map((m) => m.studentId), ...g.invites.map((i) => i.studentId),
        ...g.invites.map((i) => i.invitedBy)]).filter((id) => !entities.students.some((s) => s.id === id)),
    })
    entities.students.push(...more.students)
    return {
      session, entities, connections, unread, ttl,
      myPosts: myPosts.map(toPostRow),
      pendingReviews: stats?.pending ?? 0,
    }
  },

  // S-07: phiên hiện tại của trình duyệt (cookie dùng chung mọi tab): tab đang mở đối chiếu với phiên lúc tải trang
  async session(v: Viewer): Promise<Session | null> {
    return sessionOf(v)
  },

  // U-88: trang Bảo mật và riêng tư. Email đăng nhập chỉ nằm ở auth.users: đọc bằng phiên của chính người dùng
  // (getUser hỏi lại máy chủ Auth, không tin cookie), không bao giờ trả email của người khác.
  async securityInfo(v: Viewer): Promise<SecurityInfo> {
    const me = requireUser(v)
    const [{ data, error }, profile] = await Promise.all([
      v.db.auth.getUser(),
      v.db.from('Profile').select('terms_version_accepted, privacy_version_accepted, consented_at').eq('id', me.id).single(),
    ])
    if (error || !data.user) throw new BridgeError('Phiên đăng nhập đã hết hạn, hãy đăng nhập lại')
    if (profile.error) throw profile.error
    const providers = loginProviders(data.user)
    return {
      email: data.user.email ?? '',
      pendingEmail: data.user.new_email || undefined,
      providers,
      hasPassword: providers.includes('email'),
      termsVersion: profile.data.terms_version_accepted ?? undefined,
      privacyVersion: profile.data.privacy_version_accepted ?? undefined,
      consentedAt: profile.data.consented_at ?? undefined,
    }
  },

  async entities(v: Viewer, refs: EntityRefs): Promise<Entities> {
    return loadEntities(v, refs ?? {})
  },

  // ------------------------------------------------------------ Bài toán
  async searchProblems(v: Viewer, f: ProblemFiltersIn, page: number, pageSize: number) {
    const { rows, total } = await q.searchProblems(v.db, { ...f, ...pageArgs(page, pageSize) })
    const items = rows.map(toProblem)
    const { companies } = await loadEntities(v, { companies: items.map((p) => p.companyId) })
    return { items, total, companies }
  },
  async getProblem(v: Viewer, id: string) {
    const row = await q.getProblemRow(v.db, id, !v.user)
    if (!row) return null
    const problem = toProblem(row)
    const { companies } = await loadEntities(v, { companies: [problem.companyId] })
    return { problem, companies }
  },
  async listProblemsByCompany(v: Viewer, ownerId: string, publicOnly: boolean): Promise<Problem[]> {
    return (await q.listProblemsOfCompany(v.db, ownerId, publicOnly || v.user?.id !== ownerId)).map(toProblem)
  },
  async listSimilarProblems(v: Viewer, id: string, field: string, limit: number): Promise<Problem[]> {
    return (await q.listSimilar(v.db, 'problem', id, field, Math.min(limit || 3, 12)) as Awaited<ReturnType<typeof q.searchProblems>>['rows'])
      .map(toProblem)
  },

  // ------------------------------------------------------------ Sản phẩm
  async searchProducts(v: Viewer, f: ProductFiltersIn, page: number, pageSize: number) {
    const { rows, total } = await q.searchItems(v.db, { ...f, ...pageArgs(page, pageSize) })
    const items = rows.map(toProduct)
    // thẻ sản phẩm hiện tên nhóm; sản phẩm cá nhân (U-03) hiện tên sinh viên đăng
    const { groups, students } = await loadEntities(v, {
      groups: items.map((p) => p.groupId),
      students: items.filter((p) => !p.groupId).map((p) => p.authorIds[0]),
    })
    return { items, total, groups, students }
  },
  async getProduct(v: Viewer, id: string) {
    const row = await q.getItemRow(v.db, id, !v.user)
    if (!row) return null
    const product = toProduct(row)
    const ents = await loadEntities(v, { groups: [product.groupId], students: product.authorIds })
    return { product, groups: ents.groups, students: ents.students }
  },
  async listProductsByGroup(v: Viewer, groupId: string, publicOnly: boolean): Promise<Product[]> {
    return (await q.listItemsOfTeams(v.db, [groupId], publicOnly)).map(toProduct)
  },
  // L-18: tác giả = thành viên đang hoạt động của nhóm -> sản phẩm của các nhóm sinh viên đang tham gia,
  // cùng sản phẩm cá nhân của sinh viên đó (U-03)
  async listProductsByStudent(v: Viewer, studentId: string, publicOnly: boolean): Promise<Product[]> {
    const { data, error } = await v.db.from('TeamMember').select('team_id').eq('profile_id', studentId).eq('membership_status', 'active')
    if (error) throw error
    const [ofTeams, personal] = await Promise.all([
      q.listItemsOfTeams(v.db, data.map((t) => t.team_id), publicOnly),
      q.listPersonalItems(v.db, studentId, publicOnly),
    ])
    return [...ofTeams, ...personal].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(toProduct)
  },
  async listSimilarProducts(v: Viewer, id: string, field: string, limit: number): Promise<Product[]> {
    return (await q.listSimilar(v.db, 'item', id, field, Math.min(limit || 3, 12)) as Awaited<ReturnType<typeof q.searchItems>>['rows'])
      .map(toProduct)
  },

  // ------------------------------------------------------------ Quản lý bài đăng / duyệt bài
  async listMyPosts(v: Viewer) {
    const me = requireUser(v)
    if (me.role !== 'student' && me.role !== 'company') return []
    return (await q.listManagedPosts(v.db, { id: me.id, role: me.role })).map(toPostRow)
  },
  async listDeletedPosts(v: Viewer) {
    requireUser(v, 'student', 'company')
    return (await q.listDeletedPosts(v.db)).map((d) => ({
      id: d.post_id, code: d.post_code, title: d.title, kind: d.post_type === 'business_problem' ? 'problem' as const : 'product' as const,
      deletedAt: d.deleted_at,
    }))
  },
  async listReviewQueue(v: Viewer, query: string) {
    requireUser(v, 'lecturer', 'admin')
    return (await q.listReviewPosts(v.db, query ?? '')).map(toPostRow)
  },
  async reviewStats(v: Viewer) {
    requireUser(v, 'lecturer', 'admin')
    return q.getReviewStats(v.db)
  },

  // ------------------------------------------------------------ Kết nối
  async listMyConnections(v: Viewer) {
    requireUser(v)
    const connections = await myConnections(v)
    return { connections, entities: await loadEntities(v, connectionRefs(connections)) }
  },
  async getConnection(v: Viewer, id: string) {
    requireUser(v)
    const row = await q.getConnectionRow(v.db, id)
    if (!row) return null
    const connection = toConnection(row)
    return { connection, entities: await loadEntities(v, connectionRefs([connection])) }
  },
  // U-91: sinh viên phía bên kia / trong nhóm đang tham gia kết nối khác (của một kết nối, một nhóm, hoặc chính mình)
  async busyMembers(v: Viewer, target: { connectionId?: string; groupId?: string }) {
    requireUser(v)
    const args = target?.connectionId ? { p_connection: target.connectionId }
      : target?.groupId ? { p_team: target.groupId } : {}
    const { data, error } = await v.db.rpc('list_busy_members', args)
    if (error) throw error
    return (data ?? []).map((r) => ({ id: r.profile_id, name: r.full_name }))
  },
  async connectionTtl(v: Viewer) {
    return getConnectionTtlOptions(v.db)
  },
  async attachmentLimits(v: Viewer) {
    return getAttachmentLimits(v.db)
  },

  // ------------------------------------------------------------ Nhóm
  async getGroup(v: Viewer, id: string) {
    const ents = await loadEntities(v, { groups: [id] })
    const group = ents.groups[0] ?? null
    if (!group) return null
    const people = await loadEntities(v, { students: [...group.members.map((m) => m.studentId), ...group.invites.map((i) => i.studentId)] })
    return { group, students: people.students }
  },
  // Nhóm mà một sinh viên đang tham gia (người khác chỉ thấy thành viên đang hoạt động — RLS)
  async listGroupsOf(v: Viewer, studentId: string): Promise<Group[]> {
    const { data, error } = await v.db.from('TeamMember').select('team_id').eq('profile_id', studentId).eq('membership_status', 'active')
    if (error) throw error
    return (await loadEntities(v, { groups: data.map((t) => t.team_id) })).groups
  },
  async listGroupInvites(v: Viewer) {
    const me = requireUser(v, 'student')
    const memberships = await q.listMembershipRows(v.db, me.id)
    const ids = memberships.filter((m) => m.membership_status === 'invited'
      && (!m.expires_at || new Date(m.expires_at).getTime() > Date.now())).map((m) => m.team_id)
    const ents = await loadEntities(v, { groups: ids })
    const people = await loadEntities(v, { students: ents.groups.flatMap((g) => g.invites.map((i) => i.invitedBy)) })
    return { groups: ents.groups, students: people.students }
  },
  async isGroupNameTaken(v: Viewer, name: string) {
    return q.teamNameTaken(v.db, name)
  },
  // L-30: tìm theo tên (không dấu), MSSV hoặc email đăng nhập (khớp chính xác) — chỉ sinh viên gọi được
  async searchStudents(v: Viewer, query: string, excludeIds: string[]): Promise<Student[]> {
    requireUser(v, 'student')
    const term = (query ?? '').trim()
    if (term.length < 2) return []
    const { data, error } = await v.db.rpc('search_students', { p_query: term.slice(0, 100), p_limit: 10 })
    if (error) throw error
    const excluded = new Set(excludeIds ?? [])
    const ids = (data ?? []).map((r: { id: string }) => r.id).filter((id: string) => !excluded.has(id)).slice(0, 5)
    return (await loadEntities(v, { students: ids })).students
  },

  // ------------------------------------------------------------ Người dùng
  async getStudent(v: Viewer, id: string) {
    return (await loadEntities(v, { students: [id] })).students[0] ?? null
  },
  async getCompany(v: Viewer, ownerId: string) {
    return (await loadEntities(v, { companies: [ownerId] })).companies[0] ?? null
  },
  async listCompanies(v: Viewer) {
    return (await q.listCompanyRows(v.db)).map(toCompany)
  },

  // ------------------------------------------------------------ Trang chủ (U-41)
  // Mức dữ liệu (mới lập / ít / nhiều) + số liệu, đối tác, dự án tiêu biểu; như nhau với mọi người xem
  async homeOverview(v: Viewer): Promise<HomeOverview> {
    return toHomeOverview(await q.getHomeOverview(v.db))
  },
  async platformScale(v: Viewer): Promise<HomeScale> {
    return toScale(await q.getPlatformScale(v.db))
  },

  // ------------------------------------------------------------ Thông báo
  async listNotifications(v: Viewer): Promise<AppNotification[]> {
    requireUser(v)
    return (await q.listNotificationRows(v.db)).map(toNotification)
  },
  async countUnread(v: Viewer) {
    return v.user ? q.countUnread(v.db) : 0
  },

  // ------------------------------------------------------------ Quản trị tài khoản (L-13)
  async adminListAccounts(v: Viewer, f: AdminAccountFilter): Promise<{ items: AdminAccount[]; total: number; pageSize: number }> {
    requireUser(v, 'admin')
    const pageSize = ADMIN_PAGE_SIZE
    const page = Math.max(1, Math.floor(Number(f?.page) || 1))
    const { data, error } = await v.db.rpc('admin_list_accounts', {
      p_query: f?.query?.trim() || undefined,
      p_role: f?.role || undefined,
      p_status: f?.status || undefined,
      p_limit: pageSize,
      p_offset: (page - 1) * pageSize,
    })
    if (error) throw error
    const items = data.map((r): AdminAccount => ({
      id: r.id,
      email: r.email,
      name: r.full_name,
      role: r.role,
      active: r.is_active,
      pending: r.signup_pending,
      studentCode: r.student_code ?? '',
      detail: r.role === 'company' ? r.company_name ?? '' : r.role === 'student' ? [r.major, r.faculty_name].filter(Boolean).join(' · ') : r.faculty_name ?? '',
      createdAt: r.created_at,
      lastSignInAt: r.last_sign_in_at,
    }))
    // Trang vượt quá số dòng (vừa lọc lại / vừa đổi vai trò) thì RPC không trả dòng nào nên không có total_count: đếm lại
    if (!items.length && page > 1) {
      const head = await v.db.rpc('admin_list_accounts', {
        p_query: f?.query?.trim() || undefined, p_role: f?.role || undefined, p_status: f?.status || undefined, p_limit: 1, p_offset: 0,
      })
      if (head.error) throw head.error
      return { items, total: Number(head.data[0]?.total_count ?? 0), pageSize }
    }
    return { items, total: Number(data[0]?.total_count ?? 0), pageSize }
  },

  // ------------------------------------------------------------ Spam (B-08)
  async listSpamReports(v: Viewer, status: 'open' | 'dismissed' | 'confirmed' | null) {
    requireUser(v, 'lecturer', 'admin')
    const { data, error } = await v.db.rpc('list_spam_reports', status ? { p_status: status } : {})
    if (error) throw error
    return data
  },
} satisfies Record<string, (v: Viewer, ...args: never[]) => Promise<unknown>>

export type Reads = typeof reads
export type ReadName = keyof Reads
export { BridgeError }
