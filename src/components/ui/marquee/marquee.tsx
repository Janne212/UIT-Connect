import { Children, type CSSProperties, type ReactNode } from 'react'

export interface MarqueeProps {
  children: ReactNode
  /** Thời gian chạy hết 1 vòng (giây). Càng lớn càng chậm */
  duration?: number
  /** Khoảng cách giữa các phần tử (class padding-right) */
  gapClassName?: string
  className?: string
  label?: string
}

/**
 * Marquee - dải nội dung tự chạy ngang liên tục, dừng khi rê chuột.
 * Danh sách được nhân đôi để chạy vòng không bị đứt. Hai mép mờ dần.
 */
export default function Marquee({
  children,
  duration = 40,
  gapClassName = 'pr-5',
  className = '',
  label,
}: MarqueeProps) {
  const items = Children.toArray(children)
  return (
    <div
      aria-label={label}
      className={`group relative -my-3 overflow-hidden py-3 [mask-image:linear-gradient(90deg,transparent,#000_5%,#000_95%,transparent)] ${className}`}
    >
      <div
        className="flex w-max animate-[marquee_var(--marquee-duration)_linear_infinite] items-stretch group-hover:[animation-play-state:paused] motion-reduce:animate-none"
        style={{ '--marquee-duration': `${duration}s` } as CSSProperties}
      >
        {[...items, ...items].map((child, i) => (
          <div key={i} className={`flex ${gapClassName}`} aria-hidden={i >= items.length || undefined}>
            {child}
          </div>
        ))}
      </div>
    </div>
  )
}
