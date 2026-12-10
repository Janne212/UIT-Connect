import Link from 'next/link'
import type { ReactNode } from 'react'
import Avatar, { type AvatarTone } from '../avatar/avatar'
import Tag from '../badge/tag'
import Icon from '../icon/icon'
import { splitTags } from '@/lib/format'

export interface ContentCardShellProps {
  cover: ReactNode
  ownerName: string
  ownerInitials: string
  ownerTone?: AvatarTone
  ownerHref?: string
  verified?: boolean
  title: string
  summary: string
  tags: string[]
  /** Ngày hiển thị ở chân thẻ */
  footerText: string
  action: ReactNode
  /** Làm mờ thẻ (bài đã hết hạn) - vẫn bấm vào xem chi tiết được */
  muted?: boolean
  /** Trang chi tiết - bấm vào bất kỳ đâu trên thẻ để mở (cả điện thoại lẫn máy tính) */
  href?: string
  /** Huy hiệu hiện trên thẻ dạng ngang (điện thoại) */
  mobileBadges?: ReactNode
  /** U-16: grid = thẻ đứng (mặc định) | list = hàng ngang, ảnh bìa bên trái (máy tính; điện thoại luôn là hàng gọn) */
  layout?: 'grid' | 'list'
  className?: string
}

/**
 * Khung chung của thẻ Bài toán (challenge) và thẻ Sản phẩm (product):
 * ảnh bìa -> logo chủ sở hữu đè lên ảnh -> tiêu đề -> mô tả -> tag -> chân thẻ.
 * Cả thẻ là vùng bấm (U-04): tiêu đề là link, lớp ::after của link phủ kín thẻ; nút ở chân thẻ nằm trên lớp phủ.
 */
export default function ContentCardShell({
  cover,
  ownerName,
  ownerInitials,
  ownerTone = 'brand',
  verified = true,
  title,
  summary,
  tags,
  footerText,
  action,
  muted = false,
  href,
  mobileBadges,
  layout = 'grid',
  className = '',
}: ContentCardShellProps) {
  const { shown, rest } = splitTags(tags)

  // Điện thoại: thẻ nằm ngang, gọn, bấm cả thẻ để mở (không có nút "Xem chi tiết")
  const compactBody = (
    <>
      <Avatar
        initials={ownerInitials}
        name={ownerName}
        shape="rounded"
        size="lg"
        tone={muted ? 'neutral' : ownerTone}
        className="mt-0.5"
      />
      <div className="min-w-0 flex-1">
        {mobileBadges && <div className="mb-1 flex flex-wrap gap-1">{mobileBadges}</div>}
        {/* U-37: tiêu đề bị cắt (line-clamp) xuống dòng bình thường, lấp đầy từng dòng rồi mới "…" */}
        <h3 className="line-clamp-2 text-body font-bold text-wrap">{title}</h3>
        <p className="mt-0.5 line-clamp-1 text-caption text-text-3">{summary}</p>
        <p className="mt-1.5 flex items-center gap-1.5 text-caption text-muted">
          <span className="truncate">{ownerName}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{footerText}</span>
        </p>
      </div>
      {href && <Icon name="chevron-right" size={16} className="mt-1 shrink-0 text-text-3" />}
    </>
  )
  const compactCls = `flex items-start gap-3 rounded-card border border-line bg-white p-3 shadow-card sm:hidden ${muted ? 'opacity-80' : ''}`

  const titleNode = href ? (
    <Link
      href={href}
      className="after:absolute after:inset-0 after:z-[2] after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand/40"
    >
      {title}
    </Link>
  ) : (
    title
  )
  const tagList = (
    <ul className="flex flex-wrap gap-1.5">
      {shown.map((t) => (
        <li key={t}>
          <Tag>{t}</Tag>
        </li>
      ))}
      {/* trước ghi "+2 tags" (tiếng Anh); rê chuột thấy các thẻ còn lại */}
      {rest > 0 && (
        <li title={tags.slice(shown.length).join(', ')}>
          <Tag variant="outline">+{rest}</Tag>
        </li>
      )}
    </ul>
  )

  // U-16: dạng danh sách trên máy tính - ảnh bìa bên trái, nội dung bên phải
  const listArticle = (
    <article
      className={`group relative hidden overflow-hidden rounded-card border border-line bg-white shadow-card card-hover sm:flex ${
        muted ? 'opacity-90' : ''
      } ${className}`}
    >
      <div className="relative w-[200px] shrink-0 lg:w-[248px]">{cover}</div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 px-5 py-4">
        <div className="flex min-w-0 items-center gap-2 text-caption text-text-2">
          <Avatar
            initials={ownerInitials}
            name={ownerName}
            shape="rounded"
            size="sm"
            tone={muted ? 'neutral' : ownerTone}
          />
          <span className="truncate">{ownerName}</span>
          {verified && (
            <Icon
              name="verified"
              size={13}
              className={muted ? 'text-muted' : 'text-brand'}
              title="Đã xác minh"
            />
          )}
        </div>
        <h3 className="line-clamp-1 text-subtitle text-wrap">{titleNode}</h3>
        <p className="line-clamp-2 text-caption leading-5 text-text-3">{summary}</p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-1">
          {tagList}
          <div className="flex items-center gap-3">
            <span className="text-caption text-muted">{footerText}</span>
            <div className="relative z-[3]">{action}</div>
          </div>
        </div>
      </div>
    </article>
  )

  return (
    <>
      {href ? (
        <Link href={href} className={`${compactCls} active:bg-brand-softer`}>
          {compactBody}
        </Link>
      ) : (
        <div className={compactCls}>{compactBody}</div>
      )}
      {layout === 'list' ? (
        listArticle
      ) : (
        <article
          className={`group relative hidden flex-col sm:flex overflow-hidden rounded-card border border-line bg-white shadow-card card-hover ${
            muted ? 'opacity-90' : ''
          } ${className}`}
        >
          {cover}
          <div className="flex flex-1 flex-col px-4 pb-4">
            <div className="relative z-[1] -mt-5 flex items-end gap-2">
              <Avatar
                initials={ownerInitials}
                name={ownerName}
                shape="rounded"
                size="lg"
                tone={muted ? 'neutral' : ownerTone}
                className="ring-4 ring-white"
              />
              <span className="mb-1 flex min-w-0 items-center gap-1 text-caption text-text-2">
                <span className="truncate">{ownerName}</span>
                {verified && (
                  <Icon
                    name="verified"
                    size={13}
                    className={muted ? 'text-muted' : 'text-brand'}
                    title="Đã xác minh"
                  />
                )}
              </span>
            </div>
            <h3 className="mt-3 line-clamp-2 text-subtitle text-wrap">{titleNode}</h3>
            <p className="mt-1 line-clamp-2 min-h-10 text-caption leading-5 text-text-3">{summary}</p>
            <div className="mt-3">{tagList}</div>
            <div className="mt-auto pt-3">
              <div className="flex items-center justify-between gap-3 border-t border-line-2 pt-3">
                <span className="text-caption text-muted">{footerText}</span>
                {/* nằm trên lớp phủ của link tiêu đề để nút vẫn có hiệu ứng hover / focus riêng */}
                <div className="relative z-[3]">{action}</div>
              </div>
            </div>
          </div>
        </article>
      )}
    </>
  )
}
