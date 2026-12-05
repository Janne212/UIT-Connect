'use client'

import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'

export interface GuideNavItem {
  id: string
  label: string
}

export interface GuideNaviPanelProps {
  title?: string
  items: GuideNavItem[]
  /** Khối nhỏ bên dưới mục lục (ví dụ "Một hồ sơ tốt, nhiều cơ hội hơn", "Bạn cần hỗ trợ?") */
  children?: ReactNode
  className?: string
}

/**
 * Mục lục bên trái trang Hướng dẫn / Chính sách / Điều khoản.
 * Tự đánh dấu mục đang đọc khi cuộn trang.
 */
export default function GuideNaviPanel({
  title = 'Nội dung',
  items,
  children,
  className = '',
}: GuideNaviPanelProps) {
  const [active, setActive] = useState(items[0]?.id ?? '')

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[]
    if (els.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-80px 0px -60% 0px' },
    )
    els.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [items])

  return (
    <aside className={`flex flex-col gap-4 lg:sticky lg:top-24 ${className}`}>
      <nav aria-label={title} className="rounded-card bg-white p-4 shadow-card">
        <p className="mb-2 px-2 text-caption font-semibold tracking-wide text-text-strong uppercase">
          {title}
        </p>
        <ol className="flex flex-col gap-0.5">
          {items.map((item, index) => {
            const isActive = item.id === active
            return (
              <li key={item.id}>
                <Link
                  href={`#${item.id}`}
                  onClick={() => setActive(item.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-small transition-colors ${
                    isActive
                      ? 'bg-brand-soft font-semibold text-brand'
                      : 'text-text-2 hover:bg-surface-2 hover:text-brand'
                  }`}
                >
                  <span className={`text-caption font-semibold ${isActive ? 'text-brand' : 'text-muted'}`}>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ol>
      </nav>
      {children}
    </aside>
  )
}
