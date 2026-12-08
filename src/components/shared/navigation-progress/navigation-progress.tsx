'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

type Phase = 'idle' | 'loading' | 'finishing'

/** Chỉ hiện thanh khi trang mới chưa có sau chừng này (chuyển trang nhanh thì không nháy thanh) */
const SHOW_AFTER = 120
/** Thanh tự ẩn nếu vì lý do nào đó trang không đổi (an toàn) */
const GIVE_UP_AFTER = 10000

/**
 * U-35: thanh tiến trình mảnh ở mép trên khi bấm link sang trang khác (trước đây trang chưa tải xong thì bấm vào
 * không thấy phản hồi gì). Bắt mọi lần bấm link nội bộ (kể cả <Link> của Next), chạy dần tới ~85%; khi đường dẫn
 * đổi (trang mới đã hiện) thì chạy nốt 100% rồi mờ đi. Bỏ qua: mở tab mới, link ngoài, tải tệp, link chỉ đổi query
 * hoặc #… trong cùng trang.
 */
export default function NavigationProgress() {
  const pathname = usePathname()
  const [phase, setPhase] = useState<Phase>('idle')
  const timers = useRef<number[]>([])

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id))
    timers.current = []
  }

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a')
      if (!a || !a.href || a.hasAttribute('download')) return
      if (a.target && a.target !== '_self') return
      const url = new URL(a.href, window.location.href)
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return
      clearTimers()
      timers.current.push(window.setTimeout(() => setPhase('loading'), SHOW_AFTER))
      timers.current.push(window.setTimeout(() => setPhase('idle'), GIVE_UP_AFTER))
    }
    // pha bắt (capture): chạy trước khi <Link> chặn sự kiện để tự chuyển trang
    window.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('click', onClick, true)
      clearTimers()
    }
  }, [])

  useEffect(() => {
    clearTimers()
    setPhase((p) => (p === 'loading' ? 'finishing' : 'idle'))
    const id = window.setTimeout(() => setPhase('idle'), 500)
    timers.current.push(id)
  }, [pathname])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-0.5">
      <div
        className={`h-full origin-left bg-brand shadow-[0_0_10px_var(--color-brand)] ${
          phase === 'loading'
            ? 'scale-x-[0.85] opacity-100 transition-[scale] duration-[8000ms] ease-[cubic-bezier(0.08,0.8,0.2,1)]'
            : phase === 'finishing'
              ? 'scale-x-100 opacity-0 transition-[scale,opacity] duration-[200ms,400ms] delay-[0ms,150ms] ease-smooth'
              : 'scale-x-0 opacity-0'
        }`}
      />
    </div>
  )
}
