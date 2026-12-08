'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getConnectionTtlOptions } from '@/lib/queries/catalog';
import { requireRole } from '@/lib/auth/session';
import { zodErrorState } from '@/lib/errors';
import { formToObject } from '@/lib/validation/form';
import {
  attachmentRecordSchema, connectionRefSchema, createConnectionSchema, disbursementSchema, endConnectionSchema,
  proposalDecisionSchema, respondConnectionSchema, updateConnectionRequestSchema,
} from '@/lib/validation/schemas';
import {
  createConnectionRequest, decideProposal, endConnection, recordAttachment, recordDisbursement, reportProgress,
  respondConnection, updateConnectionRequest, withdrawConnection,
} from '@/lib/services/connections';
import type { ActionState } from '@/types/backend';

const refresh = (id?: string) => {
  // Frontend: một trang /connections, chi tiết mở bằng popup
  void id;
  revalidatePath('/connections');
};

// ---------------------------------------------------------------- Chức năng 4: Gửi yêu cầu kết nối
// Gọi từ cửa sổ xác nhận. Trả về id để trình duyệt tải tệp đề xuất (nếu có) lên Storage {id}/…,
// gọi recordAttachmentAction, rồi chuyển tới trang theo dõi kết nối.
export async function createConnectionRequestAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireRole('student', 'company');
  const parsed = createConnectionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const db = await createClient();
  const ttl = await getConnectionTtlOptions(db);
  const res = await createConnectionRequest(db, { id: profile.id, role: profile.role }, parsed.data, ttl.options);
  if (res?.ok) refresh();
  return res;
}

// Ghi tệp đã tải lên bucket (tệp của bài đăng hoặc của kết nối)
export async function recordAttachmentAction(input: z.input<typeof attachmentRecordSchema>): Promise<ActionState> {
  const profile = await requireRole('student', 'company');
  const parsed = attachmentRecordSchema.safeParse(input);
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await recordAttachment(await createClient(), profile.id, parsed.data);
  if (res?.ok) revalidatePath(parsed.data.target === 'post' ? '/manage' : '/connections', 'layout');
  return res;
}

// Bên nhận: đồng ý / từ chối (lý do + ghi chú)
export async function respondConnectionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('student', 'company');
  const parsed = respondConnectionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await respondConnection(await createClient(), parsed.data);
  if (res?.ok) refresh(parsed.data.id);
  return res;
}

// Bên gửi rút yêu cầu khi còn chờ phản hồi
export async function withdrawConnectionAction(id: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  await requireRole('student', 'company');
  const res = await withdrawConnection(await createClient(), id);
  if (res?.ok) refresh(id);
  return res;
}

// L-06: bên gửi sửa nội dung yêu cầu đang chờ
export async function updateConnectionRequestAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('student', 'company');
  const parsed = updateConnectionRequestSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await updateConnectionRequest(await createClient(), parsed.data);
  if (res?.ok) refresh(parsed.data.id);
  return res;
}

// L-04 giai đoạn 1: doanh nghiệp phê duyệt / từ chối proposal
export async function decideProposalAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('company');
  const parsed = proposalDecisionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await decideProposal(await createClient(), parsed.data);
  if (res?.ok) refresh(parsed.data.id);
  return res;
}

// L-04 giai đoạn 2: trưởng nhóm / sinh viên cá nhân báo cáo mốc kế tiếp (25/50/75/100%)
export async function reportProgressAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('student');
  const parsed = connectionRefSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await reportProgress(await createClient(), parsed.data.id);
  if (res?.ok) refresh(parsed.data.id);
  return res;
}

// Doanh nghiệp ghi giải ngân theo mốc
export async function recordDisbursementAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole('company');
  const parsed = disbursementSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await recordDisbursement(await createClient(), parsed.data);
  if (res?.ok) refresh(parsed.data.connectionId);
  return res;
}

// Hoàn thành (doanh nghiệp: tên sản phẩm bàn giao, kết quả) hoặc hủy (doanh nghiệp / phía sinh viên: lý do + ghi chú)
export async function endConnectionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireRole('student', 'company');
  const parsed = endConnectionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodErrorState(parsed.error);
  const res = await endConnection(await createClient(), profile.id, parsed.data);
  if (res?.ok) refresh(parsed.data.id);
  return res;
}
