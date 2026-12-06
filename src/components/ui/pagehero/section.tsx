import type { ReactNode } from 'react'

export interface PageSectionHeaderProps {
  /** Tiêu đề trang (h1, 32px) - ví dụ "Bài toán doanh nghiệp" */
  title: ReactNode
  description?: ReactNode
  /** Nút bên phải (ví dụ "Thêm bài toán mới") */
  action?: ReactNode
  /** Cỡ tiêu đề: title = 32px (mặc định), display = 36px (trang Hướng dẫn) */
  size?: 'title' | 'display'
  className?: string
}

/**
 * Đầu trang: tiêu đề + mô tả + nút hành động.
 * (Trước đây file này chứa thanh tab hồ sơ; phần đó đã chuyển sang
 *  features/profiles/components/profile-tabs.tsx)
 */
export default function PageSectionHeader({
  title,
  description,
  action,
  size = 'title',
  className = '',
}: PageSectionHeaderProps) {
  return (
    <div className={`flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between ${className}`}>
      <div className="min-w-0">
        <h1 className={size === 'display' ? 'text-display' : 'text-title'}>{title}</h1>
        {description && <p className="mt-1.5 text-body text-text-2">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-3">{action}</div>}
    </div>
  )
}
