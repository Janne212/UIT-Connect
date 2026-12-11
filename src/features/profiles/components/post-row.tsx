import Link from 'next/link'
import LinkButton from '@/components/ui/button/link-button'
import Tag from '@/components/ui/badge/tag'
import Icon from '@/components/ui/icon/icon'
import { splitTags } from '@/lib/format'

/**
 * Một dòng bài toán / sản phẩm trong tab của trang hồ sơ (Figma: 10 tab Bài toán, 12 tab Sản phẩm).
 * U-76: bấm bất kỳ đâu trong khung để mở chi tiết (trước chỉ nút "Xem chi tiết"): link của tiêu đề phủ cả khung
 * (::after), như thẻ ở trang danh sách (U-04).
 */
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
    <article className="group relative rounded-card border border-line px-5 py-4 transition-[box-shadow,border-color] hover:border-brand/30 hover:shadow-card">
      <h3 className="text-subtitle transition-colors group-hover:text-brand">
        <Link
          href={href}
          className="after:absolute after:inset-0 after:z-[1] after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand/40"
        >
          {title}
        </Link>
      </h3>
      <p className="mt-1 text-caption text-text-3">{summary}</p>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line-2 pt-3">
        <ul className="flex flex-wrap gap-1.5">
          {shown.map((t) => (
            <li key={t}>
              <Tag>{t}</Tag>
            </li>
          ))}
          {rest > 0 && (
            // nằm trên lớp link để rê chuột vẫn thấy các thẻ còn lại
            <li title={tags.slice(shown.length).join(', ')} className="relative z-[2]">
              <Tag variant="outline">+{rest}</Tag>
            </li>
          )}
        </ul>
        {/* cùng đích với link phủ khung: bỏ khỏi thứ tự Tab, trình đọc màn hình chỉ đọc tiêu đề */}
        <LinkButton
          href={href}
          variant="outline"
          size="sm"
          tabIndex={-1}
          aria-hidden
          rightIcon={<Icon name="arrow-right" size={14} />}
        >
          Xem chi tiết
        </LinkButton>
      </div>
    </article>
  )
}
