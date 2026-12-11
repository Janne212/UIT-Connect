'use client'

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

/**
 * U-35: khối hiện dần khi cuộn tới (kiểu trang Apple): mờ, thấp hơn một chút rồi trồi lên (CSS ở globals.css,
 * [data-reveal]). Hiện một lần rồi thôi. `delay` (ms) để các khối cạnh nhau hiện lần lượt.
 * Chỉ ẩn khi có html[data-motion]: chưa chạy JavaScript hoặc người dùng bật "giảm chuyển động" thì hiện đủ ngay.
 */
export default function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const show = () => el.setAttribute('data-shown', '')
    if (!document.documentElement.dataset.motion || typeof IntersectionObserver === 'undefined') {
      show()
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          show()
          io.disconnect()
        }
      },
      // hiện khi khối đã vào màn hình một đoạn (không hiện ngay ở mép dưới)
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      data-reveal=""
      className={className}
      style={delay ? ({ '--reveal-delay': `${delay}ms` } as CSSProperties) : undefined}
    >
      {children}
    </div>
  )
}
