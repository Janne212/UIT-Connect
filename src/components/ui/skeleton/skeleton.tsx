'use client'

import type { CSSProperties, ReactNode } from 'react'
import { useLoadingSignal } from '@/components/shared/network-status/network-status'

/**
 * U-39: khung chờ (skeleton). Khối giữ đúng chỗ nội dung sắp hiện, có vệt sáng chạy ngang lặp lại (utility `skeleton`
 * ở globals.css; người dùng bật "giảm chuyển động" thì đứng yên). Kích thước, bo góc đặt bằng className (mặc định bo
 * 6px). Chỉ để nhìn: trình đọc màn hình bỏ qua, vùng chứa (SkeletonRegion) báo "Đang tải…".
 */
export default function Skeleton({
  className = '',
  inline = false,
  style,
}: {
  className?: string
  /** Nằm trong dòng chữ (inline-block, căn giữa dòng) */
  inline?: boolean
  style?: CSSProperties
}) {
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`skeleton shrink-0 ${inline ? 'inline-block align-middle' : 'block'} ${
        /(^|\s)rounded/.test(className) ? '' : 'rounded-md'
      } ${className}`}
    />
  )
}

type TextSize = 'caption' | 'small' | 'body' | 'subtitle' | 'heading' | 'section' | 'title'

/** [chiều cao một dòng = line-height của cỡ chữ (globals.css), chiều cao thanh] */
const TEXT: Record<TextSize, [string, string]> = {
  caption: ['h-4', 'h-2.5'],
  small: ['h-[18px]', 'h-2.5'],
  body: ['h-5', 'h-3'],
  subtitle: ['h-[22px]', 'h-3.5'],
  heading: ['h-[26px]', 'h-4'],
  section: ['h-[30px]', 'h-5'],
  title: ['h-9', 'h-6'],
}

/**
 * Các dòng chữ giả. Mỗi dòng cao đúng line-height của cỡ chữ thật nên nội dung hiện ra không làm trang nhảy.
 * widths: độ rộng từng dòng (class Tailwind); mặc định các dòng đầy, dòng cuối ngắn hơn.
 */
export function SkeletonText({
  lines = 1,
  size = 'body',
  widths = [],
  className = '',
}: {
  lines?: number
  size?: TextSize
  widths?: string[]
  className?: string
}) {
  const [box, bar] = TEXT[size]
  return (
    <span aria-hidden="true" className={`block ${className}`}>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className={`flex items-center ${box}`}>
          <Skeleton
            className={`${bar} rounded-full ${widths[i] ?? (lines > 1 && i === lines - 1 ? 'w-3/5' : 'w-full')}`}
          />
        </span>
      ))}
    </span>
  )
}

/**
 * Vùng đang tải: bọc các khung chờ của một màn hình / một khối. Báo "Đang tải…" cho trình đọc màn hình và báo cho
 * NetworkStatus biết đang chờ dữ liệu (chờ quá lâu thì hiện "Mạng chậm, vẫn đang tải…").
 */
export function SkeletonRegion({
  children,
  className = '',
  label = 'Đang tải…',
}: {
  children: ReactNode
  className?: string
  label?: string
}) {
  useLoadingSignal()
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}
