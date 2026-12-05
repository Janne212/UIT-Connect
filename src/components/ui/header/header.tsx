import Link from 'next/link'
import type { ReactNode } from 'react'
import TabBar, { type TabItem } from '../tabbar/tabbar'

export interface HeaderProps {
  /** Ảnh logo (đường dẫn). Không có thì hiện chữ brandText */
  logoSrc?: string
  logoAlt?: string
  brandText?: string
  homeHref?: string
  /** Các mục điều hướng ở giữa (có href) */
  navItems?: TabItem[]
  /** key của mục đang chọn */
  activeKey?: string
  /**
   * Phần bên phải:
   * - khách: nút Đăng nhập / Đăng ký
   * - đã đăng nhập: nút tài khoản (avatar + tên) kèm popup
   */
  rightSlot?: ReactNode
  className?: string
}

/**
 * Header - thanh đầu trang (đúng Figma component "header": guest / header_sv / header_dn / header_gv).
 * Header chỉ lo phần hiển thị; nội dung menu theo vai trò lấy từ src/constants/roles.ts
 * (xem src/components/shared/site-header/site-header.tsx).
 */
export default function Header({
  logoSrc,
  logoAlt = 'UIT Connect',
  brandText = 'UIT Connect',
  homeHref = '/',
  navItems = [],
  activeKey = '',
  rightSlot,
  className = '',
}: HeaderProps) {
  return (
    <header
      className={`page-container flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3.5 md:grid md:grid-cols-[1fr_auto_1fr] ${className}`}
    >
      <Link href={homeHref} className="inline-flex shrink-0 items-center" aria-label={logoAlt}>
        {logoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoSrc} alt={logoAlt} className="h-9 w-auto" />
        ) : (
          <span className="font-heading text-heading font-extrabold tracking-tight text-brand">
            {brandText}
          </span>
        )}
      </Link>

      {navItems.length > 0 ? (
        <nav
          aria-label="Điều hướng chính"
          className="order-last w-full overflow-x-auto md:order-none md:w-auto md:overflow-visible"
        >
          <TabBar items={navItems} activeKey={activeKey} className="w-max shadow-card" />
        </nav>
      ) : (
        <span className="hidden md:block" />
      )}

      <div className="flex items-center justify-end gap-3 md:col-start-3">{rightSlot}</div>
    </header>
  )
}
