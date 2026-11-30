'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { zodErrorState } from '@/lib/errors';
import { formToObject } from '@/lib/validation/form';
import { reviewSchema } from '@/lib/validation/schemas';
import { reviewPost } from '@/lib/services/posts';
import type { ActionState } from '@/types';

// Giảng viên/điều phối duyệt hoặc từ chối (lý do + ghi chú + cho phép gửi lại) bài đang chờ
export async function reviewPostAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('lecturer', 'admin');
  const parsed = reviewSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await reviewPost(await createClient(), parsed.data);
  if (res?.ok) { revalidatePath('/moderation'); revalidatePath('/dashboard'); }
  return res;
}
