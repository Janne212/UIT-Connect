import Icon from '../icon/icon'

export interface BenefitItem {
  title: string
  description?: string
}

/** Thẻ "Quyền lợi khi tham gia" bên phải trang chi tiết bài toán */
export default function BenefitsCard({
  items,
  title = 'Quyền lợi khi tham gia',
}: {
  items: BenefitItem[]
  title?: string
}) {
  if (items.length === 0) return null
  return (
    <section className="rounded-card border border-line bg-white p-5 shadow-card">
      <h2 className="text-subtitle">{title}</h2>
      <ul className="mt-4 flex flex-col gap-4">
        {items.map((b) => (
          <li key={b.title} className="flex gap-3">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success">
              <Icon name="check" size={12} strokeWidth={3} />
            </span>
            <p className="text-caption leading-5 text-text-2">
              <span className="font-semibold text-ink">{b.title}</span>
              {b.description && <>: {b.description}</>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
