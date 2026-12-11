'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'

/**
 * PageBackground - nền mesh của UIT Connect.
 * - Chế độ sáng: tái tạo đúng công thức shader "Soft mesh and rings" trong Figma (mesh + vòng tròn đồng tâm như mặt trời).
 * - Chế độ tối (U-18): mesh xanh đêm + mặt trăng khuyết + bầu trời sao lấp lánh.
 *
 * U-23 (góp ý giao diện đợt 3):
 * - Hai chế độ dùng chung một bộ vân: các vòng tròn cùng tâm, cùng bán kính, chỉ đổi màu (chuyển mượt), nên đổi chế độ
 *   vân nền không lệch. Mặt trời (sáng) và mặt trăng (tối) nằm đúng tâm các vòng: đổi chế độ thì mặt trời lặn xuống,
 *   trăng mọc lên. Tia sáng 4 cánh (sáng) và sao 4 cánh (tối) cũng cùng vị trí.
 * - Nền sáng có chuyển động nhẹ tương ứng với sao của nền tối: tia nắng xoay chậm, mây trôi, đốm sáng lơ lửng.
 * - Nền tối tối và dịu hơn màu thẻ (--color-white) để nội dung nổi lên. Sao nhấp nháy tại chỗ, các lớp sao trôi rất
 *   chậm, thỉnh thoảng có sao băng (trước đây sao bị kéo về góc trên trái do phóng to / thu nhỏ quanh gốc tọa độ).
 * - Người dùng bật "giảm chuyển động" của hệ điều hành thì nền đứng yên.
 * U-56: nền sáng thỉnh thoảng có chim bay nhẹ ngang qua (vỗ cánh, nhấp nhô), tương ứng sao băng của nền tối.
 *
 * Vẽ cả hai chế độ, ẩn / hiện bằng CSS theo <html data-theme> (không nhấp nháy khi tải trang). Lớp gốc có class
 * `theme-anim` để hiệu ứng chuyển chế độ của nền không bị class `theme-switching` (globals.css) ghi đè.
 * Nền vẽ theo kích thước MÀN HÌNH (không theo chiều cao trang) và đứng yên khi cuộn,
 * nên mọi trang có cùng độ dày, khoảng cách vân; đổi trang hay đổi form không bị nhảy.
 *
 * Cách dùng:
 *   <PageBackground className="min-h-screen">...nội dung trang...</PageBackground>
 */

type RGB = [number, number, number] // 0..1
type Patch = { x: number; y: number; radius: number; color: RGB; intensity: number }

export interface PageBackgroundConfig {
  base: RGB
  patches: Patch[]
  ring: {
    show: boolean
    color: RGB
    opacity: number
    thickness: number // px
    centerX: number // % chiều rộng
    centerY: number // % chiều cao
    innerRadius: number // % cạnh ngắn
    spacing: number // % cạnh ngắn: khoảng cách giữa vòng 1 và vòng 2
    /** U-69: mỗi khoảng sau rộng gấp bao nhiêu lần khoảng trước (1 = cách đều) */
    spacingGrowth?: number
    count: number
  }
}

// Thông số lấy nguyên từ Figma (màn Đăng nhập / Trang chủ / Danh sách...)
export const FIGMA_BACKGROUND: PageBackgroundConfig = {
  base: [0.9569, 0.9686, 1],
  patches: [
    { x: 2, y: 10, radius: 100, color: [0.8118, 0.8824, 1], intensity: 0.7 }, // xanh
    { x: 90, y: 5, radius: 70, color: [1, 0.8863, 0.7765], intensity: 0.78 }, // đào
    { x: 75, y: 50, radius: 50, color: [0.7725, 0.9647, 0.9137], intensity: 0.72 }, // bạc hà
  ],
  ring: {
    show: true,
    color: [0.56, 0.7, 0.9],
    opacity: 0.4,
    thickness: 0.65,
    centerX: 95,
    centerY: 23,
    innerRadius: 23,
    // U-69: Figma để cách đều 15; nay vòng trong khít hơn (9) và càng xa mặt trời càng giãn (mỗi khoảng +16%)
    spacing: 9,
    spacingGrowth: 1.16,
    count: 12,
  },
}

// Chế độ tối: cùng bố cục với nền sáng (đốm màu ở góc trái trên, góc phải trên, giữa phải), tông đêm.
// U-23: chỗ sáng nhất của mesh (khoảng #0d1432) vẫn tối hơn màu thẻ (#141e3c) để thẻ nổi lên, không bị chìm.
export const NIGHT_BACKGROUND: PageBackgroundConfig = {
  base: [0.024, 0.039, 0.09],
  patches: [
    { x: 2, y: 10, radius: 100, color: [0.08, 0.12, 0.3], intensity: 0.5 }, // xanh đêm
    { x: 90, y: 5, radius: 70, color: [0.17, 0.12, 0.3], intensity: 0.45 }, // tím quanh trăng
    { x: 75, y: 50, radius: 50, color: [0.04, 0.15, 0.19], intensity: 0.4 }, // xanh ngọc tối
  ],
  // U-23: vị trí, bán kính, khoảng cách các vòng lấy theo nền sáng; chỉ khác màu và độ mờ (xa tâm mờ dần như quầng trăng)
  ring: { ...FIGMA_BACKGROUND.ring, color: [0.7, 0.78, 1], opacity: 0.08 },
}

interface Props {
  className?: string
  children?: ReactNode
  /** Ghi đè một phần thông số của nền sáng nếu cần (mặc định giống Figma) */
  config?: Partial<PageBackgroundConfig>
  /** Tắt các vòng tròn nếu không cần */
  showRings?: boolean
}

const rgb = (c: RGB) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`

/** Lớp chỉ hiện ở chế độ sáng / tối. Ẩn hẳn (invisible) sau khi mờ đi để không tốn công vẽ chuyển động. */
const DAY_LAYER = 'absolute inset-0 transition-[opacity,visibility] duration-700 dark:invisible dark:opacity-0'
const NIGHT_LAYER =
  'absolute inset-0 invisible opacity-0 transition-[opacity,visibility] duration-700 dark:visible dark:opacity-100'

/** Vẽ lớp mesh theo từng điểm ảnh (cùng công thức với shader), độ phân giải thấp vì nền rất mờ */
function paintMesh(canvas: HTMLCanvasElement, cfg: PageBackgroundConfig, w: number, h: number) {
  const scale = Math.min(1, 480 / w)
  const cw = Math.max(1, Math.round(w * scale))
  const ch = Math.max(1, Math.round(h * scale))
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const shortSide = Math.min(w, h)
  const img = ctx.createImageData(cw, ch)
  const data = img.data

  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const px = ((x + 0.5) / cw) * w // toạ độ thật (px)
      const py = ((y + 0.5) / ch) * h

      let sumW = 0
      let keep = 1 // tích (1 - w)
      let r = 0
      let g = 0
      let b = 0
      for (const p of cfg.patches) {
        const dx = px - (p.x / 100) * w
        const dy = py - (p.y / 100) * h
        const R = (p.radius / 100) * shortSide
        const d = Math.sqrt(dx * dx + dy * dy) / Math.max(R, 0.001)
        const wt = Math.min(1, Math.max(0, p.intensity)) * Math.exp(-2.4 * d * d)
        sumW += wt
        keep *= 1 - wt
        r += p.color[0] * wt
        g += p.color[1] * wt
        b += p.color[2] * wt
      }
      const coverage = 1 - keep
      const inv = 1 / Math.max(1e-6, sumW)
      const i = (y * cw + x) * 4
      data[i] = Math.round((cfg.base[0] * (1 - coverage) + r * inv * coverage) * 255)
      data[i + 1] = Math.round((cfg.base[1] * (1 - coverage) + g * inv * coverage) * 255)
      data[i + 2] = Math.round((cfg.base[2] * (1 - coverage) + b * inv * coverage) * 255)
      data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}

/**
 * Tâm chung của các vòng tròn, mặt trời và mặt trăng (px), kèm bán kính mặt trời / trăng.
 * Màn hình hẹp thì thu tâm vào trong một chút để mặt trời / trăng không bị cắt ở mép phải.
 */
function skyCenter(ring: PageBackgroundConfig['ring'], w: number, h: number) {
  const shortSide = Math.min(w, h)
  const r = Math.min(44, Math.max(22, shortSide * 0.046))
  return { x: Math.min((ring.centerX / 100) * w, w - r - 16), y: (ring.centerY / 100) * h, r, shortSide }
}

/** Các vòng tròn đồng tâm: một bộ duy nhất cho cả hai chế độ, màu và độ mờ đổi theo chế độ (U-23) */
function Rings({
  day,
  night,
  x,
  y,
  shortSide,
}: {
  day: PageBackgroundConfig['ring']
  night: PageBackgroundConfig['ring']
  x: number
  y: number
  shortSide: number
}) {
  if (!day.show) return null
  // U-69: bán kính vòng i = bán kính trong + tổng các khoảng (khoảng sau giãn hơn khoảng trước)
  const growth = day.spacingGrowth ?? 1
  const radius = (i: number) => {
    let r = day.innerRadius
    for (let k = 0; k < i; k++) r += day.spacing * growth ** k
    return (r / 100) * shortSide
  }
  return (
    <g style={{ '--ring-day': rgb(day.color), '--ring-night': rgb(night.color) } as CSSProperties}>
      {Array.from({ length: day.count }, (_, i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={radius(i)}
          fill="none"
          strokeWidth={day.thickness}
          className="transition-[stroke,stroke-opacity] duration-700 [stroke-opacity:var(--a-day)] [stroke:var(--ring-day)] dark:[stroke-opacity:var(--a-night)] dark:[stroke:var(--ring-night)]"
          // các vòng xa mờ dần: nền tối như quầng trăng, nền sáng (U-69) như vân nắng loang ra từ mặt trời
          style={
            {
              '--a-day': day.opacity * (1 - i / day.count) ** 1.5,
              '--a-night': night.opacity * (1 - i / (day.count + 1)),
            } as CSSProperties
          }
        />
      ))}
    </g>
  )
}

/** Số giả ngẫu nhiên cố định (cùng một bầu trời mỗi lần mở trang) */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Sao 4 cánh (tối) / tia sáng 4 cánh (sáng): cùng vị trí ở hai chế độ (tỉ lệ theo màn hình) */
const SPARKLES = [
  { x: 0.12, y: 0.16, size: 5, delay: 0.4 },
  { x: 0.42, y: 0.08, size: 4, delay: 2.1 },
  { x: 0.7, y: 0.34, size: 3.5, delay: 3.3 },
  { x: 0.94, y: 0.52, size: 4.5, delay: 1.2 },
  { x: 0.27, y: 0.62, size: 3.5, delay: 4.4 },
]

function Sparkle({ x, y, size, delay, color }: { x: number; y: number; size: number; delay: number; color: string }) {
  const s = size
  return (
    <path
      d={`M${x} ${y - s} C${x + s * 0.12} ${y - s * 0.12} ${x + s * 0.12} ${y - s * 0.12} ${x + s} ${y} C${x + s * 0.12} ${y + s * 0.12} ${x + s * 0.12} ${y + s * 0.12} ${x} ${y + s} C${x - s * 0.12} ${y + s * 0.12} ${x - s * 0.12} ${y + s * 0.12} ${x - s} ${y} C${x - s * 0.12} ${y - s * 0.12} ${x - s * 0.12} ${y - s * 0.12} ${x} ${y - s}Z`}
      fill={color}
      className="animate-sparkle motion-reduce:animate-none"
      style={{ animationDelay: `${delay}s`, transformOrigin: `${x}px ${y}px` }}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Nền tối: sao, sao 4 cánh, sao băng                                  */
/* ------------------------------------------------------------------ */

type Star = { x: number; y: number; r: number; o: number; layer: number; twinkle: boolean; delay: number; duration: number }

function makeStars(count: number): Star[] {
  const rand = seeded(20261208)
  return Array.from({ length: count }, () => {
    const big = rand() > 0.9
    return {
      x: rand() * 100,
      // dày hơn ở nửa trên màn hình như bầu trời
      y: Math.pow(rand(), 1.35) * 100,
      r: big ? 1 + rand() * 0.6 : 0.4 + rand() * 0.55,
      o: big ? 0.6 + rand() * 0.25 : 0.18 + rand() * 0.4,
      // lớp gần (sao to) trôi nhanh hơn lớp xa: cảm giác chiều sâu
      layer: big ? 2 : rand() > 0.5 ? 1 : 0,
      twinkle: rand() > 0.55,
      delay: rand() * 6,
      duration: 2.8 + rand() * 3.6,
    }
  })
}

/** Độ trôi của từng lớp sao (lớp 0 đứng yên) */
const STAR_DRIFT: (CSSProperties | undefined)[] = [
  undefined,
  { '--dx': '10px', '--dy': '-6px', animationDuration: '34s' } as CSSProperties,
  { '--dx': '-16px', '--dy': '9px', animationDuration: '26s', animationDelay: '-9s' } as CSSProperties,
]

function Meteor({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <g
      className="animate-meteor opacity-0 motion-reduce:hidden"
      style={{ animationDelay: `${delay}s`, '--mx': '-280px', '--my': '140px' } as CSSProperties}
    >
      <line x1={x} y1={y} x2={x + 76} y2={y - 38} stroke="url(#uc-meteor)" strokeWidth={1.4} strokeLinecap="round" />
    </g>
  )
}

function NightSky({ w, h }: { w: number; h: number }) {
  const stars = useMemo(() => makeStars(120), [])
  return (
    <svg width={w} height={h} className={NIGHT_LAYER}>
      <defs>
        <linearGradient id="uc-meteor" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#f3f6ff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#f3f6ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2].map((layer) => (
        <g
          key={layer}
          className={layer ? 'animate-sky-drift motion-reduce:animate-none' : undefined}
          style={STAR_DRIFT[layer]}
        >
          {stars
            .filter((s) => s.layer === layer)
            .map((s, i) => (
              <circle
                key={i}
                cx={(s.x / 100) * w}
                cy={(s.y / 100) * h}
                r={s.r}
                fill="#e8edff"
                opacity={s.o}
                className={s.twinkle ? 'animate-twinkle motion-reduce:animate-none' : undefined}
                style={
                  s.twinkle
                    ? ({ '--o': s.o, animationDelay: `-${s.delay}s`, animationDuration: `${s.duration}s` } as CSSProperties)
                    : undefined
                }
              />
            ))}
        </g>
      ))}
      {SPARKLES.map((s, i) => (
        <Sparkle key={i} x={s.x * w} y={s.y * h} size={s.size} delay={s.delay} color="#e9eeff" />
      ))}
      <Meteor x={w * 0.8} y={h * 0.07} delay={4} />
      <Meteor x={w * 0.36} y={h * 0.05} delay={12.5} />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Nền sáng: đốm sáng lơ lửng, tia sáng 4 cánh, mây                     */
/* ------------------------------------------------------------------ */

const MOTE_COLORS = ['255 196 105', '255 168 128', '104 212 182', '126 166 255'] // vàng nắng, đào, bạc hà, xanh trời

function makeMotes(count: number) {
  const rand = seeded(1207)
  return Array.from({ length: count }, () => {
    const big = rand() > 0.8
    return {
      x: rand() * 100,
      y: rand() * 100,
      size: big ? 18 + rand() * 16 : 5 + rand() * 6,
      alpha: big ? 0.14 + rand() * 0.1 : 0.4 + rand() * 0.3,
      color: MOTE_COLORS[Math.floor(rand() * MOTE_COLORS.length)],
      dx: (rand() - 0.5) * 24,
      dy: -(10 + rand() * 16),
      delay: rand() * 16,
      duration: 11 + rand() * 9,
    }
  })
}

function Daylight({ w, h }: { w: number; h: number }) {
  const motes = useMemo(() => makeMotes(26), [])
  return (
    <div className={DAY_LAYER}>
      {motes.map((m, i) => (
        <span
          key={i}
          className="absolute animate-mote rounded-full motion-reduce:animate-none"
          style={
            {
              left: `${m.x}%`,
              top: `${m.y}%`,
              width: m.size,
              height: m.size,
              background: `radial-gradient(circle, rgb(${m.color} / ${m.alpha}) 0%, rgb(${m.color} / 0) 70%)`,
              animationDelay: `-${m.delay}s`,
              animationDuration: `${m.duration}s`,
              '--dx': `${m.dx}px`,
              '--dy': `${m.dy}px`,
            } as CSSProperties
          }
        />
      ))}
      <svg width={w} height={h} className="absolute inset-0">
        {SPARKLES.map((s, i) => (
          <Sparkle key={i} x={s.x * w} y={s.y * h} size={s.size} delay={s.delay} color="#f2b544" />
        ))}
      </svg>
    </div>
  )
}

/** Mây trôi qua lại rất chậm (nằm trên mặt trời: thỉnh thoảng che một góc) */
// Đặt ở lề trái / phải và hàng tiêu đề để không đè lên chữ; phần lớn nấp sau thẻ (tạo chiều sâu)
const CLOUDS = [
  { x: -5, y: 22, width: 210, opacity: 0.75, shift: 70, duration: 52, delay: 10 },
  { x: 52, y: 8, width: 130, opacity: 0.6, shift: -50, duration: 60, delay: 25 },
  { x: 80, y: 29, width: 170, opacity: 0.75, shift: -70, duration: 44, delay: 5 },
  { x: 88, y: 70, width: 150, opacity: 0.6, shift: -80, duration: 64, delay: 30 },
  { x: -3, y: 84, width: 140, opacity: 0.55, shift: 90, duration: 70, delay: 18 },
]

function Clouds() {
  return (
    <div className={DAY_LAYER}>
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="uc-cloud" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="84">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.65" stopColor="#fbfcff" />
            <stop offset="1" stopColor="#e3ebfb" />
          </linearGradient>
        </defs>
      </svg>
      {CLOUDS.map((c, i) => (
        <span
          key={i}
          className="absolute block animate-cloud motion-reduce:animate-none"
          style={
            {
              left: `${c.x}%`,
              top: `${c.y}%`,
              width: `clamp(90px, ${((c.width / 1440) * 100).toFixed(2)}vw, ${c.width}px)`,
              opacity: c.opacity,
              filter: 'drop-shadow(0 10px 18px rgb(29 78 216 / 0.07))',
              animationDuration: `${c.duration}s`,
              animationDelay: `-${c.delay}s`,
              '--shift': `${c.shift}px`,
            } as CSSProperties
          }
        >
          <svg viewBox="0 0 200 92" className="block h-auto w-full overflow-visible">
            <g fill="url(#uc-cloud)">
              <circle cx="62" cy="54" r="28" />
              <circle cx="102" cy="40" r="36" />
              <circle cx="142" cy="54" r="26" />
              <circle cx="168" cy="66" r="17" />
              <circle cx="34" cy="66" r="17" />
              <rect x="34" y="56" width="134" height="27" rx="13.5" />
            </g>
          </svg>
        </span>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Nền sáng: chim bay ngang qua (U-56)                                  */
/* ------------------------------------------------------------------ */

/**
 * Mỗi lượt bay: điểm xuất phát (% màn hình), quãng bay (--fx, --fy), độ trễ trong chu kỳ 46 giây (animate-bird-fly: bay
 * khoảng 15 giây rồi ẩn), và các con trong đàn (lệch px so với con đầu, cỡ). Hai lượt so le nhau như hai sao băng.
 */
const FLIGHTS = [
  {
    x: -4,
    y: 15,
    fx: '58vw',
    fy: '-46px',
    delay: 6,
    flock: [
      { dx: 0, dy: 0, size: 22 },
      { dx: -28, dy: 12, size: 17 },
      { dx: -52, dy: -3, size: 15 },
    ],
  },
  {
    x: 98,
    y: 9,
    fx: '-46vw',
    fy: '34px',
    delay: 29,
    flock: [
      { dx: 0, dy: 0, size: 20 },
      { dx: 26, dy: 10, size: 15 },
    ],
  },
]

function Birds() {
  return (
    <div className={DAY_LAYER}>
      {FLIGHTS.map((f, i) => (
        <span
          key={i}
          className="absolute block animate-bird-fly opacity-0 motion-reduce:hidden"
          style={
            { left: `${f.x}%`, top: `${f.y}%`, animationDelay: `${f.delay}s`, '--fx': f.fx, '--fy': f.fy } as CSSProperties
          }
        >
          {f.flock.map((b, k) => (
            <span
              key={k}
              className="absolute block animate-bird-bob"
              style={{ left: b.dx, top: b.dy, animationDelay: `-${k * 1.3}s` }}
            >
              {/* hai cánh cong như chữ "m" mảnh; vỗ cánh = co giãn theo chiều dọc, mỗi con lệch nhịp một chút */}
              <svg
                width={b.size}
                height={b.size * 0.5}
                viewBox="0 0 24 12"
                className="block animate-bird-flap overflow-visible"
                style={{ animationDelay: `-${k * 0.35}s`, animationDuration: `${0.85 + k * 0.12}s` }}
              >
                <path
                  d="M1 7 Q6.5 1 12 7.5 Q17.5 1 23 7"
                  fill="none"
                  stroke="#4a5f86"
                  strokeOpacity={0.62}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          ))}
        </span>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Mặt trời (sáng) / mặt trăng (tối) ở tâm các vòng tròn               */
/* ------------------------------------------------------------------ */

function SunAndMoon({ x, y, r }: { x: number; y: number; r: number }) {
  const glow = r * 4
  const glowBox = { left: -glow, top: -glow, width: glow * 2, height: glow * 2 }
  return (
    <div className="absolute" style={{ left: x, top: y }}>
      {/* Mặt trời: lặn xuống khi chuyển sang chế độ tối */}
      <div className="absolute top-0 left-0 transition-[opacity,translate,scale] duration-700 ease-in-out dark:translate-y-10 dark:scale-75 dark:opacity-0">
        <span
          className="absolute animate-sun-glow rounded-full motion-reduce:animate-none"
          style={{
            ...glowBox,
            background:
              'radial-gradient(circle, rgb(255 214 150 / 0.42) 0%, rgb(255 226 180 / 0.16) 35%, rgb(255 230 195 / 0) 68%)',
          }}
        />
        <svg
          className="absolute animate-sun-rays motion-reduce:animate-none"
          width={r * 5}
          height={r * 5}
          viewBox="-50 -50 100 100"
          style={{ left: -r * 2.5, top: -r * 2.5 }}
        >
          <defs>
            <linearGradient id="uc-sun-ray" gradientUnits="userSpaceOnUse" x1="26" y1="0" x2="46" y2="0">
              <stop offset="0" stopColor="#ffcd78" stopOpacity="0.42" />
              <stop offset="1" stopColor="#ffcd78" stopOpacity="0" />
            </linearGradient>
          </defs>
          {Array.from({ length: 12 }, (_, k) => {
            const long = k % 2 === 0
            const hw = long ? 2.6 : 2
            return (
              <path
                key={k}
                d={`M26 ${-hw} L${long ? 43 : 36} 0 L26 ${hw} Z`}
                fill="url(#uc-sun-ray)"
                transform={`rotate(${k * 30})`}
              />
            )
          })}
        </svg>
        <svg
          className="absolute overflow-visible"
          width={r * 2}
          height={r * 2}
          viewBox="-20 -20 40 40"
          style={{ left: -r, top: -r }}
        >
          <defs>
            <radialGradient id="uc-sun-face" cx="40%" cy="36%" r="70%">
              <stop offset="0" stopColor="#fffaf0" />
              <stop offset="0.6" stopColor="#ffe6a6" />
              <stop offset="1" stopColor="#ffd086" />
            </radialGradient>
          </defs>
          <circle r="23.5" fill="#ffdc96" opacity="0.2" />
          <circle r="20" fill="url(#uc-sun-face)" />
        </svg>
      </div>

      {/* Mặt trăng khuyết + quầng sáng: mọc lên khi chuyển sang chế độ tối */}
      <div className="absolute top-0 left-0 translate-y-10 scale-75 opacity-0 transition-[opacity,translate,scale] duration-700 ease-in-out dark:translate-y-0 dark:scale-100 dark:opacity-100">
        <span
          className="absolute rounded-full"
          style={{
            ...glowBox,
            background:
              'radial-gradient(circle, rgb(223 230 255 / 0.16) 0%, rgb(159 179 255 / 0.06) 40%, rgb(159 179 255 / 0) 68%)',
          }}
        />
        <svg className="absolute" width={r * 2} height={r * 2} viewBox="-20 -20 40 40" style={{ left: -r, top: -r }}>
          <defs>
            <radialGradient id="uc-moon-face" cx="35%" cy="35%" r="75%">
              <stop offset="0%" stopColor="#fffdf3" />
              <stop offset="100%" stopColor="#e3e2d2" />
            </radialGradient>
            <mask id="uc-moon-crescent">
              <rect x="-20" y="-20" width="40" height="40" fill="white" />
              <circle cx="10" cy="-6.4" r="18.4" fill="black" />
            </mask>
          </defs>
          <circle r="20" fill="url(#uc-moon-face)" mask="url(#uc-moon-crescent)" />
        </svg>
      </div>
    </div>
  )
}

export default function PageBackground({ className = '', children, config, showRings = true }: Props) {
  const cfg: PageBackgroundConfig = { ...FIGMA_BACKGROUND, ...config }
  const dayRef = useRef<HTMLCanvasElement>(null)
  const nightRef = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  // Kích thước màn hình (vẽ lại khi đổi cỡ cửa sổ)
  useEffect(() => {
    const update = () => setSize({ w: document.documentElement.clientWidth, h: window.innerHeight })
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  useEffect(() => {
    if (size.w === 0 || size.h === 0) return
    if (dayRef.current) paintMesh(dayRef.current, cfg, size.w, size.h)
    if (nightRef.current) paintMesh(nightRef.current, NIGHT_BACKGROUND, size.w, size.h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h, JSON.stringify(cfg.base), JSON.stringify(cfg.patches)])

  const sky = size.w > 0 && size.h > 0 ? skyCenter(cfg.ring, size.w, size.h) : null

  return (
    <div className={`relative bg-page ${className}`}>
      <div aria-hidden className="theme-anim pointer-events-none fixed inset-0 overflow-hidden">
        <canvas ref={dayRef} className="absolute inset-0 h-lvh w-full transition-opacity duration-700 dark:opacity-0" />
        <canvas
          ref={nightRef}
          className="absolute inset-0 h-lvh w-full opacity-0 transition-opacity duration-700 dark:opacity-100"
        />
        {sky && (
          <>
            {showRings && (
              <svg width={size.w} height={size.h} className="absolute inset-0">
                <Rings day={cfg.ring} night={NIGHT_BACKGROUND.ring} x={sky.x} y={sky.y} shortSide={sky.shortSide} />
              </svg>
            )}
            <Daylight w={size.w} h={size.h} />
            <NightSky w={size.w} h={size.h} />
            <SunAndMoon x={sky.x} y={sky.y} r={sky.r} />
            {/* U-56: chim bay dưới lớp mây (đôi khi khuất sau mây) */}
            <Birds />
            <Clouds />
          </>
        )}
      </div>
      <div className="relative">{children}</div>
    </div>
  )
}
