'use client'

import type { ReactNode } from 'react'
import Icon from '../icon/icon'

export type TagVariant = 'default' | 'active' | 'outline'
export type TagSize = 'sm' | 'md'

export interface TagProps {
  children: ReactNode
  /** default: nền xám | active: xanh nhạt (đang chọn) | outline: viền, chữ nhạt (ví dụ "+2 tags") */
  variant?: TagVariant
  /** sm = 24px (trên card), md = 28px (bộ lọc) */
  size?: TagSize
  /** Có hàm này thì tag là nút bấm được */
  onClick?: () => void
  /** Có hàm này thì hiện nút x để xoá tag */
  onRemove?: () => void
  /** Nhãn đọc cho nút x */
  removeLabel?: string
  className?: string
}

const variants: Record<TagVariant, string> = {
  default: 'bg-surface text-text-2',
  active: 'bg-brand-soft text-brand font-medium',
  outline: 'border border-line bg-white text-muted',
}

const sizes: Record<TagSize, string> = {
  sm: 'h-6 px-2.5 text-caption',
  md: 'h-7 px-3 text-caption',
}

export default function Tag({
  children,
  variant = 'default',
  size = 'sm',
  onClick,
  onRemove,
  removeLabel = 'Xoá',
  className = '',
}: TagProps) {
  const base = [
    'inline-flex items-center gap-1.5 rounded-pill whitespace-nowrap transition-colors',
    sizes[size],
    variants[variant],
    onClick && variant !== 'active' ? 'cursor-pointer hover:bg-brand-softer hover:text-brand' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          aria-label={removeLabel}
          className="-mr-1 inline-flex size-4 items-center justify-center rounded-full hover:bg-brand/10"
        >
          <Icon name="x" size={12} strokeWidth={2.5} />
        </button>
      )}
    </>
  )

  if (onClick) {
    return (
      <span
        role="button"
        tabIndex={0}
        onClick={onClick}
        className={base}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick()
          }
        }}
      >
        {content}
      </span>
    )
  }
  return <span className={base}>{content}</span>
}
