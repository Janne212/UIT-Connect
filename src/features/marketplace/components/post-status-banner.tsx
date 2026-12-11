import Icon from '@/components/ui/icon/icon'
import { POST_STATUS } from '@/constants/options'
import type { PostStatus, ReviewInfo } from '@/types'

/**
 * Dải thông báo trên trang chi tiết khi bài CHƯA công khai.
 * U-38: ngoài chủ bài / giảng viên, thành viên nhóm và các bên của kết nối cũng xem được bài chưa công khai, nên câu
 * "chờ duyệt" không còn ghi "chỉ bạn và giảng viên nhìn thấy"; bên kia của kết nối (owner = false) không thấy lý do
 * từ chối.
 */
export default function PostStatusBanner({
  status,
  review,
  owner = true,
}: {
  status: PostStatus
  review: ReviewInfo
  owner?: boolean
}) {
  if (status === 'approved') return null
  const text = {
    pending: 'Bài đăng đang chờ giảng viên duyệt, chưa hiện công khai.',
    rejected: owner
      ? // U-45: không có lý do (bài hết hạn duyệt) thì không để dấu hai chấm treo "Bài đăng bị từ chối: "
        [review.rejectReason, review.rejectNote].filter(Boolean).length
        ? `Bài đăng bị từ chối: ${[review.rejectReason, review.rejectNote].filter(Boolean).join(' - ')}`
        : 'Bài đăng bị từ chối.'
      : 'Bài đăng chưa được duyệt nên chưa hiện công khai.',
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
