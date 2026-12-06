'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { zodErrorState } from '@/lib/errors';
import { formToObject } from '@/lib/validation/form';
import { companySchema, joinCodeSchema, profileSchema, teamInvitationSchema, teamMemberRefSchema, teamSchema } from '@/lib/validation/schemas';
import {
  createTeam, joinTeamByCode, leaveTeam, respondTeamInvitation, setTeamJoinCode, teamMemberOp, updateProfile, updateTeam, upsertCompany,
} from '@/lib/services/accounts';
import { markNotificationsRead } from '@/lib/services/posts';
import type { ActionState } from '@/types/backend';

// Hồ sơ doanh nghiệp (cần có trước khi đăng bài toán)
export async function saveCompanyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireRole('company');
  const parsed = companySchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await upsertCompany(await createClient(), profile.id, parsed.data);
  if (res?.ok) revalidatePath('/settings/company');
  return res;
}

export async function saveProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireRole();
  const parsed = profileSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await updateProfile(await createClient(), profile.id, parsed.data);
  if (res?.ok) revalidatePath('/settings', 'layout');
  return res;
}

// ---------------------------------------------------------------- Nhóm sinh viên
export async function createTeamAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireRole('student');
  const parsed = teamSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await createTeam(await createClient(), profile.id, parsed.data);
  if (!res?.ok) return res;
  revalidatePath('/groups');
  redirect(`/groups/${res.id}`);
}

export async function updateTeamAction(teamId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('student');
  const parsed = teamSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await updateTeam(await createClient(), teamId, parsed.data);
  if (res?.ok) revalidatePath(`/groups/${teamId}`);
  return res;
}

// Mời / xóa (hoặc thu hồi lời mời) / chuyển trưởng nhóm — chung một form ẩn teamId + profileId
async function memberOp(op: 'invite' | 'remove' | 'transfer', formData: FormData): Promise<ActionState> {
  const profile = await requireRole('student');
  const parsed = teamMemberRefSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await teamMemberOp(await createClient(), profile.id, op, parsed.data.teamId, parsed.data.profileId);
  if (res?.ok) revalidatePath(`/groups/${parsed.data.teamId}`);
  return res;
}
export async function inviteTeamMemberAction(_prev: ActionState, formData: FormData) { return memberOp('invite', formData); }
export async function removeTeamMemberAction(_prev: ActionState, formData: FormData) { return memberOp('remove', formData); }
export async function transferLeaderAction(_prev: ActionState, formData: FormData) { return memberOp('transfer', formData); }

export async function respondInvitationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireRole('student');
  const parsed = teamInvitationSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await respondTeamInvitation(await createClient(), profile.id, parsed.data.teamId, parsed.data.decision === 'accept');
  if (res?.ok) revalidatePath('/groups');
  return res;
}

export async function leaveTeamAction(teamId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  const profile = await requireRole('student');
  const res = await leaveTeam(await createClient(), profile.id, teamId);
  if (!res?.ok) return res;
  revalidatePath('/groups');
  redirect('/groups');
}

// Tham gia nhóm bằng mã (join_team_by_code) / trưởng nhóm bật-tắt mã
export async function joinTeamByCodeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('student');
  const parsed = joinCodeSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await joinTeamByCode(await createClient(), parsed.data.code);
  if (!res?.ok) return res;
  revalidatePath('/groups');
  redirect(`/groups/${res.id}`);
}

export async function setTeamJoinCodeAction(teamId: string, enable: boolean, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  await requireRole('student');
  const res = await setTeamJoinCode(await createClient(), teamId, enable);
  if (res?.ok) revalidatePath(`/groups/${teamId}`);
  return res;
}

// ---------------------------------------------------------------- Thông báo
export async function markNotificationsReadAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole();
  const ids = formData.getAll('id').map(String).filter((v) => z.uuid().safeParse(v).success);
  const res = await markNotificationsRead(await createClient(), ids.length ? ids : 'all');
  if (res?.ok) revalidatePath('/notifications');
  return res;
}
