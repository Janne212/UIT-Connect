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

// Huy hiệu (inline-flex, không xuống dòng) cắt "…" khi khung hẹp: đổi sang block để text-overflow có tác dụng
const FIT = '[&>*]:block [&>*]:max-w-full [&>*]:truncate [&>*]:leading-6'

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
      {/* U-75: hai huy hiệu dài không còn dính / đè nhau. Ảnh bìa dạng danh sách (fill, cao như thẻ): huy hiệu phải
          xuống góc dưới, chéo với huy hiệu trái. Ảnh bìa thấp (thẻ, trang chi tiết): cùng hàng, luôn cách nhau 8 px,
          huy hiệu trái dài quá thì cắt "…" (huy hiệu phải ngắn: hạn / trạng thái / lượt xem) */}
      {variant === 'fill' ? (
        <>
          {leftBadge && (
            <div className={`absolute top-3 left-3 max-w-[calc(100%-24px)] ${FIT}`}>{leftBadge}</div>
          )}
          {rightBadge && (
            <div className={`absolute right-3 bottom-3 max-w-[calc(100%-24px)] ${FIT}`}>{rightBadge}</div>
          )}
        </>
      ) : (
        (leftBadge || rightBadge) && (
          <div className="absolute inset-x-3 top-3 flex items-start gap-2">
            <div className={`min-w-0 ${FIT}`}>{leftBadge}</div>
            {rightBadge && <div className={`ml-auto max-w-[65%] shrink-0 ${FIT}`}>{rightBadge}</div>}
          </div>
        )
      )}
    </div>
  )
}
