// Dòng database -> Connection / AppNotification của frontend (src/types). Hàm thuần.
import type { AppNotification, Connection, ConnectionMail, NotificationTone } from '@/types'
import { CONNECTION_PHASE_STAGE } from '@/lib/constants'
import { dateVN } from '@/lib/time'
import type { NotificationType } from '@/types/backend'
import { formatSize } from './posts'
import type { ConnectionRow, NotificationRow } from './rows'

const lines = (text: string | null) => (text ?? '').split(/\r?\n/).map((l) => l.replace(/^[•\-\s]+/, '').trim()).filter(Boolean)

/**
 * Frontend có 6 trạng thái; database thêm 'expired' (hết hạn phản hồi) -> hiện là "Đã từ chối" kèm lý do
 * "Hết hạn phản hồi". Giai đoạn (phase) -> stage 1/2/3; tiến độ = mốc cao nhất đã báo cáo.
 */
export function toConnection(c: ConnectionRow, companyOwnerId = c.Company?.owner_id ?? ''): Connection {
  const expired = c.status === 'expired'
  const companyReview = c.ConnectionReview.find((r) => r.reviewer_side === 'company')
  const proposal = c.Attachment.find((a) => a.attachment_kind === 'proposal')
  // U-55: sản phẩm hoàn thiện doanh nghiệp gửi kèm khi hoàn thành
  const deliverable = c.Attachment.find((a) => a.attachment_kind === 'deliverable')
  const progress = c.ConnectionMilestone.filter((m) => m.status === 'completed').reduce((max, m) => Math.max(max, m.target_percent), 0)
  const byProduct = !c.problem_id
  const reason = c.ReasonOption?.label ?? undefined
  return {
    id: c.id,
    target: byProduct ? 'product' : 'problem',
    problemId: c.problem_id ?? undefined,
    // C-05: lời mời của doanh nghiệp theo bài toán cũng ghi sản phẩm được mời (item_id)
    productId: c.item_id ?? undefined,
    companyId: companyOwnerId,
    student: c.team_id ? { groupId: c.team_id } : { studentId: c.applicant_id ?? undefined },
    initiator: c.direction === 'team_to_company' ? 'student' : 'company',
    createdBy: c.requested_by,
    title: c.problem?.Post?.title ?? c.item?.Post?.title ?? 'Kết nối',
    context: c.context_goal ?? c.message ?? '',
    proposal: c.technical_proposal ?? '',
    resources: lines(c.resources_support),
    attachment: proposal
      ? { id: proposal.id, name: proposal.file_name ?? proposal.label ?? 'Đề xuất', size: formatSize(proposal.size_bytes) }
      : undefined,
    status: (expired ? 'rejected' : c.status) as Connection['status'],
    stage: c.phase ? CONNECTION_PHASE_STAGE[c.phase] : 1,
    progress: c.phase === 'closing' ? 100 : progress,
    createdAt: dateVN(c.created_at),
    updatedAt: c.updated_at,
    expiresAt: c.expires_at,
    rejectReason: expired ? 'Hết hạn phản hồi' : c.status === 'rejected' ? reason : undefined,
    rejectNote: expired ? 'Bên nhận chưa phản hồi trong thời hạn.' : c.status === 'rejected' ? c.reason_note ?? undefined : undefined,
    cancelReason: c.status === 'cancelled' ? reason : undefined,
    cancelNote: c.status === 'cancelled' ? c.reason_note ?? undefined : undefined,
    cancelledBy: c.status === 'cancelled' ? (c.ended_by && c.ended_by === companyOwnerId ? 'company' : 'student') : undefined,
    completion:
      c.status === 'completed'
        ? {
            rating: companyReview?.rating ?? 0,
            deliverable: c.deliverable_name ?? '',
            result: c.outcome_summary ?? '',
            comment: companyReview?.comment ?? '',
            deliverableFile: deliverable
              ? { id: deliverable.id, name: deliverable.file_name ?? deliverable.label ?? 'Sản phẩm hoàn thiện', size: formatSize(deliverable.size_bytes) }
              : undefined,
          }
        : undefined,
    message: c.message ?? undefined,
    teamInfo: c.team_info ?? undefined,
    mails: (c.ConnectionMail ?? [])
      .map((m) => ({
        id: m.id,
        kind: m.kind,
        senderId: m.sender_id,
        body: m.body,
        recipientIds: m.recipient_ids,
        status: m.status === 'sent' || m.status === 'failed' ? m.status : 'pending',
        sentAt: m.sent_at ?? undefined,
        createdAt: m.created_at,
      }) satisfies ConnectionMail)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  }
}

// Ô vuông bên trái thông báo (FLAW B-02): chữ viết tắt + màu
const BADGE: Partial<Record<NotificationType, [string, NotificationTone]>> = {
  review_approved: ['OK', 'success'],
  review_rejected: ['TC', 'danger'],
  review_expired: ['CD', 'warning'],
  review_submitted: ['CD', 'warning'],
  review_resubmitted: ['CD', 'warning'],
  problem_deadline_approaching: ['CD', 'warning'],
  connection_overdue_reminder: ['CD', 'warning'],
  connection_received: ['KN', 'info'],
  connection_accepted: ['KN', 'info'],
  connection_withdrawn: ['KN', 'info'],
  connection_progress: ['KN', 'info'],
  connection_updated: ['KN', 'info'],
  connection_proposal_approved: ['OK', 'success'],
  connection_execution_done: ['OK', 'success'],
  connection_rejected: ['TC', 'danger'],
  connection_proposal_rejected: ['TC', 'danger'],
  connection_cancelled: ['TC', 'danger'],
  connection_expired: ['TC', 'danger'],
  connection_completed: ['HT', 'success'],
}

export function toNotification(n: NotificationRow): AppNotification {
  const [badge, tone] = BADGE[n.type] ?? (n.type.startsWith('team_') ? ['NH', 'info'] : ['HT', 'neutral'])
  return {
    id: n.id,
    userId: n.recipient_id,
    category: n.category,
    badge,
    tone,
    title: n.title,
    body: n.body ?? '',
    createdAt: n.created_at,
    read: !!n.read_at,
    href: n.link_path ?? undefined,
  }
}
