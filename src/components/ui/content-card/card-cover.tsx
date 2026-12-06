import type { ReactNode } from 'react'

export interface CardCoverProps {
  /** Ảnh bìa; không có thì dùng nền xanh nhạt như Figma */
  src?: string
  alt?: string
  /** Huy hiệu góc trái (lĩnh vực / khoa) */
  leftBadge?: ReactNode
  /** Huy hiệu góc phải (trạng thái / loại) */
  rightBadge?: ReactNode
  /** Làm xám (bài đã hết hạn) */
  muted?: boolean
  /** card = 95px (thẻ trong danh sách) | hero = 110px (trang chi tiết) | showcase = 120px (trang chủ) */
  variant?: 'card' | 'hero' | 'showcase'
  /** Chữ giữa ảnh (thẻ trang chủ: "[ẢNH BUỔI BÀN GIAO / SẢN PHẨM]") */
  placeholder?: string
  className?: string
}

const heights = { card: 'h-[95px]', hero: 'h-[110px]', showcase: 'h-[120px]' }

/** Phần ảnh bìa phía trên các thẻ nội dung */
export default function CardCover({
  src,
  alt = '',
  leftBadge,
  rightBadge,
  muted = false,
  variant = 'card',
  placeholder,
  className = '',
}: CardCoverProps) {
  return (
    <div
      className={`relative overflow-hidden ${heights[variant]} ${
        src ? '' : variant === 'hero' ? 'bg-cover-placeholder' : muted ? 'bg-line-2' : 'bg-brand-softer'
      } ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt={alt} className="h-full w-full object-cover" />}
      {!src && placeholder && (
        <span className="absolute inset-0 flex items-center justify-center text-caption tracking-wide text-muted uppercase">
          {placeholder}
        </span>
      )}
      {leftBadge && <div className="absolute top-3 left-3">{leftBadge}</div>}
      {rightBadge && <div className="absolute top-3 right-3">{rightBadge}</div>}
    </div>
  )
}
