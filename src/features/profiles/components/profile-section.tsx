import type { ReactNode } from 'react'

/** Một mục trong tab Giới thiệu: "Giới thiệu", "Kỹ năng", "Kinh nghiệm & Hoạt động"... */
export function ProfileSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7 first:mt-0">
      <h2 className="text-heading">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

/** Dòng nhãn + thẻ ("NGÔN NGỮ LẬP TRÌNH  Python  C++") */
export function LabeledTags({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-2 py-1">
      <span className="mr-1 text-micro font-bold tracking-wide text-text-strong uppercase">{label}</span>
      {items.map((t) => (
        <span
          key={t}
          className="inline-flex h-7 items-center rounded-pill bg-surface px-3 text-caption text-text-2"
        >
          {t}
        </span>
      ))}
    </div>
  )
}

/** Dòng thời gian: cột trái nhãn (thời gian / nhãn), cột phải nội dung */
export function TimelineRow({
  label,
  title,
  subtitle,
  description,
}: {
  label: string
  title: string
  subtitle?: string
  description?: string
}) {
  return (
    <div className="grid gap-2 border-t border-line-2 py-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-6">
      <p className="text-caption font-bold tracking-wide text-text-strong uppercase">{label}</p>
      <div>
        <p className="text-subtitle font-semibold text-ink">{title}</p>
        {subtitle && <p className="mt-0.5 text-body text-text-2">{subtitle}</p>}
        {description && <p className="mt-2 text-body leading-[1.7] text-text-3">{description}</p>}
      </div>
    </div>
  )
}

export function Paragraphs({ items, empty = 'Chưa cập nhật.' }: { items: string[]; empty?: string }) {
  if (items.length === 0) return <p className="text-body text-muted">{empty}</p>
  return (
    <div className="flex flex-col gap-3 text-body leading-[1.7] text-text-2">
      {items.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  )
}
