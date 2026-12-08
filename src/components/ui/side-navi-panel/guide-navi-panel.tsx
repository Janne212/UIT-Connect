'use client'

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { LayoutGroup, motion, type Transition } from 'framer-motion'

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

// U-36: cùng lò xo với thanh tab ở header (tabbar.tsx) để hai nơi trượt giống nhau
const SLIDE: Transition = { type: 'spring', stiffness: 420, damping: 36, mass: 0.85 }

/** Vào chậm, ra chậm (easeInOutCubic): cuộn tới mục gần */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
/** Ra chậm (easeOutCubic): đoạn lướt nốt sau khi bài viết mờ đi, nhanh lúc còn mờ, chậm dần khi hiện rõ */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

/** Tiêu đề mục dừng cách mép trên màn hình: chiều cao header dính + 20 px */
function topOffset() {
  return (document.querySelector('header')?.offsetHeight ?? 0) + 20
}

/** Đặt vị trí cuộn ngay (không theo `scroll-behavior` của CSS, nếu có) */
const jump = (top: number) => window.scrollTo({ top, behavior: 'instant' })

/**
 * U-36: cuộn mượt tới một mục. Quãng gần (tối đa 1,5 màn hình): lướt 0,42–0,72 giây tùy quãng đường. Quãng xa (thường
 * là khi bỏ qua ít nhất một mục): bài viết mờ đi, nhảy tới gần mục rồi lướt nốt đoạn cuối trong lúc hiện lại, thay vì
 * cuộn vút qua nhiều màn hình chữ. Người dùng lăn chuột / chạm / bấm phím thì dừng ngay.
 * `done(true)` = bị người dùng ngắt. Trả về hàm dừng (không gọi `done`).
 */
function glideTo(target: HTMLElement, done: (interrupted: boolean) => void): () => void {
  const maxY = document.documentElement.scrollHeight - window.innerHeight
  const to = Math.max(0, Math.min(maxY, target.getBoundingClientRect().top + window.scrollY - topOffset()))
  const from = window.scrollY
  const dist = Math.abs(to - from)
  if (dist < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    jump(to)
    done(false)
    return () => {}
  }

  let raf = 0
  let stopped = false
  const anims: Animation[] = []
  const stop = () => {
    if (stopped) return false
    stopped = true
    cancelAnimationFrame(raf)
    anims.forEach((a) => a.cancel())
    window.removeEventListener('wheel', interrupt)
    window.removeEventListener('touchstart', interrupt)
    window.removeEventListener('keydown', interrupt)
    return true
  }
  function interrupt() {
    if (stop()) done(true)
  }
  window.addEventListener('wheel', interrupt, { passive: true })
  window.addEventListener('touchstart', interrupt, { passive: true })
  window.addEventListener('keydown', interrupt)

  const glide = (start: number, duration: number, curve: (t: number) => number) => {
    const t0 = performance.now()
    const step = (now: number) => {
      if (stopped) return
      const p = Math.min(1, (now - t0) / duration)
      jump(start + (to - start) * curve(p))
      if (p < 1) raf = requestAnimationFrame(step)
      else if (stop()) done(false)
    }
    raf = requestAnimationFrame(step)
  }

  const article = target.closest('article')
  const vh = window.innerHeight
  if (dist > vh * 1.5 && article && typeof article.animate === 'function') {
    const out = article.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 180,
      easing: 'cubic-bezier(0.4, 0, 0.9, 0.6)',
      fill: 'forwards',
    })
    anims.push(out)
    out.onfinish = () => {
      if (stopped) return
      const start = to - Math.sign(to - from) * vh * 0.4
      jump(start)
      anims.push(
        article.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 480,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        }),
      )
      glide(start, 600, easeOut)
    }
  } else {
    glide(from, Math.min(720, Math.max(420, 300 + dist * 0.25)), easeInOut)
  }
  return stop
}

/**
 * Mục lục bên trái trang Hướng dẫn / Chính sách / Điều khoản. Tự đánh dấu mục đang đọc khi cuộn trang.
 * U-36: nền của mục là MỘT phần tử trượt giữa các mục như thanh tab ở header: theo chuột / focus, rời chuột thì về
 * mục đang đọc. Bấm một mục thì trang cuộn mượt tới đó (glideTo) và nền trượt thẳng tới mục đó, không nhảy qua từng
 * mục ở giữa (trong lúc cuộn theo lệnh bấm, phần dò mục đang đọc tạm nghỉ).
 */
export default function GuideNaviPanel({
  title = 'Nội dung',
  items,
  children,
  className = '',
}: GuideNaviPanelProps) {
  const groupId = useId()
  const [active, setActive] = useState(items[0]?.id ?? '')
  const [hovered, setHovered] = useState<string | null>(null)
  // Đang cuộn theo lệnh bấm: không cho phần dò mục ghi đè mục vừa bấm
  const locked = useRef(false)
  const stopGlide = useRef<(() => void) | null>(null)
  const unlockTimer = useRef(0)
  /** Dò lại mục đang đọc theo vị trí cuộn hiện tại (gán trong effect bên dưới) */
  const resync = useRef<() => void>(() => {})

  // Mục đang đọc = mục cuối cùng có tiêu đề đã qua "vạch đọc" (dưới header ~20% màn hình); cuộn hết trang = mục cuối
  useEffect(() => {
    const sections = items.map((i) => document.getElementById(i.id)).filter((el): el is HTMLElement => !!el)
    if (sections.length === 0) return
    let frame = 0
    const update = () => {
      frame = 0
      if (locked.current) return
      const line = topOffset() + window.innerHeight * 0.2
      let current = sections[0].id
      for (const s of sections) if (s.getBoundingClientRect().top <= line) current = s.id
      const doc = document.documentElement
      if (window.scrollY > 0 && window.innerHeight + window.scrollY >= doc.scrollHeight - 4) {
        current = sections[sections.length - 1].id
      }
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    resync.current = onScroll
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [items])

  useEffect(
    () => () => {
      stopGlide.current?.()
      window.clearTimeout(unlockTimer.current)
    },
    [],
  )

  const go = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const target = document.getElementById(id)
    if (!target) return
    e.preventDefault()
    setActive(id)
    window.history.replaceState(window.history.state, '', `#${id}`)
    stopGlide.current?.()
    window.clearTimeout(unlockTimer.current)
    locked.current = true
    stopGlide.current = glideTo(target, (interrupted) => {
      stopGlide.current = null
      if (interrupted) {
        // người dùng tự cuộn giữa chừng: dò lại mục theo vị trí thật ngay
        locked.current = false
        resync.current()
        return
      }
      // tới nơi: giữ mục vừa bấm; chờ sự kiện cuộn cuối cùng qua hết rồi mới cho dò lại khi người dùng cuộn
      unlockTimer.current = window.setTimeout(() => {
        locked.current = false
      }, 150)
    })
  }

  const lit = hovered ?? active

  return (
    <aside className={`flex flex-col gap-4 lg:sticky lg:top-[calc(var(--header-h)+24px)] ${className}`}>
      <nav aria-label={title} className="rounded-card bg-white p-4 shadow-card">
        <p className="mb-2 px-2 text-caption font-semibold tracking-wide text-text-strong uppercase">
          {title}
        </p>
        <LayoutGroup id={groupId}>
          <ol className="flex flex-col gap-0.5" onMouseLeave={() => setHovered(null)}>
            {items.map((item, index) => {
              const isActive = item.id === active
              const isLit = item.id === lit
              return (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => go(e, item.id)}
                    onMouseEnter={() => setHovered(item.id)}
                    onFocus={() => setHovered(item.id)}
                    onBlur={() => setHovered(null)}
                    aria-current={isActive ? 'location' : undefined}
                    className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-small transition-colors duration-200 ${
                      isActive || isLit ? 'text-brand' : 'text-text-2'
                    }`}
                  >
                    {isLit && (
                      <motion.span
                        layoutId="doc-nav-pill"
                        transition={SLIDE}
                        aria-hidden
                        className={`absolute inset-0 rounded-lg transition-colors duration-200 ${
                          isActive ? 'bg-brand-soft' : 'bg-brand-soft/60'
                        }`}
                      />
                    )}
                    <span
                      className={`relative z-[1] text-caption font-semibold transition-colors duration-200 ${
                        isActive || isLit ? 'text-brand' : 'text-muted'
                      }`}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    {/* Chữ đậm vô hình giữ chỗ: mục đang đọc in đậm mà không làm dòng xuống hàng khác */}
                    <span className="relative z-[1] grid">
                      <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">
                        {item.label}
                      </span>
                      <span className={`col-start-1 row-start-1 ${isActive ? 'font-semibold' : ''}`}>
                        {item.label}
                      </span>
                    </span>
                  </a>
                </li>
              )
            })}
          </ol>
        </LayoutGroup>
      </nav>
      {children}
    </aside>
  )
}
