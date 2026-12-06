'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'

export interface TabItem {
  key: string
  label: ReactNode
  /** Có href thì tab là liên kết (dùng cho thanh điều hướng header) */
  href?: string
  disabled?: boolean
}

export type TabBarVariant = 'pill' | 'underline'

export interface TabBarProps {
  items: TabItem[]
  /** key của tab đang chọn */
  activeKey: string
  onChange?: (key: string) => void
  /** pill: viên thuốc trên nền trắng (header) | underline: gạch chân (tab trong trang hồ sơ) */
  variant?: TabBarVariant
  /** Nhãn đọc cho cả thanh tab */
  ariaLabel?: string
  className?: string
}

export default function TabBar({
  items,
  activeKey,
  onChange,
  variant = 'pill',
  ariaLabel,
  className = '',
}: TabBarProps) {
  const isPill = variant === 'pill'
  const hasLinks = items.some((i) => i.href)

  const itemClass = (active: boolean, disabled?: boolean) =>
    [
      'inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150',
      isPill ? 'text-body rounded-pill px-5 py-2.5' : 'text-body border-b-2 px-0.5 pt-1 pb-2.5',
      active
        ? isPill
          ? 'bg-brand-soft font-semibold text-brand shadow-[0_0_5px_rgba(29,78,216,0.15)]'
          : 'border-brand font-semibold text-brand'
        : isPill
          ? 'font-medium text-text-strong hover:text-brand'
          : 'border-transparent font-medium text-text-strong hover:text-brand',
      disabled ? 'pointer-events-none opacity-50' : 'cursor-pointer',
    ].join(' ')

  const containerClass = isPill
    ? 'inline-flex items-center gap-2 rounded-pill bg-white p-1'
    : 'flex items-center gap-4 border-b border-line sm:gap-7'

  return (
    <div
      className={`${containerClass} ${className}`}
      role={hasLinks ? undefined : 'tablist'}
      aria-label={ariaLabel}
    >
      {items.map((item) => {
        const active = item.key === activeKey
        if (item.href) {
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              onClick={() => onChange?.(item.key)}
              className={itemClass(active, item.disabled)}
            >
              {item.label}
            </Link>
          )
        }
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange?.(item.key)}
            className={itemClass(active, item.disabled)}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
