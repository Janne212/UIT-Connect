import StatusBadge from '../badge/status-badge'
import LinkButton from '../button/link-button'
import Icon from '../icon/icon'
import CardCover from './card-cover'
import ContentCardShell from './content-card-shell'

export interface ProductCardProps {
  href: string
  /** Mã khoa (SE, FIT...) - góc trái ảnh bìa */
  faculty: string
  /** Loại: PROJECT / PRODUCT / PAPER - góc phải ảnh bìa */
  kindLabel: string
  title: string
  summary: string
  groupName: string
  groupInitials: string
  tags: string[]
  date: string
  coverUrl?: string
  className?: string
}

/** Thẻ sản phẩm sinh viên (Figma: 7. Danh sách sản phẩm) */
export default function ProductCard({
  href,
  faculty,
  kindLabel,
  title,
  summary,
  groupName,
  groupInitials,
  tags,
  date,
  coverUrl,
  className,
}: ProductCardProps) {
  return (
    <ContentCardShell
      href={href}
      className={className}
      mobileBadges={
        <>
          <StatusBadge tone="neutral" className="h-5 px-1.5 text-[9px]">
            {faculty}
          </StatusBadge>
          <StatusBadge tone="info" className="h-5 px-1.5 text-[9px]">
            {kindLabel}
          </StatusBadge>
        </>
      }
      cover={
        <CardCover
          src={coverUrl}
          leftBadge={<StatusBadge tone="category">{faculty}</StatusBadge>}
          rightBadge={<StatusBadge tone="info">{kindLabel}</StatusBadge>}
        />
      }
      ownerName={groupName}
      ownerInitials={groupInitials}
      ownerTone="brand"
      title={title}
      summary={summary}
      tags={tags}
      footerText={date}
      action={
        <LinkButton href={href} variant="outline" size="sm" rightIcon={<Icon name="arrow-right" size={14} />}>
          Xem chi tiết
        </LinkButton>
      }
    />
  )
}
