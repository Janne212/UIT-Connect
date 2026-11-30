import type { z } from 'zod';
import type { DB } from '@/lib/db';
import { mapDbError } from '@/lib/errors';
import type { companySchema, profileSchema, teamSchema } from '@/lib/validation/schemas';
import type { ActionState } from '@/types';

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

// ---------------------------------------------------------------- Nhóm sinh viên
export async function createTeam(db: DB, userId: string, input: z.infer<typeof teamSchema>): Promise<ActionState> {
  // trigger tự thêm người tạo làm trưởng nhóm đang hoạt động
  const { data, error } = await db
    .from('StudentTeam')
    .insert({ name: input.name, description: orNull(input.description), created_by: userId })
    .select('id')
    .single();
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: data.id, message: 'Đã tạo nhóm' };
}

export async function updateTeam(db: DB, teamId: string, input: z.infer<typeof teamSchema>): Promise<ActionState> {
  const { data, error } = await db
    .from('StudentTeam')
    .update({ name: input.name, description: orNull(input.description) })
    .eq('id', teamId)
    .select('id')
    .maybeSingle();
  if (error) return { error: mapDbError(error) };
  if (!data) return { error: 'Chỉ trưởng nhóm được sửa thông tin nhóm' };
  return { ok: true, id: teamId, message: 'Đã lưu thông tin nhóm' };
}

type TeamOp = 'invite' | 'remove' | 'transfer';
const TEAM_OK: Record<TeamOp, string> = {
  invite: 'Đã gửi lời mời', remove: 'Đã cập nhật thành viên', transfer: 'Đã chuyển quyền trưởng nhóm',
};

export async function teamMemberOp(db: DB, op: TeamOp, teamId: string, profileId: string): Promise<ActionState> {
  const { error } =
    op === 'invite' ? await db.rpc('rpc_invite_team_member', { p_team: teamId, p_profile: profileId })
    : op === 'remove' ? await db.rpc('rpc_remove_team_member', { p_team: teamId, p_profile: profileId })
    : await db.rpc('rpc_transfer_team_leader', { p_team: teamId, p_new_leader: profileId });
  if (error) return { error: mapDbError(error) };
  return { ok: true, message: TEAM_OK[op] };
}

export async function respondTeamInvitation(db: DB, teamId: string, accept: boolean): Promise<ActionState> {
  const { error } = await db.rpc('rpc_respond_team_invitation', { p_team: teamId, p_accept: accept });
  if (error) return { error: mapDbError(error) };
  return { ok: true, message: accept ? 'Đã vào nhóm' : 'Đã từ chối lời mời' };
}

export async function leaveTeam(db: DB, teamId: string): Promise<ActionState> {
  const { error } = await db.rpc('rpc_leave_team', { p_team: teamId });
  if (error) return { error: mapDbError(error) };
  return { ok: true, message: 'Đã rời nhóm' };
}
