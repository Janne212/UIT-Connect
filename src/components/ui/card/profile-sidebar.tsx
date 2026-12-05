import Link from 'next/link'
import type { ReactNode } from 'react'
import Avatar from '../avatar/avatar'
import Icon from '../icon/icon'
import ProfileContact, { type ContactItem } from './profile-contact'

/** Thẻ trắng bên trái trang hồ sơ (Figma: "Nhóm đang tham gia", "Thành tích & Giải thưởng", "Đại diện kết nối") */
export default function ProfileSidebarCard({
  title,
  children,
  className = '',
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-card border border-line bg-white p-5 shadow-card ${className}`}>
      <h2 className="text-subtitle">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** Một nhóm trong thẻ "Nhóm đang tham gia" */
export function SidebarGroupItem({
  name,
  initials,
  meta,
  href,
}: {
  name: string
  initials: string
  meta: string
  href: string
}) {
  return (
    <Link
      href={href}
      className="-mx-2 flex items-center gap-3 rounded-control px-2 py-2 transition-colors hover:bg-brand-softer"
    >
      <Avatar initials={initials} name={name} shape="rounded" size="lg" />
      <span className="min-w-0">
        <span className="block truncate text-body font-semibold text-text">{name}</span>
        <span className="block text-caption text-text-3">{meta}</span>
      </span>
    </Link>
  )
}

/** Một dòng trong thẻ "Thành tích & Giải thưởng" */
export function SidebarAchievement({ title, year }: { title: string; year: string }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text">
        <Icon name="award" size={13} />
      </span>
      <span>
        <span className="block text-body font-semibold text-text">{title}</span>
        <span className="block text-caption text-muted">{year}</span>
      </span>
    </div>
  )
}

/** Nội dung thẻ "Đại diện kết nối" (hồ sơ doanh nghiệp) */
export function SidebarRepresentative({ name, contacts }: { name: string; contacts: ContactItem[] }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-ink">
          <Icon name="user" size={16} />
        </span>
        <span className="text-body font-semibold text-ink">{name || 'Chưa cập nhật'}</span>
      </div>
      <ProfileContact items={contacts} size="sm" className="mt-4" />
    </div>
  )
}
