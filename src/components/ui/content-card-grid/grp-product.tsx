import type { ReactNode } from 'react'

export interface ContentCardGridProps {
  title?: ReactNode
  /** Bên phải tiêu đề (ví dụ "7 sản phẩm", "Xem tất cả →") */
  aside?: ReactNode
  children: ReactNode
  /** Phân trang / ghi chú dưới lưới */
  footer?: ReactNode
  className?: string
}

/** Lưới 3 cột các thẻ nội dung kèm tiêu đề (hồ sơ nhóm, "bài toán tương tự", trang chủ) */
export default function ContentCardGrid({
  title,
  aside,
  children,
  footer,
  className = '',
}: ContentCardGridProps) {
  return (
    <section className={className}>
      {(title || aside) && (
        <div className="mb-5 flex items-end justify-between gap-4">
          {title && <h2 className="text-section">{title}</h2>}
          {aside && <div className="shrink-0 text-caption font-semibold text-brand">{aside}</div>}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">{children}</div>
      {footer && <div className="mt-6">{footer}</div>}
    </section>
  )
}
