import Icon from '../icon/icon'

export interface AchievementCardProps {
  title: string
  description: string
  meta: string
}

/** Thẻ "Thành tích đã ghi nhận" ở trang chủ */
export default function AchievementCard({ title, description, meta }: AchievementCardProps) {
  return (
    <article className="card-hover flex h-full flex-col rounded-card border border-line bg-white p-6 shadow-card">
      <span className="grid size-9 place-items-center rounded-lg bg-accent-soft text-accent-text">
        <Icon name="award" size={18} />
      </span>
      <h3 className="mt-4 text-subtitle">{title}</h3>
      {/* U-29: chữ phụ đậm hơn một bậc cho dễ đọc */}
      <p className="mt-2 flex-1 text-body text-text-2">{description}</p>
      <p className="mt-4 text-caption font-medium text-text-3">{meta}</p>
    </article>
  )
}
