import type { DB } from '@/lib/db';

const MEMBER = 'Profile!TeamMember_profile_id_fkey(id, full_name, avatar_url, headline, major, cohort, student_code)';

// Các nhóm mà người dùng đang là thành viên (kèm vai trò trong nhóm)
export async function listMyTeams(db: DB, userId: string) {
  const { data, error } = await db
    .from('TeamMember')
    .select('member_role, joined_at, StudentTeam(id, name, description, avatar_url, deleted_at, created_at)')
    .eq('profile_id', userId)
    .eq('membership_status', 'active')
    .order('joined_at', { ascending: false });
  if (error) throw error;
  return data
    .filter((r) => r.StudentTeam && !r.StudentTeam.deleted_at)
    .map((r) => ({ ...r.StudentTeam!, my_role: r.member_role }));
}

export async function listMyLeaderTeams(db: DB, userId: string) {
  return (await listMyTeams(db, userId)).filter((t) => t.my_role === 'leader');
}

// Lời mời vào nhóm đang chờ người dùng trả lời
export async function listMyInvitations(db: DB, userId: string) {
  const { data, error } = await db
    .from('TeamMember')
    .select('team_id, invited_at, expires_at, StudentTeam(id, name), inviter:Profile!TeamMember_invited_by_fkey(full_name)')
    .eq('profile_id', userId)
    .eq('membership_status', 'invited')
    .order('invited_at', { ascending: false });
  if (error) throw error;
  return data;
}

// Thông tin nhóm + thành viên (người ngoài chỉ thấy thành viên đang hoạt động — RLS)
export async function getTeam(db: DB, teamId: string) {
  const { data, error } = await db
    .from('StudentTeam')
    .select(`id, name, description, avatar_url, created_by, created_at, deleted_at,
             TeamMember(member_role, membership_status, joined_at, invited_at, expires_at, ${MEMBER})`)
    .eq('id', teamId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// Sản phẩm của nhóm (thành viên thấy cả bài chưa duyệt; người ngoài chỉ bài đã đăng — RLS)
export async function listTeamItems(db: DB, teamId: string, onlyPublished = false) {
  let query = db
    .from('Post')
    .select('id, post_type, title, review_status, published_at, created_at, PortfolioItem!inner(team_id, parent_id)')
    .eq('PortfolioItem.team_id', teamId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (onlyPublished) query = query.eq('review_status', 'approved').is('hidden_at', null);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// Lịch sử hợp tác của nhóm (đang thực hiện / hoàn thành / đã dừng)
export async function getTeamEngagements(db: DB, teamId: string) {
  const { data, error } = await db
    .from('ConnectionDashboard')
    .select('id, status, problem_title, company_name, started_at, ended_at, progress_percent')
    .eq('team_id', teamId)
    .in('status', ['in_progress', 'completed', 'cancelled'])
    .order('started_at', { ascending: false });
  if (error) throw error;
  return data;
}

// Tìm sinh viên theo tên (có/không dấu) hoặc MSSV để mời vào nhóm
export async function searchStudents(db: DB, keyword: string, excludeIds: string[] = []) {
  const q = keyword.trim();
  if (q.length < 2) return [];
  const { data, error } = await db.rpc('search_students', { p_query: q.slice(0, 100), p_limit: 20 });
  if (error) throw error;
  const excluded = new Set(excludeIds);
  return data.filter((p) => !excluded.has(p.id));
}

export async function listTeams(db: DB, page = 1, pageSize = 24) {
  const { data, error, count } = await db
    .from('StudentTeam')
    .select('id, name, description, avatar_url, created_at', { count: 'exact' })
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}

// Mã tham gia nhóm: cột join_code không cấp quyền đọc cho client, chỉ trưởng nhóm lấy qua RPC
export async function getTeamJoinCode(db: DB, teamId: string) {
  const { data, error } = await db.rpc('get_team_join_code', { p_team: teamId });
  if (error) return null;
  return data;
}

// Nhóm của sinh viên kèm thành viên đang hoạt động và các project (form đăng/sửa sản phẩm)
export async function loadTeamOptions(db: DB, userId: string) {
  const myTeams = await listMyTeams(db, userId);
  return Promise.all(myTeams.map(async (t) => {
    const [detail, items] = await Promise.all([getTeam(db, t.id), listTeamItems(db, t.id)]);
    return {
      id: t.id,
      name: t.name,
      members: (detail?.TeamMember ?? []).filter((m) => m.membership_status === 'active' && m.Profile)
        .map((m) => ({ id: m.Profile!.id, full_name: m.Profile!.full_name })),
      projects: items.filter((i) => i.post_type === 'project').map((i) => ({ id: i.id, title: i.title })),
    };
  }));
}
