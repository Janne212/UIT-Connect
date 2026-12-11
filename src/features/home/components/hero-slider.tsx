'use client'

import { useEffect, useRef, useState } from 'react'
import Icon from '@/components/ui/icon/icon'
import { HERO_SLIDES } from '@/constants/home'
import { useSwipe } from '@/hooks/use-drag'
import { checkImage } from '@/lib/image'

const INTERVAL = 4000

/**
 * Khung ảnh chạy ở hero: tự chuyển ảnh, tới ảnh cuối thì quay lại ảnh đầu. Bấm chấm để chuyển.
 * U-25: 5 ảnh; nút mũi tên trong khung tròn ở hai bên để xem ảnh trước / sau (vòng tròn: trước ảnh đầu là ảnh cuối).
 * Bấm tay thì đếm lại thời gian tự chạy từ đầu. Rê chuột / Tab vào khung thì tạm dừng để xem kỹ.
 * U-32: mũi tên nhỏ và nhẹ hơn (32 px, nền trong mờ, bóng mảnh); rê chuột vào khung thì mới rõ hẳn.
 * U-48: vuốt hoặc giữ chuột kéo ngang để xem ảnh trước / sau (như bấm mũi tên).
 */
export default function HeroSlider() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  // Đổi mỗi lần bấm tay để đặt lại bộ đếm tự chạy
  const [manual, setManual] = useState(0)
  const count = HERO_SLIDES.length
  const frame = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setIndex((i) => (i + 1) % count), INTERVAL)
    return () => clearInterval(id)
  }, [paused, manual, count])

  const go = (next: number) => {
    setIndex(((next % count) + count) % count)
    setManual((n) => n + 1)
  }
  useSwipe(frame, (dir) => go(index + dir))

  const arrow = (dir: 1 | -1) => (
    <button
      type="button"
      onClick={() => go(index + dir)}
      aria-label={dir === 1 ? 'Ảnh sau' : 'Ảnh trước'}
      className={`absolute top-1/2 z-[1] grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/60 text-ink opacity-75 shadow-[0_2px_8px_rgb(15_23_42/0.16)] backdrop-blur-sm transition-[background-color,opacity,scale] duration-200 group-hover:opacity-100 hover:scale-105 hover:bg-white/90 focus-visible:opacity-100 active:scale-95 ${
        dir === 1 ? 'right-2.5' : 'left-2.5'
      }`}
    >
      <Icon name={dir === 1 ? 'chevron-right' : 'chevron-left'} size={16} strokeWidth={2.2} />
    </button>
  )

  return (
    <div
      ref={frame}
      className="group relative h-full min-h-[240px] cursor-grab touch-pan-y overflow-hidden rounded-card border border-brand/40 bg-brand-softer select-none data-dragging:cursor-grabbing"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Ảnh giới thiệu"
    >
      {HERO_SLIDES.map((s, i) => (
        <Slide key={s.src} src={s.src} alt={s.alt} active={i === index} />
      ))}
      {arrow(-1)}
      {arrow(1)}
      <div
        className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5"
        role="tablist"
        aria-label="Chọn ảnh"
      >
        {HERO_SLIDES.map((s, i) => (
          <button
            key={s.src}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Ảnh ${i + 1} / ${count}`}
            onClick={() => go(i)}
            className={`h-1.5 rounded-pill transition-all duration-300 ${i === index ? 'w-5 bg-on-brand' : 'w-1.5 bg-on-brand/60 hover:bg-on-brand/80'}`}
          />
        ))}
      </div>
    </div>
  )
}

/** Một ảnh của khung chạy. U-39: ảnh không tải được thì hiện biểu tượng + tên ảnh thay cho ảnh vỡ của trình duyệt. */
function Slide({ src, alt, active }: { src: string; alt: string; active: boolean }) {
  const ref = useRef<HTMLImageElement>(null)
  const [broken, setBroken] = useState(false)
  useEffect(() => {
    if (ref.current) return checkImage(ref.current, undefined, () => setBroken(true))
  }, [src])
  const motion = `absolute inset-0 h-full w-full transition-[opacity,scale] duration-700 ${
    active ? 'scale-100 opacity-100' : 'scale-105 opacity-0'
  }`
  if (broken) {
    return (
      <span
        role="img"
        aria-label={alt}
        aria-hidden={!active}
        className={`${motion} flex flex-col items-center justify-center gap-2 p-6 text-center text-text-3`}
      >
        <Icon name="image-off" size={28} />
        <span className="max-w-[80%] text-body font-semibold">{alt}</span>
      </span>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      aria-hidden={!active}
      onError={() => setBroken(true)}
      className={`${motion} object-cover`}
    />
  )
}
