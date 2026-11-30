import type { z } from 'zod';
import type { DB } from '@/lib/db';
import { CONNECTION_BUCKET, POST_BUCKET } from '@/lib/constants';
import { mapDbError } from '@/lib/errors';
import { sqlNull } from '@/lib/utils';
import type {
  attachmentRecordSchema, createConnectionSchema, endConnectionSchema, extendConnectionSchema, milestoneSchema, respondConnectionSchema,
} from '@/lib/validation/schemas';
import type { ActionState } from '@/types';

// Chức năng 4 — gửi yêu cầu kết nối (theo nhóm hoặc cá nhân; chiều do RPC xác định theo vai trò).
// Đề xuất dạng LIÊN KẾT ghi ngay; dạng TỆP do trình duyệt tải thẳng lên Storage {id}/… rồi gọi recordAttachment.
export async function createConnectionRequest(db: DB, userId: string, input: z.infer<typeof createConnectionSchema>): Promise<ActionState> {
  const { data: id, error } = await db.rpc('rpc_create_connection_request', {
    p: JSON.parse(JSON.stringify({
      problem_id: input.problemId, applicant_type: input.applicantType, team_id: input.teamId, applicant_id: input.applicantId,
      item_id: input.itemId, message: input.message, context_goal: input.contextGoal,
      technical_proposal: input.technicalProposal, resources_support: input.resourcesSupport, ttl_days: input.ttlDays,
    })),
  });
  if (error) return { error: mapDbError(error) };
  if (input.attachmentUrl) {
    const att = await db.from('Attachment').insert({
      connection_id: id, attachment_kind: 'proposal', label: 'Đề xuất', external_url: input.attachmentUrl, uploaded_by: userId,
    });
    if (att.error) return { ok: true, id, error: `Đã gửi yêu cầu nhưng chưa lưu được liên kết đề xuất: ${mapDbError(att.error)}` };
  }
  return { ok: true, id, message: 'Đã gửi yêu cầu kết nối' };
}

// Ghi dòng "Attachment" cho tệp đã tải lên bucket; trigger kiểm MIME + dung lượng theo SystemSetting
export async function recordAttachment(db: DB, userId: string, input: z.infer<typeof attachmentRecordSchema>): Promise<ActionState> {
  if (!input.storagePath.startsWith(`${input.targetId}/`)) return { error: 'Đường dẫn tệp không khớp' };
  const isPost = input.target === 'post';
  const { data, error } = await db
    .from('Attachment')
    .insert({
      post_id: isPost ? input.targetId : null,
      connection_id: isPost ? null : input.targetId,
      attachment_kind: isPost ? 'post_file' : input.kind,
      label: input.label ?? null,
      file_name: input.fileName,
      storage_path: input.storagePath,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      is_public: isPost ? input.isPublic : false,
      uploaded_by: userId,
    })
    .select('id')
    .single();
  if (error) {
    await db.storage.from(isPost ? POST_BUCKET : CONNECTION_BUCKET).remove([input.storagePath]); // không để tệp mồ côi
    return { error: mapDbError(error) };
  }
  return { ok: true, id: data.id, message: 'Đã đính kèm tệp' };
}

export async function respondConnection(db: DB, input: z.infer<typeof respondConnectionSchema>): Promise<ActionState> {
  const accept = input.decision === 'accept';
  const { error } = await db.rpc('rpc_respond_connection', {
    p_id: input.id, p_accept: accept,
    p_reason_option_id: sqlNull(accept ? undefined : input.reasonOptionId),
    p_reason_note: sqlNull(accept ? undefined : input.reasonNote),
  });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: input.id, message: accept ? 'Đã đồng ý kết nối' : 'Đã từ chối yêu cầu' };
}

export async function withdrawConnection(db: DB, id: string): Promise<ActionState> {
  const { error } = await db.rpc('rpc_withdraw_connection', { p_id: id });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id, message: 'Đã rút yêu cầu' };
}

// Doanh nghiệp xác nhận mốc tiến độ (50/75/100%)
export async function completeMilestone(db: DB, input: z.infer<typeof milestoneSchema>): Promise<ActionState> {
  const { error } = await db.rpc('rpc_complete_milestone', {
    p_milestone: input.milestoneId, p_disbursement_vnd: sqlNull(input.disbursementVnd),
  });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: input.connectionId, message: 'Đã xác nhận mốc tiến độ' };
}

export async function endConnection(db: DB, userId: string, input: z.infer<typeof endConnectionSchema>): Promise<ActionState> {
  const done = input.outcome === 'completed';
  const { error } = await db.rpc('rpc_end_connection', {
    p_id: input.id, p_outcome: input.outcome,
    p_reason_option_id: sqlNull(done ? undefined : input.reasonOptionId),
    p_reason_note: sqlNull(done ? undefined : input.reasonNote),
    p_deliverable_name: sqlNull(done ? input.deliverableName : undefined),
    p_outcome_summary: sqlNull(done ? input.outcomeSummary : undefined),
  });
  if (error) return { error: mapDbError(error) };
  if (done && input.deliverableUrl) {
    const att = await db.from('Attachment').insert({
      connection_id: input.id, attachment_kind: 'deliverable', label: input.deliverableName ?? 'Sản phẩm bàn giao',
      external_url: input.deliverableUrl, uploaded_by: userId,
    });
    if (att.error) return { ok: true, id: input.id, error: `Đã hoàn thành nhưng chưa lưu được liên kết bàn giao: ${mapDbError(att.error)}` };
  }
  return { ok: true, id: input.id, message: done ? 'Đã hoàn thành kết nối' : 'Đã dừng kết nối' };
}

export async function extendConnection(db: DB, input: z.infer<typeof extendConnectionSchema>): Promise<ActionState> {
  const newEnd = new Date(`${input.newEnd}T23:59:59+07:00`).toISOString(); // cuối ngày giờ Việt Nam
  const { error } = await db.rpc('rpc_extend_connection', { p_id: input.id, p_new_end: newEnd });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: input.id, message: 'Đã gia hạn thời gian thực hiện' };
}
