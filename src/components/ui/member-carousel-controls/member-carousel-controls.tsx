'use client'

import Icon from '../icon/icon'

export interface MemberCarouselControlsProps {
  page: number
  totalPages: number
  onChange: (page: number) => void
  className?: string
}

/** Hai nút ‹ › dưới hàng thẻ thành viên (Figma: 14. Hồ sơ nhóm) */
export default function MemberCarouselControls({
  page,
  totalPages,
  onChange,
  className = '',
}: MemberCarouselControlsProps) {
  if (totalPages <= 1) return null
  const btn =
    'inline-flex size-7 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:bg-line-2 disabled:text-muted'
  return (
    <div className={`flex items-center justify-center gap-2 ${className}`}>
      <button
        type="button"
        aria-label="Thành viên trước"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className={`${btn} bg-brand text-on-brand hover:bg-brand-hover`}
      >
        <Icon name="chevron-left" size={14} />
      </button>
      <button
        type="button"
        aria-label="Thành viên tiếp theo"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        className={`${btn} bg-brand text-on-brand hover:bg-brand-hover`}
      >
        <Icon name="chevron-right" size={14} />
      </button>
    </div>
  )
}
