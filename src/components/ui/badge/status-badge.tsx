import type { ReactNode } from 'react'

export type StatusTone = 'warning' | 'info' | 'success' | 'danger' | 'neutral' | 'category'

export interface StatusBadgeProps {
  children: ReactNode
  /**
   * warning: vàng (CÒN 46 NGÀY) | info: xanh (ĐÃ KẾT NỐI) | success: xanh lá
   * danger: đỏ | neutral: xám (ĐÃ HẾT HẠN) | category: nền trắng trên ảnh bìa card
   */
  tone?: StatusTone
  className?: string
}

const tones: Record<StatusTone, string> = {
  warning: 'bg-warning-soft text-warning',
  info: 'bg-brand-soft text-brand',
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-surface text-text-3',
  category: 'bg-white text-brand',
}

export default function StatusBadge({ children, tone = 'info', className = '' }: StatusBadgeProps) {
  return (
    <span
      className={[
        'inline-flex h-6 items-center rounded-pill px-2.5 text-micro font-bold tracking-[0.4px] whitespace-nowrap uppercase',
        tones[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </span>
  )
}
