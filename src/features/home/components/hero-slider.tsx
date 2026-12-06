'use client'

import { useEffect, useState } from 'react'
import { HERO_SLIDES } from '@/constants/home'

const INTERVAL = 4000

/** Khung ảnh chạy ở hero: tự chuyển ảnh, tới ảnh cuối thì quay lại ảnh đầu. Bấm chấm để chuyển. */
export default function HeroSlider() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setIndex((i) => (i + 1) % HERO_SLIDES.length), INTERVAL)
    return () => clearInterval(id)
  }, [paused])

  return (
    <div
      className="relative h-full min-h-[240px] overflow-hidden rounded-card border border-brand/40 bg-brand-softer"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
    >
      {HERO_SLIDES.map((s, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={s.src}
          src={s.src}
          alt={s.alt}
          aria-hidden={i !== index}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${i === index ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}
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
            aria-label={`Ảnh ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`h-1.5 rounded-pill transition-all duration-300 ${i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/60 hover:bg-white/80'}`}
          />
        ))}
      </div>
    </div>
  )
}
