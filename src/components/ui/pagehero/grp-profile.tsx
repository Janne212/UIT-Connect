import type { ReactNode } from 'react'
import { getInitials } from '../avatar/avatar'
import ProfileMedia from './media'

export interface GroupProfileHeroProps {
  name: string
  memberCount: number
  description?: string
  actions?: ReactNode
  className?: string
}

/** Đầu trang hồ sơ nhóm (Figma: 14. Hồ sơ nhóm) */
export default function GroupProfileHero({
  name,
  memberCount,
  description,
  actions,
  className = '',
}: GroupProfileHeroProps) {
  const short = name.replace(/^Nhóm\s+/i, '')
  return (
    <section
      className={`flex flex-col items-center gap-4 rounded-card border border-line bg-white px-5 py-6 text-center shadow-card sm:flex-row sm:items-center sm:gap-6 sm:px-10 sm:py-8 sm:text-left ${className}`}
    >
      <ProfileMedia name={name} initials={getInitials(short)} />
      <div className="min-w-0 flex-1">
        <h1 className="text-title max-sm:text-[22px] max-sm:leading-8">{name}</h1>
        <p className="mt-1 text-body text-text">{memberCount} thành viên</p>
        {description && <p className="mt-2 max-w-2xl text-body text-text-3">{description}</p>}
      </div>
      {actions && <div className="flex gap-3">{actions}</div>}
    </section>
  )
}
