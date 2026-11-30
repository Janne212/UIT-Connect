import type { DB } from '@/lib/db';
import { CONNECTION_STATUS_LABEL, POST_TYPE_LABEL, REVIEW_STATUS_LABEL } from '@/lib/constants';
import { listConnections } from '@/lib/queries/connections';
import { getMyCompany } from '@/lib/queries/companies';
import { listMyPosts } from '@/lib/queries/posts';
import { listMyTeams } from '@/lib/queries/teams';
import type { ConnectionStatus, ReviewStatus, Role } from '@/types';

// Chức năng 5 — hai bảng theo dõi theo sitemap:
//  (a) "Bảng theo dõi trạng thái publish": bài của mình — chờ duyệt / hết hạn / bị từ chối / đã đăng
//  (b) "Bảng theo dõi trạng thái kết nối": chờ phản hồi / hết hạn / bị từ chối / đã rút / đang thực hiện / đã dừng / đã hoàn thành

export type PublishRow = {
  id: string; postType: string; code: string; title: string; owner: string | null;
  status: ReviewStatus; statusLabel: string; submissionNo: number | null;
  submittedAt: string | null; deadline: string | null; decidedAt: string | null; reason: string | null;
  canResubmit: boolean; hidden: boolean; href: string;
};

export async function getPublishBoard(db: DB, user: { id: string; role: Role }, filter?: ReviewStatus): Promise<PublishRow[]> {
  let posts: Awaited<ReturnType<typeof listMyPosts>> = [];
  if (user.role === 'student') {
    const teams = await listMyTeams(db, user.id);
    posts = await listMyPosts(db, { teamIds: teams.map((t) => t.id) });
  } else if (user.role === 'company') {
    const company = await getMyCompany(db, user.id);
    if (company) posts = await listMyPosts(db, { companyId: company.id });
  }
  const rows = posts.map((p): PublishRow => {
    const r = p.latestReview;
    return {
      id: p.id, postType: POST_TYPE_LABEL[p.post_type], code: p.post_code, title: p.title, owner: p.owner,
      status: p.review_status, statusLabel: REVIEW_STATUS_LABEL[p.review_status], submissionNo: r?.submission_no ?? null,
      submittedAt: r?.submitted_at ?? p.created_at, deadline: r?.status === 'pending_review' ? r.expires_at : null,
      decidedAt: r?.decided_at ?? null,
      reason: r?.status === 'rejected' ? [r.ReasonOption?.label, r.reason_note].filter(Boolean).join(' — ') : null,
      canResubmit: p.review_status === 'expired' || (p.review_status === 'rejected' && !!r?.allow_resubmit),
      hidden: !!p.hidden_at,
      href: p.post_type === 'business_problem' ? `/problems/${p.id}` : `/portfolio/${p.id}`,
    };
  });
  return filter ? rows.filter((r) => r.status === filter) : rows;
}

export type ConnectionRow = {
  id: string; title: string; detail: string; status: ConnectionStatus; statusLabel: string;
  createdAt: string; deadline: string | null; endedAt: string | null; progress: number; isOverdue: boolean;
  needsMyAction: boolean; href: string;
};

export async function getConnectionBoard(db: DB, user: { id: string; role: Role }, filter?: ConnectionStatus): Promise<ConnectionRow[]> {
  const leaderTeams = user.role === 'student'
    ? new Set((await listMyTeams(db, user.id)).filter((t) => t.my_role === 'leader').map((t) => t.id))
    : new Set<string>();
  const conns = await listConnections(db, { status: filter ? [filter] : undefined });
  return conns.flatMap((c): ConnectionRow[] => {
    if (!c.id || !c.status) return [];
    // việc cần làm: bên nhận phải phản hồi; doanh nghiệp cần xử lý kết nối quá hạn
    const iAmRecipient = c.status === 'pending' && (
      (c.direction === 'team_to_company' && c.company_owner_id === user.id)
      || (c.direction === 'company_to_team' && ((c.team_id && leaderTeams.has(c.team_id)) || c.applicant_id === user.id)));
    const overdueForMe = c.status === 'in_progress' && !!c.is_overdue && c.company_owner_id === user.id;
    return [{
      id: c.id, title: c.problem_title ?? 'Bài toán',
      detail: `${c.direction === 'team_to_company' ? 'Sinh viên gửi' : 'Doanh nghiệp mời'} · ${c.applicant_type === 'individual' ? 'Cá nhân' : 'Nhóm'} ${c.applicant_name ?? ''} ↔ ${c.company_name ?? ''}`,
      status: c.status, statusLabel: CONNECTION_STATUS_LABEL[c.status], createdAt: c.created_at ?? '',
      deadline: c.status === 'pending' ? c.expires_at : c.status === 'in_progress' ? c.expected_end_at : null,
      endedAt: c.ended_at ?? c.responded_at, progress: c.progress_percent ?? 0, isOverdue: !!c.is_overdue,
      needsMyAction: iAmRecipient || overdueForMe, href: `/connections/${c.id}`,
    }];
  });
}
