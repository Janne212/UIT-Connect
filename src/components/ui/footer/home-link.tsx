'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

/**
 * U-74: logo ở footer là link về đầu trang chủ. Đang ở trang chủ thì cuộn mượt lên đầu (Link tới chính trang đang xem
 * không cuộn); bật "giảm chuyển động" thì nhảy thẳng lên đầu.
 */
export default function FooterHomeLink({ label, children }: { label: string; children: ReactNode }) {
  const pathname = usePathname()
  return (
    <Link
      href="/"
      aria-label={`${label} - Trang chủ`}
      className="inline-flex self-start rounded-control outline-offset-4"
      onClick={(e) => {
        if (pathname !== '/' || e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
        if (window.location.hash) window.history.replaceState(null, '', '/')
      }}
    >
      {children}
    </Link>
  )
}
