import type { ReactNode } from 'react'

export type StatusTone = 'warning' | 'info' | 'success' | 'danger' | 'neutral' | 'category' | 'solid'

export interface StatusBadgeProps {
  children: ReactNode
  /**
   * warning: vàng (CÒN 46 NGÀY) | info: xanh (ĐÃ KẾT NỐI) | success: xanh lá
   * danger: đỏ | neutral: xám (ĐÃ HẾT HẠN) | category: nền trắng trên ảnh bìa card
   * solid: nền xanh đậm chữ trắng (trên ảnh bìa: ĐÃ KẾT NỐI, loại sản phẩm)
   * U-29: huy hiệu nằm trên ảnh bìa (thường là ảnh xanh) dùng category / solid, không dùng info (xanh nhạt chữ xanh,
   * chìm vào ảnh). category: chữ đậm màu mực + bóng nhẹ để tách khỏi ảnh.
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
  category: 'bg-white/95 text-ink shadow-[0_1px_3px_rgb(15_23_42/0.25)]',
  solid: 'bg-brand text-on-brand shadow-[0_1px_3px_rgb(15_23_42/0.3)]',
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
