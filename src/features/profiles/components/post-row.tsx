import LinkButton from '@/components/ui/button/link-button'
import Tag from '@/components/ui/badge/tag'
import Icon from '@/components/ui/icon/icon'
import { splitTags } from '@/lib/format'

/** Một dòng bài toán / sản phẩm trong tab của trang hồ sơ (Figma: 10 tab Bài toán, 12 tab Sản phẩm) */
export default function PostRow({
  title,
  summary,
  tags,
  href,
}: {
  title: string
  summary: string
  tags: string[]
  href: string
}) {
  const { shown, rest } = splitTags(tags)
  return (
    <article className="rounded-card border border-line px-5 py-4 transition-shadow hover:shadow-card">
      <h3 className="text-subtitle">{title}</h3>
      <p className="mt-1 text-caption text-text-3">{summary}</p>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line-2 pt-3">
        <ul className="flex flex-wrap gap-1.5">
          {shown.map((t) => (
            <li key={t}>
              <Tag>{t}</Tag>
            </li>
          ))}
          {rest > 0 && (
            <li title={tags.slice(shown.length).join(', ')}>
              <Tag variant="outline">+{rest}</Tag>
            </li>
          )}
        </ul>
        <LinkButton href={href} variant="outline" size="sm" rightIcon={<Icon name="arrow-right" size={14} />}>
          Xem chi tiết
        </LinkButton>
      </div>
    </article>
  )
}
