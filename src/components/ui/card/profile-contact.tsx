import Icon, { type IconName } from '../icon/icon'

export interface ContactItem {
  icon: IconName
  label: string
  href?: string
}

export interface ProfileContactProps {
  items: ContactItem[]
  /** sm: 13px (thẻ Đại diện kết nối), md: 14px (đầu trang hồ sơ) */
  size?: 'sm' | 'md'
  className?: string
}

/** Danh sách liên hệ có icon (email, điện thoại, website, github...) */
export default function ProfileContact({ items, size = 'md', className = '' }: ProfileContactProps) {
  const visible = items.filter((i) => i.label)
  if (visible.length === 0) return null
  return (
    <ul
      className={`flex flex-col gap-2 ${size === 'sm' ? 'text-small' : 'text-body'} text-text-2 ${className}`}
    >
      {visible.map((c) => (
        <li key={`${c.icon}-${c.label}`} className="flex min-w-0 items-center gap-2.5">
          <Icon name={c.icon} size={size === 'sm' ? 14 : 16} className="text-text-3" />
          {c.href ? (
            <a
              href={c.href}
              target="_blank"
              rel="noreferrer"
              className="truncate transition-colors hover:text-brand"
            >
              {c.label}
            </a>
          ) : (
            <span className="truncate">{c.label}</span>
          )}
        </li>
      ))}
    </ul>
  )
}

/** Tạo link đúng cho từng loại liên hệ */
export function contactHref(icon: IconName, value: string) {
  if (!value) return undefined
  if (icon === 'mail') return `mailto:${value}`
  if (icon === 'phone') return `tel:${value.replace(/[^\d+]/g, '')}`
  if (icon === 'globe' || icon === 'code') return value.startsWith('http') ? value : `https://${value}`
  return undefined
}
