import Avatar from '../avatar/avatar'
import StatusBadge from '../badge/status-badge'
import CardCover from './card-cover'

export interface ProjectShowcaseCardProps {
  company: string
  companyInitials: string
  /** Thời gian thực hiện, ví dụ "10 tuần" */
  duration: string
  title: string
  description: string
  coverUrl?: string
  /** U-41: thẻ nằm ngang rộng cả hàng (khối chỉ có một dự án): ảnh bìa bên trái, nội dung bên phải */
  wide?: boolean
}

/** Thẻ "Dự án hợp tác đã hoàn thành" ở trang chủ */
export default function ProjectShowcaseCard({
  company,
  companyInitials,
  duration,
  title,
  description,
  coverUrl,
  wide = false,
}: ProjectShowcaseCardProps) {
  return (
    <article
      className={`card-hover flex h-full overflow-hidden rounded-card border border-line bg-white shadow-card ${
        wide ? 'flex-col sm:flex-row' : 'flex-col'
      }`}
    >
      <CardCover
        variant="showcase"
        src={coverUrl}
        seed={title}
        className={wide ? 'sm:h-auto sm:min-h-[200px] sm:w-2/5 sm:shrink-0' : ''}
      />
      <div className={`flex flex-1 flex-col p-5 ${wide ? 'sm:justify-center sm:p-8' : ''}`}>
        <div className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 text-caption text-text-2">
            <Avatar initials={companyInitials} shape="rounded" size="sm" tone="accent" />
            <span className="truncate">{company}</span>
          </span>
          <StatusBadge tone="success" className="normal-case">
            {duration}
          </StatusBadge>
        </div>
        <h3 className={`mt-3 ${wide ? 'text-heading' : 'text-subtitle'}`}>{title}</h3>
        <p className={`mt-1.5 text-body text-text-3 ${wide ? 'line-clamp-4 max-w-2xl' : 'line-clamp-3'}`}>
          {description}
        </p>
      </div>
    </article>
  )
}
