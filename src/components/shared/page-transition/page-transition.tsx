'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'

/**
 * U-35: chuyển trang không còn cắt cứng: trang mới hiện dần và trồi lên nhẹ (0,5 giây).
 * Không dựng lại cây trang (không dùng key) nên không mất state; hiệu ứng chạy bằng Web Animations ngay sau khi
 * trang mới được gắn vào (useLayoutEffect, trước khi vẽ nên không nháy nội dung mới). Chỉ đổi query (?page=…) thì
 * không chạy. Lần tải trang đầu tiên không chạy.
 */
export default function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const ref = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    ref.current?.animate(
      [
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
  }, [pathname])

  return <div ref={ref}>{children}</div>
}
