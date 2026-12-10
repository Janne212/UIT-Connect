import type { z } from 'zod';
import type { DB } from '@/lib/db';
import { CONNECTION_BUCKET, POST_BUCKET } from '@/lib/constants';
import { mapDbError } from '@/lib/errors';
import type { Database } from '@/types/database';
import type {
  attachmentRecordSchema, connectionMailSchema, createConnectionSchema, disbursementSchema, endConnectionSchema,
  proposalDecisionSchema, respondConnectionSchema, updateConnectionRequestSchema,
} from '@/lib/validation/schemas';
import type { ActionState, Role } from '@/types/backend';

// Luồng 4 — gửi yêu cầu kết nối: ghi thẳng "ConnectionRequest". Trigger tg_cr_before_insert kiểm tra:
//  * theo bài toán: bài đã duyệt, đang hiện, còn hạn, chưa có nhóm thực hiện; sinh viên gửi cá nhân hoặc TRƯỞNG NHÓM
//    đại diện nhóm (L-03); doanh nghiệp chỉ mời trên bài toán của mình;
//  * theo sản phẩm (L-15): chỉ doanh nghiệp, sản phẩm đã duyệt; bên nhận là nhóm sở hữu sản phẩm, hoặc chính sinh viên
//    đăng sản phẩm cá nhân (U-03: trigger đổi applicant_type thành individual);
//  * C-05 (UC2): doanh nghiệp mời chủ sản phẩm vào bài toán của mình (problemId + itemId): bên nhận lấy theo sản phẩm
//    như trên, kiểm tra cả bài toán lẫn sản phẩm;
//  * thời hạn phản hồi thuộc các lựa chọn của SystemSetting. Không còn giới hạn số đề xuất đang chờ (B-08).
// company_id do trigger điền (bài toán -> công ty đăng bài; sản phẩm -> công ty của người gửi).
// Đề xuất dạng LIÊN KẾT ghi ngay; dạng TỆP do trình duyệt tải thẳng lên Storage {id}/… rồi gọi recordAttachment.
export async function createConnectionRequest(
  db: DB, user: { id: string; role: Role }, input: z.infer<typeof createConnectionSchema>, ttlOptions: number[],
): Promise<ActionState> {
  if (!ttlOptions.includes(input.ttlDays)) return { error: 'Thời hạn phản hồi không hợp lệ' };
  const byProduct = !input.problemId;
  if (byProduct && user.role !== 'company') return { error: 'Chỉ doanh nghiệp được kết nối thẳng tới sản phẩm' };
  // id sinh sẵn: chính sách đọc kết nối gọi hàm tra bảng nên không dùng RETURNING ngay trong lệnh INSERT
  const id = crypto.randomUUID();
  const team = byProduct || input.applicantType === 'team';
  // company_id NOT NULL nhưng do trigger điền -> kiểu Insert sinh tự động bắt buộc, ép kiểu ở đây
  const row = {
    id,
    problem_id: input.problemId ?? null,
    applicant_type: team ? 'team' : 'individual',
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
  } as Database['public']['Tables']['ConnectionRequest']['Insert'];
  const { error } = await db.from('ConnectionRequest').insert(row);
  if (error) return { error: mapDbError(error) };
  if (input.attachmentUrl) {
    const att = await db.from('Attachment').insert({
      connection_id: id, attachment_kind: 'proposal', label: 'Đề xuất', external_url: input.attachmentUrl, uploaded_by: user.id,
    });
    if (att.error) return { ok: true, id, error: `Đã gửi yêu cầu nhưng chưa lưu được liên kết đề xuất: ${mapDbError(att.error)}` };
  }
  return { ok: true, id, message: 'Đã gửi yêu cầu kết nối' };
}

// L-06 — sửa nội dung yêu cầu đang chờ rồi gửi lại: RPC tăng revision_no, gia hạn phản hồi, báo bên nhận
export async function updateConnectionRequest(db: DB, input: z.infer<typeof updateConnectionRequestSchema>): Promise<ActionState> {
  const p = JSON.parse(JSON.stringify({
    message: input.message ?? '', context_goal: input.contextGoal ?? '',
    technical_proposal: input.technicalProposal ?? '', resources_support: input.resourcesSupport ?? '',
  }));
  const { error } = await db.rpc('update_connection_request', { p_id: input.id, p });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: input.id, message: 'Đã lưu và gửi lại yêu cầu kết nối' };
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

// Đổi trạng thái / giai đoạn kết nối = UPDATE "ConnectionRequest"; trigger tg_cr_before_update kiểm tra ai được chuyển
// (B-05: kết nối nhóm do trưởng nhóm hiện tại thao tác), đặt mốc thời gian; tg_cr_after_update tạo người tham gia, mốc
// tiến độ, đồng bộ solve_status, gửi thông báo.
type CrUpdate = Database['public']['Tables']['ConnectionRequest']['Update'];
async function setStatus(db: DB, id: string, patch: CrUpdate, fallback: string): Promise<NonNullable<ActionState>> {
  const { data, error } = await db.from('ConnectionRequest').update(patch).eq('id', id).select('id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: fallback };
  return { ok: true, id };
}
const withMessage = (res: NonNullable<ActionState>, message: string): ActionState => (res.ok ? { ...res, message } : res);

// Bên nhận: chấp nhận (-> giai đoạn Chờ phê duyệt proposal) / từ chối (lý do + ghi chú).
// UC3: đồng ý lời mời của doanh nghiệp kèm thông tin nhóm (team_info chỉ ghi được trong chính lệnh chấp nhận này).
export async function respondConnection(db: DB, input: z.infer<typeof respondConnectionSchema>): Promise<ActionState> {
  const accept = input.decision === 'accept';
  const res = await setStatus(db, input.id, accept
    ? { status: 'in_progress', ...(input.teamInfo ? { team_info: input.teamInfo } : {}) }
    : { status: 'rejected', reason_option_id: input.reasonOptionId ?? null, reason_note: input.reasonNote ?? null },
  'Bạn không có quyền phản hồi yêu cầu này');
  return withMessage(res, accept ? 'Đã đồng ý kết nối' : 'Đã từ chối yêu cầu');
}

// C-06: lưu email gửi kèm thao tác kết nối (chờ gửi). Trigger tg_cm_before_insert kiểm tra người gửi (người gửi yêu
// cầu / người vừa phản hồi), người nhận (thuộc kết nối, có người của bên còn lại); mỗi loại email một lần (uq_cm_kind).
// Gửi thật do src/lib/mail/connection-mail.ts (server) làm sau đó.
export async function saveConnectionMail(
  db: DB, userId: string, connectionId: string, kind: 'request' | 'accept' | 'reject', mail: z.infer<typeof connectionMailSchema>,
): Promise<ActionState> {
  const { error } = await db.from('ConnectionMail').insert({
    connection_id: connectionId, kind, sender_id: userId, body: mail.mailBody, recipient_ids: mail.recipientIds,
  });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: connectionId };
}

// UC1: tải proposal lỗi -> người gửi gỡ hẳn yêu cầu vừa tạo (RPC kiểm tra: của mình, còn chờ, tạo chưa quá 15 phút)
export async function discardConnectionRequest(db: DB, id: string): Promise<ActionState> {
  const { error } = await db.rpc('discard_connection_request', { p_id: id });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id };
}

// Luồng 5: rút yêu cầu đang chờ (người gửi hoặc trưởng nhóm hiện tại). Giữ lịch sử với trạng thái "Đã rút" (L-07).
export async function withdrawConnection(db: DB, id: string): Promise<ActionState> {
  const res = await setStatus(db, id, { status: 'withdrawn' }, 'Chỉ bên gửi mới được rút yêu cầu');
  return withMessage(res, 'Đã rút yêu cầu');
}

// L-04 giai đoạn 1: doanh nghiệp phê duyệt proposal (-> Thực hiện, tạo mốc 25/50/75/100) hoặc từ chối (kết nối bị từ chối)
export async function decideProposal(db: DB, input: z.infer<typeof proposalDecisionSchema>): Promise<ActionState> {
  if (input.decision === 'approve') {
    const res = await setStatus(db, input.id, { phase: 'execution' }, 'Chỉ doanh nghiệp được phê duyệt proposal');
    return withMessage(res, 'Đã phê duyệt proposal. Bắt đầu giai đoạn Thực hiện');
  }
  const res = await setStatus(db, input.id,
    { status: 'rejected', reason_option_id: input.reasonOptionId ?? null, reason_note: input.reasonNote ?? null },
    'Chỉ doanh nghiệp được từ chối proposal');
  return withMessage(res, 'Đã từ chối proposal');
}

// L-04 giai đoạn 2: trưởng nhóm / sinh viên cá nhân báo cáo mốc kế tiếp; đủ mốc thì hoàn tất giai đoạn thực hiện
// (-> Kết thúc, doanh nghiệp nhận thông báo để xác nhận hoàn thành)
export async function reportProgress(db: DB, connectionId: string): Promise<ActionState & { progress?: number; closed?: boolean }> {
  const { data: ms, error } = await db.from('ConnectionMilestone')
    .select('id, seq, target_percent, status').eq('connection_id', connectionId).order('seq');
  if (error) return { error: mapDbError(error) };
  if (!ms?.length) return { error: 'Kết nối chưa ở giai đoạn thực hiện' };
  const next = ms.find((m) => m.status !== 'completed');
  if (next) {
    const { data, error: upErr } = await db.from('ConnectionMilestone').update({ status: 'completed' })
      .eq('id', next.id).select('id');
    if (upErr) return { error: mapDbError(upErr) };
    if (!data?.length) return { error: 'Chỉ trưởng nhóm (hoặc sinh viên của kết nối cá nhân) được báo cáo tiến độ' };
    return { ok: true, id: connectionId, progress: next.target_percent, message: `Đã báo cáo đạt ${next.target_percent}% tiến độ` };
  }
  const res = await setStatus(db, connectionId, { phase: 'closing' },
    'Chỉ trưởng nhóm (hoặc sinh viên của kết nối cá nhân) được hoàn tất giai đoạn thực hiện');
  return res.ok ? { ...res, progress: 100, closed: true, message: 'Đã hoàn tất giai đoạn thực hiện' } : res;
}

// Doanh nghiệp ghi giải ngân theo mốc (tổng <= kinh phí bài toán, trigger kiểm tra)
export async function recordDisbursement(db: DB, input: z.infer<typeof disbursementSchema>): Promise<ActionState> {
  const { data, error } = await db.from('ConnectionMilestone')
    .update({ disbursement_amount_vnd: input.disbursementVnd ?? null })
    .eq('id', input.milestoneId).eq('connection_id', input.connectionId).select('id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Chỉ doanh nghiệp được ghi giải ngân' };
  return { ok: true, id: input.connectionId, message: 'Đã ghi giải ngân' };
}

// Luồng 7: doanh nghiệp hoàn thành (complete_connection: trạng thái + đánh giá trong cùng giao dịch, L-05)
// Luồng 8: hủy khi đang triển khai (doanh nghiệp hoặc trưởng nhóm / sinh viên cá nhân; lý do + biên bản, L-16)
export async function endConnection(db: DB, userId: string, input: z.infer<typeof endConnectionSchema>): Promise<ActionState> {
  if (input.outcome === 'cancelled') {
    const res = await setStatus(db, input.id,
      { status: 'cancelled', reason_option_id: input.reasonOptionId ?? null, reason_note: input.reasonNote ?? null },
      'Bạn không có quyền hủy kết nối này');
    return withMessage(res, 'Đã hủy kết nối');
  }
  const { error } = await db.rpc('complete_connection', {
    p_id: input.id,
    p_rating: input.rating!,
    p_comment: input.comment,
    p_deliverable_name: input.deliverableName,
    p_outcome_summary: input.outcomeSummary,
  });
  if (error) return { error: mapDbError(error) };
  if (input.deliverableUrl) {
    const att = await db.from('Attachment').insert({
      connection_id: input.id, attachment_kind: 'deliverable', label: input.deliverableName ?? 'Sản phẩm bàn giao',
      external_url: input.deliverableUrl, uploaded_by: userId,
    });
    if (att.error) return { ok: true, id: input.id, error: `Đã hoàn thành nhưng chưa lưu được liên kết bàn giao: ${mapDbError(att.error)}` };
  }
  return { ok: true, id: input.id, message: 'Đã hoàn thành kết nối' };
}

// Phía sinh viên đánh giá doanh nghiệp sau khi kết nối hoàn thành (không bắt buộc)
export async function reviewPartner(db: DB, userId: string, connectionId: string, rating: number, comment?: string): Promise<ActionState> {
  const { error } = await db.from('ConnectionReview').insert({
    connection_id: connectionId, reviewer_side: 'team', reviewer_id: userId, rating, comment: comment ?? null,
  });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: connectionId, message: 'Đã gửi đánh giá' };
}

// B-08: giảng viên / admin quét ngay và xử lý báo cáo spam
export async function scanSpam(db: DB): Promise<ActionState> {
  const { data, error } = await db.rpc('scan_connection_spam');
  if (error) return { error: mapDbError(error) };
  return { ok: true, message: data ? `Phát hiện ${data} báo cáo mới` : 'Không phát hiện yêu cầu nào có dấu hiệu spam' };
}

export async function resolveSpamReport(db: DB, id: string, status: 'dismissed' | 'confirmed', note?: string): Promise<ActionState> {
  const { error } = await db.rpc('resolve_spam_report', { p_id: id, p_status: status, p_note: note });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id, message: status === 'confirmed' ? 'Đã xác nhận spam và cảnh báo người gửi' : 'Đã đánh dấu không phải spam' };
}
