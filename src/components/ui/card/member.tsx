import Link from 'next/link'
import Avatar from '../avatar/avatar'

export interface MemberCardProps {
  name: string
  roleLabel: string
  href?: string
}

/** Thẻ thành viên trên trang hồ sơ nhóm (Figma: 14. Hồ sơ nhóm) */
export default function MemberCard({ name, roleLabel, href }: MemberCardProps) {
  const body = (
    <>
      <Avatar name={name} size="md" />
      <span className="min-w-0">
        <span className="block truncate text-body font-semibold text-text">{name}</span>
        <span className="block text-caption font-semibold text-brand">{roleLabel}</span>
      </span>
    </>
  )
  const cls =
    'flex items-center gap-3 rounded-card border border-line bg-white px-5 py-4 shadow-card transition-shadow'
  return href ? (
    <Link href={href} className={`${cls} hover:shadow-pop`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}
