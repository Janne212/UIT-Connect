import Link from 'next/link'
import Avatar, { type AvatarTone } from '../avatar/avatar'

export interface Author {
  name: string
  initials?: string
  role?: string
  href?: string
  tone?: AvatarTone
}

export interface AuthorCardProps {
  title?: string
  authors: Author[]
  className?: string
}

/** Thẻ "Nhóm tác giả" bên phải trang chi tiết sản phẩm (Figma: 9) */
export default function AuthorCard({ title = 'Nhóm tác giả', authors, className = '' }: AuthorCardProps) {
  if (authors.length === 0) return null
  return (
    <aside className={`rounded-card border border-line bg-white p-5 shadow-card ${className}`}>
      <h2 className="text-subtitle">{title}</h2>
      <ul className="mt-3 flex flex-col">
        {authors.map((a, i) => {
          const body = (
            <>
              <Avatar
                name={a.name}
                initials={a.initials}
                size="md"
                shape={i === 0 ? 'rounded' : 'circle'}
                tone={a.tone ?? (i === 0 ? 'brand' : 'neutral')}
              />
              <span className="min-w-0">
                <span className="block text-small font-semibold text-text">{a.name}</span>
                {a.role && <span className="block text-caption text-muted">{a.role}</span>}
              </span>
            </>
          )
          return (
            <li key={`${a.name}-${i}`} className="border-b border-line-2 last:border-0">
              {a.href ? (
                <Link
                  href={a.href}
                  className="-mx-2 flex items-center gap-3 rounded-control px-2 py-2.5 transition-colors hover:bg-brand-softer"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex items-center gap-3 py-2.5">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
