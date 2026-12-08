import type { z } from 'zod';
import type { DB } from '@/lib/db';
import { mapDbError } from '@/lib/errors';
import type { companySchema, profileSchema, studentProfileSchema, teamSchema } from '@/lib/validation/schemas';
import type { ActionState } from '@/types/backend';
import type { Json } from '@/types/database';

const orNull = <T>(v: T | undefined) => (v === undefined ? null : v);

// ---------------------------------------------------------------- Hồ sơ doanh nghiệp (1 tài khoản = 1 doanh nghiệp)
export async function upsertCompany(db: DB, userId: string, input: z.infer<typeof companySchema>): Promise<ActionState> {
  const row = {
    name: input.name,
    short_description: orNull(input.short_description),
    contact_email: input.contact_email,
    phone: orNull(input.phone),
    website: orNull(input.website),
    description: orNull(input.description),
    logo_url: orNull(input.logo_url),
    partner_since_year: orNull(input.partner_since_year),
    representative_name: orNull(input.representative_name),
    representative_title: orNull(input.representative_title),
    representative_email: orNull(input.representative_email),
    representative_phone: orNull(input.representative_phone),
    representative_website: orNull(input.representative_website),
    ...(input.extra ? { extra: JSON.parse(JSON.stringify(input.extra)) as { [key: string]: Json } } : {}),
  };
  const { data: existing, error: readErr } = await db.from('Company').select('id').eq('owner_id', userId).maybeSingle();
  if (readErr) return { error: mapDbError(readErr) };
  const res = existing
    ? await db.from('Company').update(row).eq('id', existing.id).select('id').single()
    : await db.from('Company').insert({ ...row, owner_id: userId }).select('id').single();
  if (res.error) return { error: res.error.code === '23505' ? 'Tài khoản này đã có hồ sơ doanh nghiệp' : mapDbError(res.error) };
  return { ok: true, id: res.data.id, message: 'Đã lưu hồ sơ doanh nghiệp' };
}

// ---------------------------------------------------------------- Hồ sơ cá nhân (chỉ cột được cấp quyền UPDATE)
export async function updateProfile(db: DB, userId: string, input: z.infer<typeof profileSchema>): Promise<ActionState> {
  const { error } = await db
    .from('Profile')
    .update({
      full_name: input.full_name,
      avatar_url: orNull(input.avatar_url),
      headline: orNull(input.headline),
      bio: orNull(input.bio),
      faculty_id: orNull(input.faculty_id),
      major: orNull(input.major),
      cohort: orNull(input.cohort),
      academic_title: orNull(input.academic_title),
      contact_email: orNull(input.contact_email),
      phone: orNull(input.phone),
      github_url: orNull(input.github_url),
      portfolio_url: orNull(input.portfolio_url),
    })
    .eq('id', userId);
  if (error) return { error: mapDbError(error) };
  return { ok: true, message: 'Đã lưu hồ sơ' };
}

// T-04: hồ sơ sinh viên + kỹ năng (nhãn theo tên) + kinh nghiệm + thành tích trong MỘT giao dịch (RPC save_student_profile).
// Phần nào không gửi thì giữ nguyên. Kinh nghiệm / thành tích có id thì sửa tại chỗ.
export async function saveStudentProfile(db: DB, input: z.infer<typeof studentProfileSchema>): Promise<ActionState> {
  const { error } = await db.rpc('save_student_profile', { p: JSON.parse(JSON.stringify(input)) as Json });
  if (error) return { error: mapDbError(error) };
  return { ok: true, message: 'Đã lưu hồ sơ' };
}

// ---------------------------------------------------------------- Nhóm sinh viên
export async function createTeam(db: DB, userId: string, input: z.infer<typeof teamSchema>): Promise<ActionState> {
  // trigger tự thêm người tạo làm trưởng nhóm đang hoạt động
  const { data, error } = await db
    .from('StudentTeam')
    .insert({ name: input.name, description: orNull(input.description), team_type: orNull(input.team_type), created_by: userId })
    .select('id')
    .single();
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: data.id, message: 'Đã tạo nhóm' };
}

export async function updateTeam(db: DB, teamId: string, input: z.infer<typeof teamSchema>): Promise<ActionState> {
  const { data, error } = await db
    .from('StudentTeam')
    .update({ name: input.name, description: orNull(input.description), team_type: orNull(input.team_type) })
    .eq('id', teamId)
    .select('id')
    .maybeSingle();
  if (error) return { error: mapDbError(error) };
  if (!data) return { error: 'Chỉ trưởng nhóm được sửa thông tin nhóm' };
  return { ok: true, id: teamId, message: 'Đã lưu thông tin nhóm' };
}

type TeamOp = 'invite' | 'remove' | 'transfer';

// Mời / thu hồi / xóa thành viên / chuyển nhóm trưởng — ghi thẳng "TeamMember"; trigger tg_teammember_before
// của logic kiểm tra quyền (chỉ trưởng nhóm), vai trò sinh viên, máy trạng thái và hạn lời mời.
export async function teamMemberOp(db: DB, userId: string, op: TeamOp, teamId: string, profileId: string): Promise<ActionState> {
  if (op === 'transfer') {
    const { error } = await db.rpc('transfer_team_leadership', { p_team: teamId, p_new_leader: profileId });
    if (error) return { error: mapDbError(error) };
    return { ok: true, message: 'Đã chuyển quyền trưởng nhóm' };
  }
  const { data: row, error: readErr } = await db.from('TeamMember')
    .select('membership_status').eq('team_id', teamId).eq('profile_id', profileId).maybeSingle();
  if (readErr) return { error: mapDbError(readErr) };

  if (op === 'invite') {
    if (row?.membership_status === 'active') return { error: 'Sinh viên đã là thành viên của nhóm' };
    if (row?.membership_status === 'invited') return { error: 'Đã gửi lời mời, đang chờ sinh viên phản hồi' };
    const res = row
      // mời lại người đã từ chối / bị thu hồi / hết hạn / đã rời: logic cho phép chuyển về 'invited'
      ? await db.from('TeamMember').update({ membership_status: 'invited' }).eq('team_id', teamId).eq('profile_id', profileId).select('profile_id')
      : await db.from('TeamMember').insert({ team_id: teamId, profile_id: profileId, membership_status: 'invited', invited_by: userId }).select('profile_id');
    if (res.error) return { error: mapDbError(res.error) };
    if (!res.data?.length) return { error: 'Chỉ trưởng nhóm được mời thành viên' };
    return { ok: true, message: 'Đã gửi lời mời' };
  }

  // remove: lời mời đang chờ -> thu hồi; thành viên đang hoạt động -> rời nhóm
  if (!row || !['invited', 'active'].includes(row.membership_status)) return { error: 'Sinh viên không còn trong nhóm' };
  const next = row.membership_status === 'invited' ? 'revoked' : 'left';
  const { data, error } = await db.from('TeamMember').update({ membership_status: next })
    .eq('team_id', teamId).eq('profile_id', profileId).select('profile_id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Chỉ trưởng nhóm được thu hồi lời mời hoặc xóa thành viên' };
  return { ok: true, message: next === 'revoked' ? 'Đã thu hồi lời mời' : 'Đã xóa thành viên khỏi nhóm' };
}

export async function respondTeamInvitation(db: DB, userId: string, teamId: string, accept: boolean): Promise<ActionState> {
  const { data, error } = await db.from('TeamMember')
    .update({ membership_status: accept ? 'active' : 'declined' })
    .eq('team_id', teamId).eq('profile_id', userId).eq('membership_status', 'invited').select('profile_id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Lời mời không còn hiệu lực' };
  return { ok: true, message: accept ? 'Đã vào nhóm' : 'Đã từ chối lời mời' };
}

// Rời nhóm. T-07: trưởng nhóm rời được khi nhóm chỉ còn mình -> nhóm tự giải tán (trigger tg_team_dissolve);
// nhóm còn người khác thì phải chuyển quyền trước.
export async function leaveTeam(db: DB, userId: string, teamId: string): Promise<ActionState> {
  const { data, error } = await db.from('TeamMember').update({ membership_status: 'left' })
    .eq('team_id', teamId).eq('profile_id', userId).eq('membership_status', 'active').select('profile_id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Bạn không còn là thành viên của nhóm' };
  return { ok: true, message: 'Đã rời nhóm' };
}

// ---------------------------------------------------------------- Mã tham gia nhóm (join_code)
export async function joinTeamByCode(db: DB, code: string): Promise<ActionState> {
  const { data, error } = await db.rpc('join_team_by_code', { p_code: code });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: data, message: 'Đã tham gia nhóm' };
}

// Trưởng nhóm bật (tạo mã mới) hoặc tắt (NULL) mã tham gia
export async function setTeamJoinCode(db: DB, teamId: string, enable: boolean): Promise<ActionState> {
  const code = enable ? `UIT-${crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}` : null;
  const { data, error } = await db.from('StudentTeam').update({ join_code: code }).eq('id', teamId).select('id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Chỉ trưởng nhóm được đổi mã tham gia' };
  return { ok: true, id: teamId, message: enable ? 'Đã tạo mã tham gia mới' : 'Đã tắt mã tham gia' };
}
