import type { DB } from '@/lib/db';
import { PAGE_SIZE } from '@/lib/constants';
import { normalizeKeyword } from '@/lib/utils';
import type { CollaborationType, ItemType, PostType, ReviewStatus, SolveStatus, TagKind } from '@/types';

// "Post" là bảng cha của project/product/paper (PortfolioItem) và bài toán (BusinessProblem).
// Danh mục chỉ lấy bài đã duyệt, không ẩn, không xóa; mới đăng trước (published_at).

// PostgREST trả bảng con dạng mảng (FK ghép (id, post_type) không trùng khóa chính) -> lấy phần tử đầu
export function one<T>(v: T | T[] | null | undefined): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}

type TagRow = { sort_order: number; Tag: { id: number; tag_kind: TagKind; name: string; slug: string } | null };
const TAGS = 'PostTag(sort_order, Tag(id, tag_kind, name, slug))';

export type Search = { q?: string; tagIds?: number[]; page?: number; pageSize?: number };

export type PortfolioCard = {
  id: string; post_type: PostType; post_code: string; title: string; summary: string; published_at: string | null; view_count: number;
  PortfolioItem: { team_id: string; cover_image_url: string | null; StudentTeam: { id: string; name: string } | null }[];
  PostTag: TagRow[];
};

export type ProblemCard = {
  id: string; post_code: string; title: string; summary: string; published_at: string | null; view_count: number;
  BusinessProblem: {
    collaboration_type: CollaborationType; deadline_on: string; solve_status: SolveStatus; team_size_min: number; team_size_max: number;
    funding_amount_vnd: number | null; Company: { id: string; name: string; logo_url: string | null } | null;
  } | null;
  PostTag: TagRow[];
};

function catalogQuery(db: DB, columns: string, opts: Search) {
  const page = Math.max(opts.page ?? 1, 1);
  const size = opts.pageSize ?? PAGE_SIZE;
  const tagIds = opts.tagIds ?? [];
  let query = db
    .from('Post')
    .select(tagIds.length ? `${columns}, tag_filter:PostTag!inner(tag_id)` : columns, { count: 'exact' })
    .eq('review_status', 'approved')
    .is('hidden_at', null)
    .is('deleted_at', null)
    .order('published_at', { ascending: false })
    .range((page - 1) * size, page * size - 1);
  // nhiều nhãn: bài có ÍT NHẤT MỘT nhãn đã chọn
  if (tagIds.length) query = query.in('tag_filter.tag_id', tagIds);
  const keyword = normalizeKeyword(opts.q);
  if (keyword) query = query.textSearch('search_tsv', keyword, { type: 'plain', config: 'simple' });
  return { query, page, size };
}

// Chức năng 9 + danh mục: project/product/paper đã đăng, lọc theo loại, lĩnh vực/kỹ năng, từ khóa có/không dấu
export async function searchPortfolio(db: DB, opts: Search & { type?: ItemType } = {}) {
  const cols = `id, post_type, post_code, title, summary, published_at, view_count,
    PortfolioItem!inner(team_id, cover_image_url, StudentTeam(id, name)), ${TAGS}`;
  const { query, page, size } = catalogQuery(db, cols, opts);
  const q = opts.type ? query.eq('post_type', opts.type) : query.in('post_type', ['project', 'product', 'paper']);
  const { data, error, count } = await q.overrideTypes<PortfolioCard[], { merge: false }>();
  if (error) throw error;
  return { rows: data.map((r) => ({ ...r, item: one(r.PortfolioItem) })), total: count ?? 0, page, pageSize: size };
}

// Chức năng 9 + danh sách bài toán đã đăng
export async function searchProblems(db: DB, opts: Search & { onlyOpen?: boolean } = {}) {
  const cols = `id, post_code, title, summary, published_at, view_count,
    BusinessProblem!inner(collaboration_type, deadline_on, solve_status, team_size_min, team_size_max, funding_amount_vnd,
      Company(id, name, logo_url)), ${TAGS}`;
  const { query, page, size } = catalogQuery(db, cols, opts);
  let q = query.eq('post_type', 'business_problem');
  if (opts.onlyOpen) q = q.eq('BusinessProblem.solve_status', 'open');
  const { data, error, count } = await q.overrideTypes<ProblemCard[], { merge: false }>();
  if (error) throw error;
  return { rows: data.map((r) => ({ ...r, problem: one(r.BusinessProblem) })), total: count ?? 0, page, pageSize: size };
}

const REVIEWS = `PostReview(submission_no, status, submitted_at, expires_at, decided_at, reason_note, allow_resubmit, ReasonOption(label))`;
const ATTACHMENTS = `Attachment(id, attachment_kind, label, file_name, storage_path, mime_type, size_bytes, external_url, is_public, created_at)`;
const CONTENT = `PostContentItem(id, content_kind, title, description, metric_value, sort_order)`;

// Chức năng 7 — chi tiết project/product/paper (kèm nhóm, thành viên, GVHD, nhãn, kết quả nổi bật, tệp)
export async function getPortfolioItem(db: DB, id: string) {
  const { data, error } = await db
    .from('Post')
    .select(`id, post_type, post_code, title, summary, description, created_by, review_status, published_at, hidden_at, deleted_at,
             view_count, created_at, updated_at,
             author:Profile!Post_created_by_fkey(id, full_name),
             PortfolioItem!inner(team_id, parent_id, project_form, cover_image_url, started_on, finished_on, paper_application, links,
               Faculty(name),
               advisor:Profile!PortfolioItem_advisor_id_fkey(id, full_name, academic_title),
               StudentTeam(id, name, description,
                 TeamMember(member_role, membership_status, Profile!TeamMember_profile_id_fkey(id, full_name, avatar_url, headline, major, cohort, student_code))),
               ItemMember(profile_id)),
             ${TAGS}, ${CONTENT}, ${REVIEWS}, ${ATTACHMENTS}`)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  const item = one(data?.PortfolioItem);
  if (!data || !item) return null;

  const [parent, children] = await Promise.all([
    item.parent_id
      ? db.from('Post').select('id, post_type, title').eq('id', item.parent_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    data.post_type === 'project'
      ? db.from('Post').select('id, post_type, title, review_status, PortfolioItem!inner(parent_id)')
          .eq('PortfolioItem.parent_id', id).is('deleted_at', null)
      : Promise.resolve({ data: [], error: null }),
  ]);
  return { ...data, item, latestReview: latest(data.PostReview), parent: parent.data, children: children.data ?? [] };
}

// Chức năng 8 — chi tiết bài toán (kèm doanh nghiệp đăng, yêu cầu / bàn giao / quyền lợi, nhãn)
export async function getProblem(db: DB, id: string) {
  const { data, error } = await db
    .from('Post')
    .select(`id, post_type, post_code, title, summary, description, created_by, review_status, published_at, hidden_at, deleted_at,
             view_count, created_at, updated_at,
             BusinessProblem!inner(company_id, collaboration_type, deadline_on, team_size_min, team_size_max, funding_amount_vnd,
               estimated_duration_days, solve_status, extra,
               Company(id, owner_id, name, short_description, contact_email, phone, website, description, logo_url, partner_since_year,
                       representative_name, representative_title)),
             ${TAGS}, ${CONTENT}, ${REVIEWS}, ${ATTACHMENTS}`)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  const problem = one(data?.BusinessProblem);
  if (!data || !problem) return null;
  return { ...data, problem, latestReview: latest(data.PostReview) };
}

export type ReviewRow = {
  submission_no: number; status: ReviewStatus; submitted_at: string; expires_at: string; decided_at: string | null;
  reason_note: string | null; allow_resubmit: boolean; ReasonOption: { label: string } | null;
};
export function latest<T extends { submission_no: number }>(reviews: T[] | null | undefined): T | null {
  return (reviews ?? []).reduce<T | null>((a, r) => (!a || r.submission_no > a.submission_no ? r : a), null);
}

// Bảng theo dõi trạng thái publish: bài của mình (sản phẩm của các nhóm mình / bài toán của doanh nghiệp mình)
export async function listMyPosts(db: DB, filter: { teamIds?: string[]; companyId?: string }) {
  const cols = `id, post_type, post_code, title, review_status, published_at, hidden_at, created_at, ${REVIEWS}`;
  if (filter.companyId) {
    const { data, error } = await db.from('Post')
      .select(`${cols}, BusinessProblem!inner(company_id, solve_status, deadline_on)`)
      .eq('BusinessProblem.company_id', filter.companyId).is('deleted_at', null).order('created_at', { ascending: false });
    if (error) throw error;
    return data.map((p) => ({ ...p, owner: null as string | null, solve_status: one(p.BusinessProblem)?.solve_status ?? null, latestReview: latest(p.PostReview) }));
  }
  if (!filter.teamIds?.length) return [];
  const { data, error } = await db.from('Post')
    .select(`${cols}, PortfolioItem!inner(team_id, StudentTeam(name))`)
    .in('PortfolioItem.team_id', filter.teamIds).is('deleted_at', null).order('created_at', { ascending: false });
  if (error) throw error;
  return data.map((p) => ({ ...p, owner: one(p.PortfolioItem)?.StudentTeam?.name ?? null, solve_status: null, latestReview: latest(p.PostReview) }));
}

// Bài toán đang mở của doanh nghiệp (chọn bài toán khi mời nhóm/sinh viên)
export async function listOpenCompanyProblems(db: DB, companyId: string) {
  const { data, error } = await db.from('Post')
    .select('id, title, BusinessProblem!inner(company_id, solve_status)')
    .eq('BusinessProblem.company_id', companyId).eq('BusinessProblem.solve_status', 'open')
    .eq('review_status', 'approved').is('deleted_at', null).is('hidden_at', null)
    .order('published_at', { ascending: false });
  if (error) throw error;
  return data.map((p) => ({ id: p.id, title: p.title }));
}
