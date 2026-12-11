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
          {/* U-29: link ("Xem tất cả …") thành nút viên thuốc nổi trên nền trang; chữ thường giữ nguyên */}
          {aside && (
            <div className="shrink-0 text-caption font-semibold text-brand [&_a]:inline-flex [&_a]:h-8 [&_a]:items-center [&_a]:rounded-pill [&_a]:border [&_a]:border-brand/30 [&_a]:bg-white [&_a]:px-3.5 [&_a]:text-small [&_a]:shadow-card [&_a]:transition-colors [&_a:hover]:border-brand [&_a:hover]:bg-brand [&_a:hover]:text-on-brand">
              {aside}
            </div>
          )}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">{children}</div>
      {footer && <div className="mt-6">{footer}</div>}
    </section>
  )
}
