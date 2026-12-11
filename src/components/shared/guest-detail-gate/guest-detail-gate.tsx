'use client'

import { useLayoutEffect, useState } from 'react'
import Button from '@/components/ui/button/button'
import LinkButton from '@/components/ui/button/link-button'
import Icon from '@/components/ui/icon/icon'
import Modal from '@/components/ui/modal/modal'
import { isPostDetailPath } from '@/constants/roles'
import { useSession } from '@/hooks/use-session'

/**
 * U-42: khách bấm vào thẻ / link tới chi tiết bài toán, sản phẩm (ở bất kỳ trang nào: danh sách, trang chủ, hồ sơ,
 * trang nhóm…) thì ở lại trang và hiện popup mời đăng nhập; chỉ chuyển trang khi người dùng chọn "Đăng nhập" hoặc
 * "Tạo tài khoản" (đăng nhập / đăng ký xong quay lại đúng bài). Mở link bằng tab mới, gõ thẳng địa chỉ: proxy.ts
 * chuyển tới /login?next=… (PROTECTED_ROUTES). Chỉ chặn ở giao diện, database vẫn cho khách đọc bài đã duyệt.
 *
 * Bắt sự kiện bấm ở pha bắt (capture) của window, đăng ký trong useLayoutEffect để chạy trước các listener đăng ký
 * bằng useEffect (thanh tiến trình chuyển trang); stopImmediatePropagation để <Link> và thanh tiến trình không chạy.
 */
export default function GuestDetailGate() {
  const { session } = useSession()
  // đường dẫn bài khách vừa bấm (null: popup đóng; lúc đang đóng Modal tự giữ nội dung cũ)
  const [target, setTarget] = useState<string | null>(null)

  useLayoutEffect(() => {
    if (session) return
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented) return
      const a = (e.target as Element | null)?.closest?.('a')
      if (!a || !a.href || a.hasAttribute('download') || (a.target && a.target !== '_self')) return
      const url = new URL(a.href, window.location.href)
      if (url.origin !== window.location.origin || !isPostDetailPath(url.pathname)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      setTarget(url.pathname + url.search + url.hash)
    }
    window.addEventListener('click', onClick, true)
    return () => window.removeEventListener('click', onClick, true)
  }, [session])

  const path = target ?? ''
  const isProduct = path.startsWith('/products/')
  const next = `?next=${encodeURIComponent(path)}`
  const close = () => setTarget(null)

  return (
    <Modal open={!!target} onClose={close} size="sm" hideClose>
      <div className="flex flex-col items-center pt-5 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-brand-softer text-brand">
          <Icon name="lock" size={22} strokeWidth={1.8} />
        </span>
        <h2 className="mt-3 font-sans text-subtitle font-semibold text-text">Đăng nhập để xem chi tiết</h2>
        <p className="mt-1.5 text-body text-text-2">
          {isProduct
            ? 'Nội dung đầy đủ của sản phẩm (thành viên thực hiện, kết quả, tệp đính kèm) dành cho thành viên.'
            : 'Nội dung đầy đủ của bài toán (yêu cầu, quyền lợi, tệp đính kèm) và nút gửi đề xuất dành cho thành viên.'}{' '}
          Đăng nhập xong bạn sẽ quay lại đúng bài này.
        </p>
        <div className="mt-5 flex w-full flex-col gap-2">
          <LinkButton href={`/login${next}`} variant="accent" fullWidth onClick={close}>
            Đăng nhập
          </LinkButton>
          {/* bài toán thường do sinh viên tìm, sản phẩm do doanh nghiệp tìm; ở form đăng ký vẫn đổi loại được */}
          <LinkButton
            href={`/register/${isProduct ? 'company' : 'student'}${next}`}
            variant="secondary"
            fullWidth
            onClick={close}
          >
            Tạo tài khoản
          </LinkButton>
          <Button variant="ghost" fullWidth onClick={close}>
            Để sau
          </Button>
        </div>
      </div>
    </Modal>
  )
}
