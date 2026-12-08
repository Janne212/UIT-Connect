import LinkButton from '@/components/ui/button/link-button'
import Icon from '@/components/ui/icon/icon'
import type { PostStatus } from '@/types'

const HINT: Record<PostStatus, string> = {
  approved: 'Lưu thay đổi xong, bài chuyển về Chờ duyệt và tạm rời danh sách công khai cho tới khi được duyệt lại.',
  hidden: 'Lưu thay đổi xong, bài chuyển về Chờ duyệt; được duyệt lại thì hiển thị công khai.',
  pending: 'Bài đang chờ giảng viên duyệt. Bạn vẫn sửa được, giảng viên sẽ duyệt bản mới nhất.',
  rejected: 'Sửa theo góp ý của giảng viên rồi bấm "Lưu & gửi duyệt" để gửi lại.',
}

/**
 * U-20: nút của chủ bài trên trang chi tiết (thay "Quản lý bài đăng"): mở thẳng form sửa,
 * lưu hoặc hủy xong quay về trang chi tiết (tham số from).
 */
export default function OwnerEditAction({
  status,
  editHref,
  from,
  manageHref,
}: {
  status: PostStatus
  /** /forms/problem?edit=<id> */
  editHref: string
  /** Trang chi tiết đang xem */
  from: string
  manageHref: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <LinkButton
        href={`${editHref}&from=${encodeURIComponent(from)}`}
        variant="primary"
        fullWidth
        leftIcon={<Icon name="pencil" size={16} />}
      >
        {status === 'rejected' ? 'Chỉnh sửa & gửi lại' : 'Chỉnh sửa'}
      </LinkButton>
      <p className="text-caption leading-5 text-text-3">{HINT[status]}</p>
      <LinkButton href={manageHref} variant="ghost" size="sm" fullWidth>
        Xem tất cả bài đăng của tôi
      </LinkButton>
    </div>
  )
}
