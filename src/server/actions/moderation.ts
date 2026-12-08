'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { zodErrorState } from '@/lib/errors';
import { formToObject } from '@/lib/validation/form';
import { reviewSchema, spamResolveSchema } from '@/lib/validation/schemas';
import { resolveSpamReport, scanSpam } from '@/lib/services/connections';
import { reviewPost } from '@/lib/services/posts';
import type { ActionState } from '@/types/backend';

// Giảng viên/điều phối duyệt hoặc từ chối (lý do + ghi chú + cho phép gửi lại) bài đang chờ
export async function reviewPostAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('lecturer', 'admin');
  const parsed = reviewSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await reviewPost(await createClient(), parsed.data);
  if (res?.ok) { revalidatePath('/review'); }
  return res;
}

// B-08: quét ngay các yêu cầu kết nối có dấu hiệu spam
export async function scanSpamAction(_prev: ActionState, _fd: FormData): Promise<ActionState> {
  await requireRole('lecturer', 'admin');
  const res = await scanSpam(await createClient());
  if (res?.ok) revalidatePath('/review');
  return res;
}

// B-08: xác nhận spam / không phải spam
export async function resolveSpamAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('lecturer', 'admin');
  const parsed = spamResolveSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await resolveSpamReport(await createClient(), parsed.data.id, parsed.data.status, parsed.data.note);
  if (res?.ok) revalidatePath('/review');
  return res;
}
