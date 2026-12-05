import StatusBadge from '../badge/status-badge'
import Button from '../button/button'
import LinkButton from '../button/link-button'
import Icon from '../icon/icon'
import CardCover from './card-cover'
import ContentCardShell from './content-card-shell'

export type ChallengeState = 'open' | 'connected' | 'expired'

export interface ChallengeCardProps {
  href: string
  /** Lĩnh vực - góc trái ảnh bìa */
  field: string
  title: string
  summary: string
  company: string
  companyInitials: string
  tags: string[]
  /** Ngày đăng, đã định dạng dd/mm/yyyy */
  date: string
  state: ChallengeState
  /** Số ngày còn lại (khi state = open) */
  daysLeft?: number
  coverUrl?: string
  className?: string
}

/** Thẻ bài toán doanh nghiệp (Figma: 6. Danh sách bài toán) */
export default function ChallengeCard({
  href,
  field,
  title,
  summary,
  company,
  companyInitials,
  tags,
  date,
  state,
  daysLeft,
  coverUrl,
  className,
}: ChallengeCardProps) {
  const expired = state === 'expired'
  const status =
    state === 'expired' ? (
      <StatusBadge tone="neutral" className="bg-transparent">
        Đã hết hạn
      </StatusBadge>
    ) : state === 'connected' ? (
      <StatusBadge tone="info">Đã kết nối</StatusBadge>
    ) : (
      <StatusBadge tone="warning">Còn {daysLeft} ngày</StatusBadge>
    )

  return (
    <ContentCardShell
      href={href}
      className={className}
      muted={expired}
      mobileBadges={
        <>
          <StatusBadge tone={expired ? 'neutral' : 'info'} className="h-5 px-1.5 text-[9px]">
            {field}
          </StatusBadge>
          <StatusBadge
            tone={state === 'open' ? 'warning' : state === 'connected' ? 'info' : 'neutral'}
            className="h-5 px-1.5 text-[9px]"
          >
            {state === 'open' ? `Còn ${daysLeft} ngày` : state === 'connected' ? 'Đã kết nối' : 'Đã hết hạn'}
          </StatusBadge>
        </>
      }
      cover={
        <CardCover
          src={coverUrl}
          muted={expired}
          leftBadge={
            <StatusBadge tone={expired ? 'neutral' : 'info'} className={expired ? 'bg-white' : ''}>
              {field}
            </StatusBadge>
          }
          rightBadge={status}
        />
      }
      ownerName={company}
      ownerInitials={companyInitials}
      ownerTone="accent"
      title={title}
      summary={summary}
      tags={tags}
      footerText={state === 'connected' ? `Đăng ${date}` : date}
      action={
        expired ? (
          <Button size="sm" disabled>
            Đã hết hạn
          </Button>
        ) : (
          <LinkButton
            href={href}
            variant="outline"
            size="sm"
            rightIcon={<Icon name="arrow-right" size={14} />}
          >
            Xem chi tiết
          </LinkButton>
        )
      }
    />
  )
}
