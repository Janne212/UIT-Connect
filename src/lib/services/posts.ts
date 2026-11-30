import type { z } from 'zod';
import type { DB } from '@/lib/db';
import { mapDbError } from '@/lib/errors';
import type { portfolioItemSchema, problemSchema, reviewSchema } from '@/lib/validation/schemas';
import type { ActionState } from '@/types';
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

// Chức năng 2 — một RPC ghi Post + PortfolioItem + nhãn + tác giả + kết quả nổi bật + lần gửi duyệt 01
export async function createPortfolioItem(db: DB, input: PortfolioItemInput): Promise<ActionState> {
  const { data, error } = await db.rpc('rpc_create_portfolio_item', { p: itemPayload(input) });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: data, message: 'Đã gửi bài, vui lòng chờ giảng viên duyệt' };
}

// Chức năng 3 — một RPC ghi Post + BusinessProblem + nhãn + yêu cầu/bàn giao/quyền lợi + lần gửi duyệt 01
export async function createProblem(db: DB, input: ProblemInput): Promise<ActionState> {
  const { data, error } = await db.rpc('rpc_create_business_problem', { p: problemPayload(input) });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id: data, message: 'Đã gửi bài toán, vui lòng chờ giảng viên duyệt' };
}

// "Chỉnh sửa nội dung bài đăng" -> "Publish lại" (bài đã đăng / bị từ chối / hết hạn được gửi duyệt lại)
export async function updatePost(db: DB, id: string, input: PortfolioItemInput | ProblemInput, kind: 'item' | 'problem'): Promise<ActionState> {
  const p = kind === 'item' ? itemPayload(input as PortfolioItemInput) : problemPayload(input as ProblemInput);
  const { error } = await db.rpc('rpc_update_post', { p_post: id, p });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id, message: 'Đã lưu và gửi duyệt lại' };
}

export async function resubmitPost(db: DB, id: string): Promise<ActionState> {
  const { error } = await db.rpc('rpc_resubmit_post', { p_post: id });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id, message: 'Đã đăng lại, vui lòng chờ duyệt' };
}

export async function setPostHidden(db: DB, id: string, hidden: boolean): Promise<ActionState> {
  const { error } = await db.rpc('rpc_set_post_hidden', { p_post: id, p_hidden: hidden });
  if (error) return { error: mapDbError(error) };
  return { ok: true, id, message: hidden ? 'Đã ẩn bài' : 'Đã hiện lại bài' };
}

export async function deletePost(db: DB, id: string): Promise<ActionState> {
  const { error } = await db.rpc('rpc_delete_post', { p_post: id });
  if (error) return { error: mapDbError(error) };
  return { ok: true, message: 'Đã xóa bài' };
}

// Giảng viên/điều phối duyệt hoặc từ chối (lý do + ghi chú + có cho gửi lại)
export async function reviewPost(db: DB, input: z.infer<typeof reviewSchema>): Promise<ActionState> {
  const approve = input.decision === 'approve';
  const { error } = await db.rpc('rpc_review_post', {
    p_post: input.postId,
    p_approve: approve,
    p_reason_option_id: (approve ? null : input.reasonOptionId ?? null) as number,
    p_reason_note: (input.reasonNote ?? null) as string,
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
