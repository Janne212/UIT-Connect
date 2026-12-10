import StatusBadge from '../badge/status-badge'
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
  /** U-16: thẻ đứng (grid) hoặc hàng ngang (list) */
  layout?: 'grid' | 'list'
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
  layout = 'grid',
  className,
}: ChallengeCardProps) {
  const expired = state === 'expired'
  // U-45: còn 0 ngày nghĩa là hôm nay là hạn chót (bài toán vẫn mở)
  const leftLabel = daysLeft === 0 ? 'Hạn chót hôm nay' : `Còn ${daysLeft} ngày`
  const status =
    state === 'expired' ? (
      <StatusBadge tone="neutral" className="bg-transparent">
        Đã hết hạn
      </StatusBadge>
    ) : state === 'connected' ? (
      // U-29: trên ảnh bìa dùng nền xanh đậm chữ trắng
      <StatusBadge tone="solid">Đã kết nối</StatusBadge>
    ) : (
      <StatusBadge tone="warning">{leftLabel}</StatusBadge>
    )

  return (
    <ContentCardShell
      href={href}
      className={className}
      layout={layout}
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
            {state === 'open' ? leftLabel : state === 'connected' ? 'Đã kết nối' : 'Đã hết hạn'}
          </StatusBadge>
        </>
      }
      cover={
        <CardCover
          src={coverUrl}
          field={field}
          seed={href}
          variant={layout === 'list' ? 'fill' : 'card'}
          muted={expired}
          leftBadge={
            <StatusBadge tone={expired ? 'neutral' : 'category'} className={expired ? 'bg-white' : ''}>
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
      // U-33: mọi thẻ chỉ ghi ngày (trước bài đã kết nối ghi "Đăng <ngày>", bài khác chỉ có ngày)
      footerText={date}
      // U-05: bài đã hết hạn vẫn mở xem chi tiết được (chỉ không gửi kết nối được nữa)
      action={
        <LinkButton
          href={href}
          variant="outline"
          size="sm"
          rightIcon={<Icon name="arrow-right" size={14} />}
        >
          Xem chi tiết
        </LinkButton>
      }
    />
  )
}
