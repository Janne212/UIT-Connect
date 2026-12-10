import type { ReactNode } from 'react'
import { defaultBanner } from '@/lib/default-images'
import FadeImage from '../fade-image/fade-image'

export interface CardCoverProps {
  /** Ảnh bìa; không có thì dùng ảnh bìa mặc định theo lĩnh vực (U-14) */
  src?: string
  alt?: string
  /** Lĩnh vực của bài: chọn ảnh bìa mặc định hợp chủ đề */
  field?: string
  /** Id bài: lĩnh vực lạ thì chọn ảnh mặc định cố định theo id */
  seed?: string
  /** Huy hiệu góc trái (lĩnh vực / khoa) */
  leftBadge?: ReactNode
  /** Huy hiệu góc phải (trạng thái / loại) */
  rightBadge?: ReactNode
  /** Làm xám (bài đã hết hạn) */
  muted?: boolean
  /** card = 95px (thẻ trong danh sách) | hero = 110px (trang chi tiết) | showcase = 120px (trang chủ) | fill = theo khung cha */
  variant?: 'card' | 'hero' | 'showcase' | 'fill'
  /** (Cũ) chữ giữa ảnh khi chưa có ảnh — nay đã có ảnh bìa mặc định nên không hiện nữa */
  placeholder?: string
  className?: string
}

const heights = { card: 'h-[95px]', hero: 'h-[110px] sm:h-[140px]', showcase: 'h-[120px]', fill: 'h-full' }

/** Phần ảnh bìa phía trên các thẻ nội dung */
export default function CardCover({
  src,
  alt = '',
  field,
  seed,
  leftBadge,
  rightBadge,
  muted = false,
  variant = 'card',
  className = '',
}: CardCoverProps) {
  const banner = defaultBanner(field, seed)
  return (
    // U-39: ảnh đang tải thì khung hiện vệt sáng chạy qua (khung chờ), tải xong thì thôi
    <div
      className={`relative overflow-hidden bg-brand-softer has-[>img:not([data-loaded])]:skeleton ${heights[variant]} ${className}`}
    >
      {/* U-35: ảnh hiện dần khi tải xong. U-39: ảnh bìa lỗi thì dùng ảnh mặc định, vẫn lỗi thì hiện "Ảnh bìa" */}
      <FadeImage
        src={src || banner}
        fallbackSrc={src ? banner : undefined}
        alt={src ? alt : ''}
        label={alt || 'Ảnh bìa'}
        loading="lazy"
        className={`h-full w-full object-cover ${muted ? 'opacity-70 grayscale' : ''}`}
      />
      {leftBadge && <div className="absolute top-3 left-3">{leftBadge}</div>}
      {rightBadge && <div className="absolute top-3 right-3">{rightBadge}</div>}
    </div>
  )
}
