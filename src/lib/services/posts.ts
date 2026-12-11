import type { z } from 'zod';
import type { DB } from '@/lib/db';
import { POST_BUCKET } from '@/lib/constants';
import { mapDbError } from '@/lib/errors';
import type { portfolioItemSchema, problemSchema, reviewSchema } from '@/lib/validation/schemas';
import type { ActionState } from '@/types/backend';
import type { Json } from '@/types/database';

export type PortfolioItemInput = z.infer<typeof portfolioItemSchema>;
export type ProblemInput = z.infer<typeof problemSchema>;

// jsonb gửi cho RPC: khóa = tên cột; bỏ undefined
const clean = (o: Record<string, unknown>) => JSON.parse(JSON.stringify(o)) as Json;

// Nhãn: tag_names (theo tên, frontend) được ưu tiên; không có thì dùng tag_ids (form backend chọn theo id)
const tags = (i: { tag_ids: number[]; tag_names?: { fields: string[]; techs: string[] } }) =>
  i.tag_names ? { tag_names: i.tag_names } : { tag_ids: i.tag_ids };

function itemPayload(i: PortfolioItemInput) {
  return clean({
    post_type: i.post_type, team_id: i.team_id, parent_id: i.parent_id,
    title: i.title, summary: i.summary, description: i.description,
    project_form: i.project_form, cover_image_url: i.cover_image_url ?? '', started_on: i.started_on ?? '', finished_on: i.finished_on ?? '',
    paper_application: i.paper_application ?? '', advisor_id: i.advisor_id ?? '',
    links: i.links, highlights: i.highlights, resubmit: i.resubmit, ...tags(i),
  });
}

function problemPayload(p: ProblemInput) {
  const extra = Object.fromEntries(Object.entries(p.extra).filter(([, v]) => v !== undefined && v !== ''));
  return clean({
    title: p.title, summary: p.summary, description: p.description,
    collaboration_type: p.collaboration_type, deadline_on: p.deadline_on,
    team_size_min: p.team_size_min, team_size_max: p.team_size_max,
    funding_amount_vnd: p.funding_amount_vnd ?? '', estimated_duration_days: p.estimated_duration_days ?? '',
    extra, requirements: p.requirements, deliverables: p.deliverables, benefits: p.benefits, resubmit: p.resubmit, ...tags(p),
  });
}

// Luồng 9 — create_portfolio_item ghi Post + PortfolioItem + nhãn + kết quả nổi bật trong một giao dịch, chạy bằng
// quyền người gọi (SECURITY INVOKER) nên trigger + RLS kiểm tra như ghi thẳng bảng (L-25: chỉ trưởng nhóm đăng cho nhóm).
// Lượt duyệt số 01 do trigger tg_post_after_insert tạo.
export async function createPortfolioItem(db: DB, input: PortfolioItemInput): Promise<ActionState> {
  const { data, error } = await db.rpc('create_portfolio_item', { p: itemPayload(input) });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: data, message: 'Đã gửi bài, vui lòng chờ giảng viên duyệt' };
}

// Luồng 10 — bài toán gắn với công ty của người đăng (trigger tg_problem_before kiểm tra)
export async function createProblem(db: DB, input: ProblemInput): Promise<ActionState> {
  const { data, error } = await db.rpc('create_business_problem', { p: problemPayload(input) });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: data, message: 'Đã gửi bài toán, vui lòng chờ giảng viên duyệt' };
}

// Sửa nội dung bài (update_post, một giao dịch):
//  * bài đang chờ duyệt  -> giữ nguyên lần gửi (FLOW mục 12);
//  * bài đã duyệt / đang ẩn -> L-02: mở lượt duyệt mới, bài tạm rời danh sách công khai (FLOW mục 15);
//  * bài bị từ chối / hết hạn + resubmit -> gửi duyệt lại luôn ("Lưu và gửi lại").
export async function updatePost(db: DB, id: string, input: PortfolioItemInput | ProblemInput, kind: 'item' | 'problem'): Promise<ActionState> {
  const p = kind === 'item' ? itemPayload(input as PortfolioItemInput) : problemPayload(input as ProblemInput);
  const { error } = await db.rpc('update_post', { p_post: id, p });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id, message: input.resubmit ? 'Đã lưu và gửi duyệt lại' : 'Đã lưu thay đổi' };
}

// Gửi duyệt lại = thêm một dòng "PostReview"; trigger tg_review_before đánh số lần gửi và chặn khi bài đang chờ,
// đã duyệt, bị từ chối mà giảng viên không cho gửi lại, hoặc bài đã xóa. Giảng viên nhận review_resubmitted (T-02).
export async function resubmitPost(db: DB, userId: string, id: string): Promise<ActionState> {
  const { error } = await db.from('PostReview').insert({ post_id: id, submitted_by: userId, submission_no: 1 });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id, message: 'Đã gửi duyệt lại, vui lòng chờ giảng viên duyệt' };
}

export async function setPostHidden(db: DB, id: string, hidden: boolean): Promise<ActionState> {
  const { data, error } = await db.from('Post').update({ hidden_at: hidden ? new Date().toISOString() : null })
    .eq('id', id).is('deleted_at', null).select('id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Chỉ người quản lý bài được ẩn/hiện bài' };
  return { ok: true, id, message: hidden ? 'Đã ẩn bài' : 'Đã hiện lại bài' };
}

// Xóa bài:
//  * B-10: bài đang chờ duyệt (chưa có kết nối) -> xóa hẳn (delete_pending_post), người quản lý còn dòng lịch sử
//    "Đã xóa"; tệp trong Storage xóa theo (Storage không tự xóa theo database);
//  * còn lại (FLOW mục 14, B-11) -> xóa mềm; kết nối của bài vẫn còn và các bên vẫn đọc được bài.
export async function deletePost(db: DB, id: string): Promise<ActionState> {
  const { data: post, error: readErr } = await db.from('Post').select('id, review_status').eq('id', id).is('deleted_at', null).maybeSingle();
  if (readErr) return { error: mapDbError(readErr) };
  if (!post) return { error: 'Không tìm thấy bài đăng' };

  if (post.review_status === 'pending') {
    const { data: hasConn } = await db.from('ConnectionRequest').select('id').or(`problem_id.eq.${id},item_id.eq.${id}`).limit(1);
    if (!hasConn?.length) {
      const { data: paths, error } = await db.rpc('delete_pending_post', { p_post: id });
      if (error) return { error: mapDbError(error) };
      if (paths?.length) await db.storage.from(POST_BUCKET).remove(paths); // lỗi xóa tệp không làm hỏng việc xóa bài
      return { ok: true, id, message: 'Đã xóa bài' };
    }
  }
  const { data, error } = await db.from('Post').update({ deleted_at: new Date().toISOString() })
    .eq('id', id).is('deleted_at', null).select('id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Chỉ người quản lý bài được xóa bài' };
  return { ok: true, id, message: 'Đã xóa bài' };
}

// Luồng 16 + T-01: giảng viên duyệt / từ chối bài đang chờ, gỡ duyệt bài đã duyệt, duyệt lại bài bị từ chối / hết hạn.
// RPC review_post giữ nguyên lịch sử các lượt; trigger đồng bộ Post.review_status và báo cho người quản lý bài.
export async function reviewPost(db: DB, input: z.infer<typeof reviewSchema>): Promise<ActionState> {
  const approve = input.decision === 'approve';
  const { error } = await db.rpc('review_post', {
    p_post: input.postId,
    p_decision: input.decision,
    p_reason_option_id: approve ? undefined : input.reasonOptionId,
    p_reason_note: approve ? undefined : input.reasonNote,
    p_allow_resubmit: input.allowResubmit,
  });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: input.postId, message: approve ? 'Đã duyệt bài' : 'Đã từ chối bài' };
}

export async function markNotificationsRead(db: DB, ids: string[] | 'all'): Promise<ActionState> {
  let query = db.from('Notification').update({ read_at: new Date().toISOString() }).is('read_at', null);
  if (ids !== 'all') query = query.in('id', ids);
  const { error } = await query;
  if (error) return { error: mapDbError(error) };
  return { ok: true };
}

// Tăng lượt xem khi người khác mở trang chi tiết (hàm logic chỉ tăng với bài đã duyệt, đang hiện)
export async function recordPostView(db: DB, id: string) {
  await db.rpc('increment_post_view', { p_post: id });
}
