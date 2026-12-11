import Icon from '../icon/icon'

export interface AchievementCardProps {
  title: string
  description: string
  meta: string
  /** U-41: thẻ nằm ngang rộng cả hàng (khối chỉ có một thành tích): biểu tượng bên trái, nội dung bên phải */
  wide?: boolean
}

/** Thẻ "Thành tích đã ghi nhận" ở trang chủ */
export default function AchievementCard({ title, description, meta, wide = false }: AchievementCardProps) {
  return (
    <article
      className={`card-hover flex h-full rounded-card border border-line bg-white p-6 shadow-card ${
        wide ? 'flex-col sm:flex-row sm:gap-5 sm:px-8' : 'flex-col'
      }`}
    >
      <span
        className={`grid shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-text ${wide ? 'size-9 sm:size-12' : 'size-9'}`}
      >
        <Icon name="award" size={wide ? 22 : 18} />
      </span>
      <div className={`flex flex-1 flex-col ${wide ? 'mt-4 sm:mt-0' : 'mt-4'}`}>
        <h3 className={wide ? 'text-heading' : 'text-subtitle'}>{title}</h3>
        {/* U-29: chữ phụ đậm hơn một bậc cho dễ đọc */}
        <p className={`mt-2 flex-1 text-body text-text-2 ${wide ? 'max-w-3xl' : ''}`}>{description}</p>
        <p className="mt-4 text-caption font-medium text-text-3">{meta}</p>
      </div>
    </article>
  )
}
