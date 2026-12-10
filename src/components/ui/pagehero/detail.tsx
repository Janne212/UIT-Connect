import Link from 'next/link'
import StatusBadge from '../badge/status-badge'
import Icon from '../icon/icon'
import CardCover from '../content-card/card-cover'

export interface DetailHeroProps {
  title: string
  /** Huy hiệu trên ảnh bìa (ví dụ "PROJECT") */
  badge?: string
  coverUrl?: string
  /** Lĩnh vực + id bài: chọn ảnh bìa mặc định khi bài chưa có ảnh (U-14) */
  field?: string
  seed?: string
  views?: number
  author: string
  authorHref?: string
  /** dd/mm/yyyy */
  date: string
  tags?: string[]
  className?: string
}

/** Đầu trang chi tiết bài toán / sản phẩm (Figma: 8, 9) */
export default function DetailHero({
  title,
  badge,
  coverUrl,
  field,
  seed,
  views,
  author,
  authorHref,
  date,
  tags = [],
  className = '',
}: DetailHeroProps) {
  return (
    <section className={`overflow-hidden rounded-card border border-line bg-white shadow-card ${className}`}>
      <CardCover
        variant="hero"
        src={coverUrl}
        field={field}
        seed={seed}
        leftBadge={
          badge ? (
            <StatusBadge tone="success" className="bg-white text-success">
              {badge}
            </StatusBadge>
          ) : undefined
        }
        rightBadge={
          views !== undefined ? (
            <span className="inline-flex h-6 items-center rounded-pill bg-overlay/70 px-2.5 text-micro text-on-brand">
              {views.toLocaleString('vi-VN')} lượt xem
            </span>
          ) : undefined
        }
      />
      <div className="px-6 py-5 sm:px-8">
        <h1 className="text-title">{title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-caption text-text-2">
          {authorHref ? (
            <Link href={authorHref} className="font-bold text-text transition-colors hover:text-brand">
              {author}
            </Link>
          ) : (
            <span className="font-bold text-text">{author}</span>
          )}
          <span aria-hidden="true" className="text-muted">
            •
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Icon name="calendar" size={13} className="text-text-3" />
            Ngày đăng: <span className="font-semibold text-text">{date}</span>
          </span>
          {tags.length > 0 && (
            <>
              <span aria-hidden="true" className="text-muted">
                •
              </span>
              <span className="text-micro text-muted">Từ khóa:</span>
              <ul className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <li
                    key={t}
                    className="rounded-pill bg-brand-soft px-2.5 py-0.5 text-micro font-semibold text-brand"
                  >
                    #{t.replace(/\s+/g, '')}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
