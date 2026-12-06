import Icon from '@/components/ui/icon/icon'
import { POST_STATUS } from '@/constants/options'
import type { PostStatus, ReviewInfo } from '@/types'

/** Dải thông báo trên trang chi tiết khi bài CHƯA công khai (chỉ chủ bài / giảng viên thấy) */
export default function PostStatusBanner({ status, review }: { status: PostStatus; review: ReviewInfo }) {
  if (status === 'approved') return null
  const text = {
    pending: 'Bài đăng đang chờ giảng viên duyệt, chỉ bạn và giảng viên nhìn thấy.',
    rejected: `Bài đăng bị từ chối: ${review.rejectReason ?? ''}${review.rejectNote ? ` — ${review.rejectNote}` : ''}`,
    hidden: 'Bài đăng đang bị ẩn khỏi danh sách công khai.',
  }[status]
  const tone =
    status === 'rejected'
      ? 'border-danger/30 bg-danger-soft text-danger'
      : 'border-warning/30 bg-warning-soft text-warning'
  return (
    <div className={`flex items-start gap-3 rounded-card border px-5 py-3 text-body ${tone}`}>
      <Icon name="alert-circle" size={18} className="mt-0.5" />
      <p>
        <strong className="font-semibold">{POST_STATUS[status].label}.</strong> {text}
      </p>
    </div>
  )
}
