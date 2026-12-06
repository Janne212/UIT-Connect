import type { z } from 'zod';
import type { DB } from '@/lib/db';
import { mapDbError } from '@/lib/errors';
import type { portfolioItemSchema, problemSchema, reviewSchema } from '@/lib/validation/schemas';
import type { ActionState } from '@/types/backend';
import type { Json } from '@/types/database';

export type PortfolioItemInput = z.infer<typeof portfolioItemSchema>;
export type ProblemInput = z.infer<typeof problemSchema>;

// jsonb gửi cho RPC: khóa = tên cột; bỏ undefined
const clean = (o: Record<string, unknown>) => JSON.parse(JSON.stringify(o)) as Json;

function itemPayload(i: PortfolioItemInput) {
  return clean({
    post_type: i.post_type, team_id: i.team_id, parent_id: i.parent_id,
    title: i.title, summary: i.summary, description: i.description,
    project_form: i.project_form, cover_image_url: i.cover_image_url ?? '', started_on: i.started_on ?? '', finished_on: i.finished_on ?? '',
    paper_application: i.paper_application ?? '', advisor_id: i.advisor_id ?? '',
    links: i.links, tag_ids: i.tag_ids, member_ids: i.member_ids, highlights: i.highlights,
  });
}

function problemPayload(p: ProblemInput) {
  const extra = Object.fromEntries(Object.entries(p.extra).filter(([, v]) => v !== undefined && v !== ''));
  return clean({
    title: p.title, summary: p.summary, description: p.description,
    collaboration_type: p.collaboration_type, deadline_on: p.deadline_on,
    team_size_min: p.team_size_min, team_size_max: p.team_size_max,
    funding_amount_vnd: p.funding_amount_vnd ?? '', estimated_duration_days: p.estimated_duration_days ?? '',
    extra, tag_ids: p.tag_ids, requirements: p.requirements, deliverables: p.deliverables, benefits: p.benefits,
  });
}

// Chức năng 2 — create_portfolio_item ghi Post + PortfolioItem + nhãn + tác giả + kết quả nổi bật trong một giao dịch,
// chạy bằng quyền người gọi (SECURITY INVOKER) nên trigger + RLS của schema logic kiểm tra như ghi thẳng bảng.
// Lượt duyệt số 01 do trigger tg_post_after_insert tạo.
export async function createPortfolioItem(db: DB, input: PortfolioItemInput): Promise<ActionState> {
  const { data, error } = await db.rpc('create_portfolio_item', { p: itemPayload(input) });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: data, message: 'Đã gửi bài, vui lòng chờ giảng viên duyệt' };
}

// Chức năng 3 — bài toán gắn với công ty của người đăng (trigger tg_problem_before kiểm tra)
export async function createProblem(db: DB, input: ProblemInput): Promise<ActionState> {
  const { data, error } = await db.rpc('create_business_problem', { p: problemPayload(input) });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: data, message: 'Đã gửi bài toán, vui lòng chờ giảng viên duyệt' };
}

// Sửa nội dung bài. Theo logic: trạng thái duyệt giữ nguyên (bài đã đăng vẫn đã đăng);
// bài bị từ chối / hết hạn thì sửa xong bấm "Gửi duyệt lại" (resubmitPost).
export async function updatePost(db: DB, id: string, input: PortfolioItemInput | ProblemInput, kind: 'item' | 'problem'): Promise<ActionState> {
  const p = kind === 'item' ? itemPayload(input as PortfolioItemInput) : problemPayload(input as ProblemInput);
  const { error } = await db.rpc('update_post', { p_post: id, p });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id, message: 'Đã lưu thay đổi' };
}

// Gửi duyệt lại = thêm một dòng "PostReview"; trigger tg_review_before đánh số lần gửi và chặn khi
// bài đang chờ / đã duyệt / bị từ chối mà giảng viên không cho gửi lại.
export async function resubmitPost(db: DB, userId: string, id: string): Promise<ActionState> {
  const { error } = await db.from('PostReview').insert({ post_id: id, submitted_by: userId, submission_no: 1 });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id, message: 'Đã gửi duyệt lại, vui lòng chờ giảng viên duyệt' };
}

export async function setPostHidden(db: DB, id: string, hidden: boolean): Promise<ActionState> {
  const { data, error } = await db.from('Post').update({ hidden_at: hidden ? new Date().toISOString() : null })
    .eq('id', id).is('deleted_at', null).select('id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Chỉ người đăng bài được ẩn/hiện bài' };
  return { ok: true, id, message: hidden ? 'Đã ẩn bài' : 'Đã hiện lại bài' };
}

export async function deletePost(db: DB, id: string): Promise<ActionState> {
  const { data, error } = await db.from('Post').update({ deleted_at: new Date().toISOString() })
    .eq('id', id).is('deleted_at', null).select('id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Chỉ người đăng bài được xóa bài' };
  return { ok: true, message: 'Đã xóa bài' };
}

// Giảng viên/điều phối chốt lượt duyệt đang chờ; trigger đồng bộ Post.review_status và gửi thông báo
export async function reviewPost(db: DB, input: z.infer<typeof reviewSchema>): Promise<ActionState> {
  const approve = input.decision === 'approve';
  const { data, error } = await db.from('PostReview')
    .update(approve
      ? { status: 'approved' }
      : { status: 'rejected', reason_option_id: input.reasonOptionId ?? null, reason_note: input.reasonNote ?? null, allow_resubmit: input.allowResubmit })
    .eq('post_id', input.postId).eq('status', 'pending_review').select('id');
  if (error) return { error: mapDbError(error) };
  if (!data?.length) return { error: 'Bài không còn ở trạng thái chờ duyệt' };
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
