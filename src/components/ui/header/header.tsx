'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../icon/icon'
import TabBar, { type TabItem } from '../tabbar/tabbar'

export interface HeaderProps {
  /** Ảnh logo (đường dẫn). Không có thì hiện chữ brandText */
  logoSrc?: string
  logoAlt?: string
  brandText?: string
  homeHref?: string
  /** Các mục điều hướng (có href) */
  navItems?: TabItem[]
  /** key của mục đang chọn */
  activeKey?: string
  /** Link thêm trong menu trượt trên điện thoại (hướng dẫn, chính sách...) */
  drawerLinks?: { label: string; href: string }[]
  /**
   * Phần bên phải:
   * - khách: nút Đăng nhập / Đăng ký
   * - đã đăng nhập: nút tài khoản (avatar + tên) kèm popup
   */
  rightSlot?: ReactNode
  className?: string
}

/**
 * Header - thanh đầu trang (guest / header_sv / header_dn / header_gv).
 * - Máy tính: logo | thanh điều hướng ở giữa | tài khoản.
 * - Điện thoại: nút ☰ + logo | tài khoản. Bấm ☰ mở menu trượt bên trái.
 * Nội dung menu theo vai trò lấy từ src/constants/roles.ts (xem components/shared/site-header).
 */
export default function Header({
  logoSrc,
  logoAlt = 'UIT Connect',
  brandText = 'UIT Connect',
  homeHref = '/',
  navItems = [],
  activeKey = '',
  drawerLinks = [],
  rightSlot,
  className = '',
}: HeaderProps) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const logo = logoSrc ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logoSrc} alt={logoAlt} className="h-8 w-auto" />
  ) : (
    <span className="font-heading text-heading font-extrabold tracking-tight text-brand">{brandText}</span>
  )

  return (
    <header
      className={`page-container flex h-[var(--header-h)] items-center justify-between gap-4 md:grid md:grid-cols-[1fr_auto_1fr] ${className}`}
    >
      <div className="flex items-center gap-2">
        {navItems.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Mở menu"
            aria-expanded={open}
            className="-ml-2 inline-flex size-9 items-center justify-center rounded-lg text-ink hover:bg-white/70 md:hidden"
          >
            <Icon name="menu" size={20} />
          </button>
        )}
        <Link href={homeHref} className="inline-flex shrink-0 items-center" aria-label={logoAlt}>
          {logo}
        </Link>
      </div>

      {navItems.length > 0 ? (
        <nav aria-label="Điều hướng chính" className="hidden md:block">
          <TabBar items={navItems} activeKey={activeKey} className="w-max shadow-card" />
        </nav>
      ) : (
        <span className="hidden md:block" />
      )}

      <div className="flex items-center justify-end gap-2.5 md:col-start-3">{rightSlot}</div>

      {/* Menu trượt cho điện thoại (vẽ ở <body> để không bị header giới hạn) */}
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 md:hidden">
            <div
              aria-hidden="true"
              className="absolute inset-0 animate-fade-in bg-ink/30"
              onClick={() => setOpen(false)}
            />
            <nav
              aria-label="Điều hướng chính"
              className="absolute inset-y-0 left-0 flex w-[78%] max-w-[300px] animate-[slide-in_180ms_ease-out] flex-col bg-white shadow-modal"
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
              {drawerLinks.length > 0 && (
                <ul className="mt-auto flex flex-col gap-0.5 border-t border-line-2 p-3">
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
