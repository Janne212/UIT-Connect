import Icon from '@/components/ui/icon/icon'
import { isPostDetailPath } from '@/constants/roles'

/**
 * U-42: khách mở chi tiết bài toán / sản phẩm thì được đưa tới đăng nhập (hoặc đăng ký) kèm `next`: báo lý do ở đầu
 * form. `next` không phải trang chi tiết bài thì không hiện gì.
 */
export default function PostGateNotice({ next, children }: { next: string | null; children: string }) {
  if (!isPostDetailPath(next)) return null
  return (
    <p className="flex items-start gap-2 rounded-control border border-brand/20 bg-brand-softer px-3.5 py-2.5 text-body text-text-strong">
      <Icon name="lock" size={16} className="mt-0.5 shrink-0 text-brand" />
      {children}
    </p>
  )
}
