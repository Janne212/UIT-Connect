import type { ReactNode } from 'react'
import Avatar from '../avatar/avatar'

export interface JoinDetail {
  label: string
  value: string
}

export interface JoinCardProps {
  title?: string
  /** Ví dụ "Còn 18 ngày" */
  badge?: string
  details: JoinDetail[]
  /** Nút / trạng thái kết nối (do trang quyết định theo vai trò) */
  action: ReactNode
  /** Số nhóm / doanh nghiệp đã gửi đề xuất */
  count?: number
  /** Phần in đậm sau con số, ví dụ "nhóm sinh viên" */
  countNoun?: string
  /** Phần chữ thường phía sau, ví dụ "đã gửi đề xuất" */
  countSuffix?: string
  avatars?: string[]
  className?: string
}

/** Thẻ "Tạo kết nối" bên phải trang chi tiết (Figma: 8, 9) */
export default function JoinCard({
  title = 'Tạo kết nối',
  badge,
  details,
  action,
  count,
  countNoun = 'nhóm sinh viên',
  countSuffix = 'đã gửi đề xuất',
  avatars = [],
  className = '',
}: JoinCardProps) {
  return (
    <section className={`rounded-card border border-line bg-white p-5 shadow-card ${className}`}>
      <header className="flex items-center justify-between gap-2 border-b border-line-2 pb-3">
        <h2 className="text-subtitle">{title}</h2>
        {badge && (
          <span className="rounded-pill bg-brand-soft px-2.5 py-0.5 text-micro font-semibold text-brand">
            {badge}
          </span>
        )}
      </header>
      <dl className="mt-1">
        {details.map((d) => (
          <div
            key={d.label}
            className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 border-b border-line-2 py-2.5 text-caption"
          >
            <dt className="font-semibold tracking-wide text-text-strong uppercase">{d.label}</dt>
            <dd className="text-text">{d.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">{action}</div>
      {count !== undefined && count > 0 && (
        <div className="mt-3 flex items-center gap-2">
          <div className="flex -space-x-1.5">
            {avatars.slice(0, 3).map((a, i) => (
              <Avatar
                key={i}
                initials={a}
                fallback="initials"
                size="xs"
                tone={i < 2 ? 'solid' : 'success'}
                className="ring-2 ring-white"
              />
            ))}
          </div>
          <p className="text-caption text-text-3">
            <span className="font-semibold text-ink">
              {count} {countNoun}
            </span>{' '}
            {countSuffix}
          </p>
        </div>
      )}
    </section>
  )
}
