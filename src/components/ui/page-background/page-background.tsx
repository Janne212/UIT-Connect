'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * PageBackground - nền mesh + vòng tròn đồng tâm của UIT Connect.
 * Tái tạo đúng công thức shader "Soft mesh and rings" trong Figma
 * (các màn hình đều dùng chung một bộ thông số, nên đã đặt làm mặc định).
 *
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
    spacing: number // % cạnh ngắn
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
    spacing: 15,
    count: 12,
  },
}

interface Props {
  className?: string
  children?: ReactNode
  /** Ghi đè một phần thông số nếu cần (mặc định giống Figma) */
  config?: Partial<PageBackgroundConfig>
  /** Tắt các vòng tròn nếu không cần */
  showRings?: boolean
}

export default function PageBackground({ className = '', children, config, showRings = true }: Props) {
  const cfg: PageBackgroundConfig = { ...FIGMA_BACKGROUND, ...config }
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  // Kích thước màn hình (vẽ lại khi đổi cỡ cửa sổ)
  useEffect(() => {
    const update = () => setSize({ w: document.documentElement.clientWidth, h: window.innerHeight })
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  // Vẽ lớp mesh theo từng điểm ảnh (cùng công thức với shader), độ phân giải thấp vì nền rất mờ
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || size.w === 0 || size.h === 0) return
    const scale = Math.min(1, 480 / size.w)
    const cw = Math.max(1, Math.round(size.w * scale))
    const ch = Math.max(1, Math.round(size.h * scale))
    canvas.width = cw
    canvas.height = ch
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const shortSide = Math.min(size.w, size.h)
    const img = ctx.createImageData(cw, ch)
    const data = img.data

    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const px = ((x + 0.5) / cw) * size.w // toạ độ thật (px)
        const py = ((y + 0.5) / ch) * size.h

        let sumW = 0
        let keep = 1 // tích (1 - w)
        let r = 0
        let g = 0
        let b = 0
        for (const p of cfg.patches) {
          const dx = px - (p.x / 100) * size.w
          const dy = py - (p.y / 100) * size.h
          const R = (p.radius / 100) * shortSide
          const d = Math.sqrt(dx * dx + dy * dy) / Math.max(R, 0.001)
          const w = Math.min(1, Math.max(0, p.intensity)) * Math.exp(-2.4 * d * d)
          sumW += w
          keep *= 1 - w
          r += p.color[0] * w
          g += p.color[1] * w
          b += p.color[2] * w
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h, JSON.stringify(cfg.base), JSON.stringify(cfg.patches)])

  const ring = cfg.ring
  const shortSide = Math.min(size.w, size.h)
  const rings =
    showRings && ring.show
      ? Array.from(
          { length: ring.count },
          (_, i) => ((ring.innerRadius + i * ring.spacing) / 100) * shortSide,
        )
      : []
  const [rr, rg, rb] = ring.color.map((v) => Math.round(v * 255))

  return (
    <div className={`relative bg-[#f4f7ff] ${className}`}>
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 h-lvh w-full" />
      {rings.length > 0 && (
        <svg aria-hidden width={size.w} height={size.h} className="pointer-events-none fixed inset-0">
          {rings.map((r, i) => (
            <circle
              key={i}
              cx={(ring.centerX / 100) * size.w}
              cy={(ring.centerY / 100) * size.h}
              r={r}
              fill="none"
              stroke={`rgb(${rr}, ${rg}, ${rb})`}
              strokeOpacity={ring.opacity}
              strokeWidth={ring.thickness}
            />
          ))}
        </svg>
      )}
      <div className="relative">{children}</div>
    </div>
  )
}
