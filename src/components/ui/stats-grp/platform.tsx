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
      {/* U-25: rê chuột qua một ô thì con số sáng lên. U-32: không có nền, chỉ phát sáng + đổ bóng và nhích lên nhẹ */}
      {items.map((s) => (
        <div key={s.label} className="group">
          <dt className="sr-only">{s.label}</dt>
          <dd className="font-heading text-hero font-medium tracking-tight text-brand transition-[text-shadow,translate] duration-200 group-hover:-translate-y-0.5 group-hover:[text-shadow:0_0_18px_rgb(59_130_246/0.55),0_6px_14px_rgb(29_78_216/0.28)] motion-reduce:group-hover:translate-y-0 dark:group-hover:[text-shadow:0_0_20px_rgb(107_147_255/0.8),0_6px_16px_rgb(0_0_0/0.55)]">
            {s.value}
          </dd>
          <dd className="mt-1 min-h-8 text-caption text-balance text-text-2 transition-colors group-hover:text-text-strong">
            {s.label}
          </dd>
        </div>
      ))}
    </dl>
  )
}
