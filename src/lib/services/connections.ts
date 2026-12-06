import type { z } from 'zod';
import type { DB } from '@/lib/db';
import { CONNECTION_BUCKET, POST_BUCKET } from '@/lib/constants';
import { mapDbError } from '@/lib/errors';
import type { Database } from '@/types/database';
import type {
  attachmentRecordSchema, createConnectionSchema, endConnectionSchema, milestoneSchema, respondConnectionSchema,
} from '@/lib/validation/schemas';
import type { ActionState, Role } from '@/types/backend';

// Chức năng 4 — gửi yêu cầu kết nối: ghi thẳng "ConnectionRequest". Trigger tg_cr_before_insert của logic kiểm tra
// bài toán còn mở + còn hạn, người gửi (thành viên nhóm / chính sinh viên / doanh nghiệp đăng bài), tối đa
// max_pending_applications đề xuất đang chờ, sản phẩm giới thiệu thuộc nhóm. Chiều theo vai trò người gửi.
// Đề xuất dạng LIÊN KẾT ghi ngay; dạng TỆP do trình duyệt tải thẳng lên Storage {id}/… rồi gọi recordAttachment.
export async function createConnectionRequest(
  db: DB, user: { id: string; role: Role }, input: z.infer<typeof createConnectionSchema>, ttlOptions: number[],
): Promise<ActionState> {
  if (!ttlOptions.includes(input.ttlDays)) return { error: 'Thời hạn phản hồi không hợp lệ' };
  // id sinh sẵn: chính sách đọc kết nối gọi hàm tra bảng nên không dùng RETURNING ngay trong lệnh INSERT
  const id = crypto.randomUUID();
  const team = input.applicantType === 'team';
  const { error } = await db.from('ConnectionRequest').insert({
    id,
    problem_id: input.problemId,
    applicant_type: input.applicantType,
    team_id: team ? input.teamId ?? null : null,
    applicant_id: team ? null : (user.role === 'student' ? user.id : input.applicantId ?? null),
    item_id: input.itemId ?? null,
    direction: user.role === 'company' ? 'company_to_team' : 'team_to_company',
    requested_by: user.id,
    message: input.message ?? null,
    context_goal: input.contextGoal ?? null,
    technical_proposal: input.technicalProposal ?? null,
    resources_support: input.resourcesSupport ?? null,
    expires_at: new Date(Date.now() + input.ttlDays * 86_400_000).toISOString(),
  });
  if (error) return { error: mapDbError(error) };
  if (input.attachmentUrl) {
    const att = await db.from('Attachment').insert({
      connection_id: id, attachment_kind: 'proposal', label: 'Đề xuất', external_url: input.attachmentUrl, uploaded_by: user.id,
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

// Đổi trạng thái kết nối = UPDATE "ConnectionRequest".status; trigger tg_cr_before_update kiểm tra ai được chuyển,
// đặt mốc thời gian; tg_cr_after_update tạo người tham gia, mốc tiến độ, đồng bộ solve_status, gửi thông báo.
async function setStatus(db: DB, id: string, patch: Database['public']['Tables']['ConnectionRequest']['Update'], fallback: string): Promise<NonNullable<ActionState>> {
  const { data, error } = await db.from('ConnectionRequest').update(patch).eq('id', id).select('id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: fallback };
  return { ok: true, id };
}

export async function respondConnection(db: DB, input: z.infer<typeof respondConnectionSchema>): Promise<ActionState> {
  const accept = input.decision === 'accept';
  const res = await setStatus(db, input.id, accept
    ? { status: 'in_progress' }
    : { status: 'rejected', reason_option_id: input.reasonOptionId ?? null, reason_note: input.reasonNote ?? null },
  'Bạn không có quyền phản hồi yêu cầu này');
  return res.ok ? { ...res, message: accept ? 'Đã đồng ý kết nối' : 'Đã từ chối yêu cầu' } : res;
}

export async function withdrawConnection(db: DB, id: string): Promise<ActionState> {
  const res = await setStatus(db, id, { status: 'withdrawn' }, 'Chỉ người gửi mới được rút yêu cầu');
  return res.ok ? { ...res, message: 'Đã rút yêu cầu' } : res;
}

// Doanh nghiệp xác nhận mốc tiến độ (50/75/100%) theo thứ tự; tổng giải ngân <= kinh phí (trigger)
export async function completeMilestone(db: DB, input: z.infer<typeof milestoneSchema>): Promise<ActionState> {
  const { data, error } = await db.from('ConnectionMilestone')
    .update({ status: 'completed', disbursement_amount_vnd: input.disbursementVnd ?? null })
    .eq('id', input.milestoneId).eq('connection_id', input.connectionId).select('id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Chỉ doanh nghiệp được xác nhận hoàn tất mốc tiến độ' };
  return { ok: true, id: input.connectionId, message: 'Đã xác nhận mốc tiến độ' };
}

// Hoàn thành (doanh nghiệp, đủ mốc, có tên bàn giao) hoặc hủy (doanh nghiệp hoặc phía sinh viên, có lý do)
export async function endConnection(db: DB, userId: string, input: z.infer<typeof endConnectionSchema>): Promise<ActionState> {
  const done = input.outcome === 'completed';
  const res = await setStatus(db, input.id, done
    ? { status: 'completed', deliverable_name: input.deliverableName ?? null, outcome_summary: input.outcomeSummary ?? null }
    : { status: 'cancelled', reason_option_id: input.reasonOptionId ?? null, reason_note: input.reasonNote ?? null },
  'Bạn không có quyền kết thúc kết nối này');
  if (!res.ok) return res;
  if (done && input.deliverableUrl) {
    const att = await db.from('Attachment').insert({
      connection_id: input.id, attachment_kind: 'deliverable', label: input.deliverableName ?? 'Sản phẩm bàn giao',
      external_url: input.deliverableUrl, uploaded_by: userId,
    });
    if (att.error) return { ok: true, id: input.id, error: `Đã hoàn thành nhưng chưa lưu được liên kết bàn giao: ${mapDbError(att.error)}` };
  }
  return { ok: true, id: input.id, message: done ? 'Đã hoàn thành kết nối' : 'Đã hủy kết nối' };
}
