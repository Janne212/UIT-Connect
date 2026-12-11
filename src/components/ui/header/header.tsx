'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../icon/icon'
import TabBar, { type TabItem } from '../tabbar/tabbar'
import { usePresence } from '@/hooks/use-presence'
import { useEscapeLayer, useFocusTrap, useScrollLock } from '@/hooks/use-layer'

export interface HeaderProps {
  /** Ảnh logo (đường dẫn). Không có thì hiện chữ brandText */
  logoSrc?: string
  /** Logo cho chế độ tối (U-18). Không có thì dùng logoSrc */
  logoDarkSrc?: string
  logoAlt?: string
  brandText?: string
  homeHref?: string
  /** Các mục điều hướng (có href) */
  navItems?: TabItem[]
  /** key của mục đang chọn */
  activeKey?: string
  /** Link thêm trong menu trượt trên điện thoại (hướng dẫn, chính sách...) */
  drawerLinks?: { label: string; href: string }[]
  /** Nội dung thêm ở cuối menu trượt (ví dụ công tắc sáng / tối) */
  drawerFooter?: ReactNode
  /**
   * Phần bên phải:
   * - khách: nút Đăng nhập / Đăng ký
   * - đã đăng nhập: nút tài khoản (avatar; rê chuột hiện tên, U-23) kèm popup
   */
  rightSlot?: ReactNode
  className?: string
}

/**
 * Header - thanh đầu trang (guest / header_sv / header_dn / header_gv).
 * - Máy tính (từ 1024 px): logo | thanh điều hướng ở giữa | tài khoản.
 * - Điện thoại, máy tính bảng: nút ☰ + logo | tài khoản. Bấm ☰ mở menu trượt bên trái.
 *   U-45: trước chuyển ở 768 px (md), từ 768 đến khoảng 950 px thanh điều hướng đè lên logo (khách: nút Đăng ký còn
 *   tràn ra ngoài màn hình) vì thanh điều hướng cần khoảng 500 px.
 * Nội dung menu theo vai trò lấy từ src/constants/roles.ts (xem components/shared/site-header).
 */
export default function Header({
  logoSrc,
  logoDarkSrc,
  logoAlt = 'UIT Connect',
  brandText = 'UIT Connect',
  homeHref = '/',
  navItems = [],
  activeKey = '',
  drawerLinks = [],
  drawerFooter,
  rightSlot,
  className = '',
}: HeaderProps) {
  const [open, setOpen] = useState(false)
  const drawer = usePresence(open, 240)
  const pathname = usePathname()

  const drawerRef = useRef<HTMLElement>(null)

  useEffect(() => setOpen(false), [pathname])
  // U-45: dùng chung bộ Esc / khóa cuộn với popup (đóng menu không trả cuộn sai khi đang có popup khác); Tab đi vòng trong menu
  useEscapeLayer(open, () => setOpen(false))
  useScrollLock(open)
  useFocusTrap(open, drawerRef)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    drawerRef.current?.focus()
    return () => {
      if (prev?.isConnected) prev.focus()
    }
  }, [open])

  const logo = logoSrc ? (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoSrc} alt={logoAlt} className={`h-8 w-auto ${logoDarkSrc ? 'dark:hidden' : ''}`} />
      {logoDarkSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoDarkSrc} alt={logoAlt} className="hidden h-8 w-auto dark:block" />
      )}
    </>
  ) : (
    <span className="font-heading text-heading font-extrabold tracking-tight text-brand">{brandText}</span>
  )

  return (
    <header
      className={`page-container flex h-[var(--header-h)] items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr] ${className}`}
    >
      <div className="flex items-center gap-2">
        {navItems.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Mở menu"
            aria-expanded={open}
            className="-ml-2 inline-flex size-9 items-center justify-center rounded-lg text-ink hover:bg-white/70 lg:hidden"
          >
            <Icon name="menu" size={20} />
          </button>
        )}
        <Link href={homeHref} className="inline-flex shrink-0 items-center" aria-label={logoAlt}>
          {logo}
        </Link>
      </div>

      {navItems.length > 0 ? (
        <nav aria-label="Điều hướng chính" className="hidden lg:block">
          <TabBar items={navItems} activeKey={activeKey} className="w-max shadow-card" />
        </nav>
      ) : (
        <span className="hidden lg:block" />
      )}

      <div className="flex items-center justify-end gap-2.5 lg:col-start-3">{rightSlot}</div>

      {/* Menu trượt cho điện thoại (vẽ ở <body> để không bị header giới hạn). U-35: đóng cũng trượt ra */}
      {drawer.mounted &&
        createPortal(
          <div className={`fixed inset-0 z-50 lg:hidden ${drawer.closing ? 'pointer-events-none' : ''}`}>
            <div
              aria-hidden="true"
              className={`absolute inset-0 bg-overlay/30 ${drawer.closing ? 'animate-fade-out' : 'animate-fade-in'}`}
              onClick={() => setOpen(false)}
            />
            <nav
              ref={drawerRef}
              data-layer={open ? '' : undefined}
              tabIndex={-1}
              aria-label="Điều hướng chính"
              className={`absolute inset-y-0 left-0 outline-none flex w-[78%] max-w-[300px] flex-col bg-white shadow-modal ${
                drawer.closing ? 'animate-drawer-out' : 'animate-drawer-in'
              }`}
            >
              <div className="flex h-[var(--header-h)] items-center justify-between border-b border-line-2 px-4">
                <Link href={homeHref} aria-label={logoAlt}>
                  {logo}
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng menu"
                  className="inline-flex size-8 items-center justify-center rounded-full text-text-3 hover:bg-surface"
                >
                  <Icon name="x" size={18} />
                </button>
              </div>
              <ul className="flex flex-col gap-1 p-3">
                {navItems.map((item) => {
                  const active = item.key === activeKey
                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href ?? '#'}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center rounded-control px-3 py-2.5 text-body font-semibold transition-colors ${
                          active ? 'bg-brand-soft text-brand' : 'text-text hover:bg-surface-2'
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  )
                })}
              </ul>
              {drawerFooter && <div className="mt-auto border-t border-line-2 px-6 py-3">{drawerFooter}</div>}
              {drawerLinks.length > 0 && (
                <ul className={`flex flex-col gap-0.5 border-t border-line-2 p-3 ${drawerFooter ? '' : 'mt-auto'}`}>
                  {drawerLinks.map((l) => (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        className="block rounded-control px-3 py-2 text-small text-text-2 hover:bg-surface-2"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </nav>
          </div>,
          document.body,
        )}
    </header>
  )
}
