export interface PlatformStat {
  value: string
  label: string
}

/** Số liệu nền tảng trên trang chủ (128 bài toán, 340 dự án...) */
export default function PlatformStats({
  items,
  className = '',
}: {
  items: PlatformStat[]
  className?: string
}) {
  return (
    <dl className={`grid grid-cols-2 gap-x-5 gap-y-6 sm:grid-cols-4 ${className}`}>
      {items.map((s) => (
        <div key={s.label}>
          <dt className="sr-only">{s.label}</dt>
          <dd className="font-heading text-hero font-medium tracking-tight text-brand">{s.value}</dd>
          <dd className="mt-1 min-h-8 text-caption text-balance text-text-2">{s.label}</dd>
        </div>
      ))}
    </dl>
  )
}
