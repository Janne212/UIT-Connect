import type { ReactNode } from 'react'
import Icon, { type IconName } from '../icon/icon'

export interface EmptyStateProps {
  title: string
  description?: ReactNode
  icon?: IconName
  /** Nút hành động (ví dụ "Khám phá bài toán", "Tạo nhóm mới") */
  action?: ReactNode
  /** card: có nền trắng + bóng | plain: không viền (đặt trong panel có sẵn) */
  variant?: 'card' | 'plain'
  /** Cấp tiêu đề: h1 khi trạng thái rỗng là nội dung chính của trang (trang 404, trang vào nhóm) */
  headingAs?: 'h1' | 'h2'
  className?: string
}

/** Trạng thái rỗng (Figma: các màn "_empty") */
export default function EmptyState({
  title,
  description,
  icon = 'inbox',
  action,
  variant = 'plain',
  headingAs: Heading = 'h2',
  className = '',
}: EmptyStateProps) {
  return (
    <section
      aria-label={title}
      className={`flex min-h-[220px] flex-col items-center justify-center px-6 py-10 text-center ${
        variant === 'card' ? 'rounded-card border border-line bg-white shadow-card' : ''
      } ${className}`}
    >
      <div className="mb-3 grid size-14 place-items-center rounded-card bg-brand-softer text-brand">
        <Icon name={icon} size={26} strokeWidth={1.6} />
      </div>
      <Heading className="text-subtitle">{title}</Heading>
      {description && <p className="mt-1.5 max-w-md text-body text-text-3">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </section>
  )
}
