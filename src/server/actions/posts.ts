'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/session';
import { zodErrorState } from '@/lib/errors';
import { formToObject } from '@/lib/validation/form';
import { portfolioItemSchema, postRefSchema, problemSchema } from '@/lib/validation/schemas';
import { createPortfolioItem, createProblem, deletePost, resubmitPost, setPostHidden, updatePost } from '@/lib/services/posts';
import type { ActionState } from '@/types/backend';

const ARRAYS = ['tag_ids', 'member_ids'];

// ---------------------------------------------------------------- Chức năng 2: Tạo/Thêm project/product/paper
// Publish với form hợp lệ -> bài ở "Chờ duyệt" -> chuyển tới Bảng theo dõi trạng thái publish
export async function createPortfolioItemAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('student');
  const parsed = portfolioItemSchema.safeParse(formToObject(formData, ARRAYS));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await createPortfolioItem(await createClient(), parsed.data);
  if (!res?.ok) return res;
  revalidatePath('/manage/student-posts');
  redirect(`/manage/student-posts?created=${res.id}`);
}

// ---------------------------------------------------------------- Chức năng 3: Tạo/Thêm bài toán
export async function createProblemAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('company');
  const parsed = problemSchema.safeParse(formToObject(formData, ARRAYS));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await createProblem(await createClient(), parsed.data);
  if (!res?.ok) return res;
  revalidatePath('/manage/company-posts');
  redirect(`/manage/company-posts?created=${res.id}`);
}

// Chỉnh sửa nội dung bài đăng (trạng thái duyệt giữ nguyên theo schema logic)
export async function updatePostAction(id: string, kind: 'item' | 'problem', _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('student', 'company');
  const parsed = (kind === 'item' ? portfolioItemSchema : problemSchema).safeParse(formToObject(formData, ARRAYS));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await updatePost(await createClient(), id, parsed.data, kind);
  if (!res?.ok) return res;
  revalidatePath('/manage', 'layout');
  redirect(kind === 'item' ? `/products/${id}` : `/problems/${id}`);
}

// Gửi duyệt lại bài hết hạn duyệt / bị từ chối (khi giảng viên cho phép)
export async function resubmitPostAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireRole('student', 'company');
  const parsed = postRefSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: 'Yêu cầu không hợp lệ' };
  const res = await resubmitPost(await createClient(), profile.id, parsed.data.id);
  if (res?.ok) revalidatePath('/manage', 'layout');
  return res;
}

export async function setPostHiddenAction(id: string, hidden: boolean, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  await requireRole('student', 'company');
  const res = await setPostHidden(await createClient(), id, hidden);
  if (res?.ok) revalidatePath('/manage', 'layout');
  return res;
}

export async function deletePostAction(id: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  const profile = await requireRole('student', 'company');
  const res = await deletePost(await createClient(), id);
  if (!res?.ok) return res;
  const manage = profile.role === 'company' ? '/manage/company-posts' : '/manage/student-posts';
  revalidatePath(manage);
  redirect(manage);
}
