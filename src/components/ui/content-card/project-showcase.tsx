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
}

/** Thẻ "Dự án hợp tác đã hoàn thành" ở trang chủ */
export default function ProjectShowcaseCard({
  company,
  companyInitials,
  duration,
  title,
  description,
  coverUrl,
}: ProjectShowcaseCardProps) {
  return (
    <article className="card-hover flex h-full flex-col overflow-hidden rounded-card border border-line bg-white shadow-card">
      <CardCover variant="showcase" src={coverUrl} placeholder="[Ảnh buổi bàn giao / sản phẩm]" />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 text-caption text-text-2">
            <Avatar initials={companyInitials} shape="rounded" size="sm" tone="accent" />
            <span className="truncate">{company}</span>
          </span>
          <StatusBadge tone="success" className="normal-case">
            {duration}
          </StatusBadge>
        </div>
        <h3 className="mt-3 text-subtitle">{title}</h3>
        <p className="mt-1.5 line-clamp-3 text-body text-text-3">{description}</p>
      </div>
    </article>
  )
}
