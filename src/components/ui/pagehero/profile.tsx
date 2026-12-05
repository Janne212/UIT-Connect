import type { ReactNode } from 'react'
import type { AvatarShape, AvatarTone } from '../avatar/avatar'
import ProfileContact, { type ContactItem } from '../card/profile-contact'
import ProfileMedia from './media'

export interface ProfileHeroProps {
  name: string
  subtitle?: ReactNode
  initials?: string
  avatarSrc?: string
  avatarTone?: AvatarTone
  avatarShape?: AvatarShape
  contacts?: ContactItem[]
  /** Nút dưới tên (chủ hồ sơ: "Thêm sản phẩm mới", "Chỉnh sửa hồ sơ") */
  actions?: ReactNode
  className?: string
}

/** Đầu trang hồ sơ sinh viên / doanh nghiệp (Figma: 10, 12) */
export default function ProfileHero({
  name,
  subtitle,
  initials,
  avatarSrc,
  avatarTone = 'brand',
  avatarShape = 'circle',
  contacts = [],
  actions,
  className = '',
}: ProfileHeroProps) {
  return (
    <section
      className={`flex flex-col gap-6 rounded-card border border-line bg-white px-6 py-8 shadow-card sm:flex-row sm:items-center sm:px-12 sm:py-10 ${className}`}
    >
      <ProfileMedia name={name} initials={initials} src={avatarSrc} tone={avatarTone} shape={avatarShape} />
      <div className="min-w-0 flex-1">
        <h1 className="text-title">{name}</h1>
        {subtitle && <p className="mt-1 text-body text-text">{subtitle}</p>}
        {actions && <div className="mt-5 flex flex-wrap gap-3">{actions}</div>}
      </div>
      {contacts.length > 0 && <ProfileContact items={contacts} className="sm:min-w-56" />}
    </section>
  )
}
