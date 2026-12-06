import type { DB } from '@/lib/db';
import { CONNECTION_STATUSES } from '@/lib/constants';
import type { ConnectionStatus } from '@/types/backend';

// Chức năng 6 — Dashboard quản lý của giảng viên / điều phối (và admin).
// View security_invoker: chỉ staff thấy toàn bộ; sinh viên/doanh nghiệp gọi vào chỉ thấy phần của mình.
export async function getStaffDashboard(db: DB) {
  const [queue, connections, fields] = await Promise.all([
    db.from('ModerationQueue')
      .select('post_id, post_code, post_type, title, author_name, owner_name, submission_no, submitted_at, expires_at')
      .order('expires_at', { ascending: true }),
    db.from('ConnectionDashboard')
      .select('id, status, direction, applicant_type, problem_title, company_name, applicant_name, created_at, expires_at, responded_at, started_at, expected_end_at, ended_at, progress_percent, response_days, execution_days, is_overdue')
      .order('created_at', { ascending: false }),
    db.from('FieldInterest').select('tag_id, field_name, approved_problems, company_initiated_requests')
      .order('approved_problems', { ascending: false }),
  ]);
  if (queue.error) throw queue.error;
  if (connections.error) throw connections.error;
  if (fields.error) throw fields.error;

  const now = Date.now();
  const moderation = queue.data.map((q) => ({
    ...q,
    waiting_days: q.submitted_at ? Math.floor((now - new Date(q.submitted_at).getTime()) / 86_400_000) : 0,
    days_left: q.expires_at ? Math.ceil((new Date(q.expires_at).getTime() - now) / 86_400_000) : 0,
  }));

  const byStatus = Object.fromEntries(CONNECTION_STATUSES.map((s) => [s, 0])) as Record<ConnectionStatus, number>;
  let rSum = 0, rN = 0, eSum = 0, eN = 0;
  for (const c of connections.data) {
    if (c.status) byStatus[c.status] += 1;
    if (c.response_days != null) { rSum += c.response_days; rN += 1; }
    if (c.execution_days != null) { eSum += c.execution_days; eN += 1; }
  }

  return {
    moderation,
    moderationCount: {
      total: moderation.length,
      portfolio: moderation.filter((m) => m.post_type !== 'business_problem').length,
      problems: moderation.filter((m) => m.post_type === 'business_problem').length,
      dueSoon: moderation.filter((m) => m.days_left <= 1).length,
    },
    connections: connections.data,
    connectionStats: {
      total: connections.data.length,
      byStatus,
      overdue: connections.data.filter((c) => c.is_overdue).length,
      avgResponseDays: rN ? Math.round((rSum / rN) * 10) / 10 : null,
      avgExecutionDays: eN ? Math.round((eSum / eN) * 10) / 10 : null,
    },
    fieldInterest: fields.data,
  };
}
