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
      className={`flex flex-col items-center gap-4 rounded-card border border-line bg-white px-5 py-6 text-center shadow-card sm:flex-row sm:items-center sm:gap-6 sm:px-10 sm:py-8 sm:text-left ${className}`}
    >
      <ProfileMedia name={name} initials={initials} src={avatarSrc} tone={avatarTone} shape={avatarShape} />
      <div className="min-w-0 flex-1">
        <h1 className="text-title max-sm:text-[22px] max-sm:leading-8">{name}</h1>
        {subtitle && <p className="mt-1 text-body text-text">{subtitle}</p>}
        {actions && (
          <div className="mt-4 flex justify-center gap-2 sm:justify-start sm:gap-3 [&>*]:max-sm:h-8 [&>*]:max-sm:px-3 [&>*]:max-sm:text-caption">
            {actions}
          </div>
        )}
      </div>
      {contacts.length > 0 && (
        <ProfileContact items={contacts} className="self-stretch text-left sm:min-w-52 sm:self-auto" />
      )}
    </section>
  )
}
