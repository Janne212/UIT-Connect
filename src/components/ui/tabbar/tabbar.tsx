'use client'

import Link from 'next/link'
import { useId, useState, type ReactNode } from 'react'
import { LayoutGroup, motion, type Transition } from 'framer-motion'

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

// Lò xo đủ "đặc" để không nảy quá đà (không giật), đủ nhanh để theo kịp chuột
const SLIDE: Transition = { type: 'spring', stiffness: 420, damping: 36, mass: 0.85 }

/**
 * Thanh tab.
 * U-08: nền của tab (pill) / gạch chân (underline) là MỘT phần tử dùng chung layoutId của Framer Motion nên trượt liên
 * tục từ tab cũ sang tab mới thay vì tắt ở tab cũ rồi bật ở tab mới. Với pill, nền đi theo tab đang rê chuột / focus bàn
 * phím và trượt về tab đang chọn khi rời chuột. Chữ của mọi tab chiếm sẵn chỗ của chữ đậm nên đổi tab không làm xê dịch.
 */
export default function TabBar({
  items,
  activeKey,
  onChange,
  variant = 'pill',
  ariaLabel,
  className = '',
}: TabBarProps) {
  const groupId = useId()
  const [hovered, setHovered] = useState<string | null>(null)
  const isPill = variant === 'pill'
  const hasLinks = items.some((i) => i.href)
  // Tab đang có nền: pill theo chuột (nếu có), không thì theo tab đang chọn
  const highlighted = isPill && hovered && items.some((i) => i.key === hovered) ? hovered : activeKey

  const itemClass = (active: boolean, lit: boolean, disabled?: boolean) =>
    [
      'relative inline-flex items-center justify-center whitespace-nowrap outline-offset-2 transition-colors duration-200',
      isPill ? 'text-body rounded-pill px-5 py-2.5' : 'text-body border-b-2 border-transparent px-0.5 pt-1 pb-2.5',
      active || lit ? 'text-brand' : 'text-text-strong hover:text-brand',
      disabled ? 'pointer-events-none opacity-50' : 'cursor-pointer',
    ].join(' ')

  const containerClass = isPill
    ? 'relative inline-flex items-center gap-2 rounded-pill bg-white p-1'
    : 'relative flex items-center gap-4 border-b border-line sm:gap-7'

  const body = (item: TabItem, active: boolean, lit: boolean) => (
    <>
      {lit &&
        (isPill ? (
          <motion.span
            layoutId="tab-pill"
            transition={SLIDE}
            aria-hidden
            className={`absolute inset-0 rounded-pill transition-[background-color,box-shadow] duration-200 ${
              active
                ? 'bg-brand-soft shadow-[0_0_5px_rgba(29,78,216,0.15)]'
                : 'bg-brand-soft/60 shadow-[0_0_4px_rgba(29,78,216,0.08)]'
            }`}
          />
        ) : (
          <motion.span
            layoutId="tab-underline"
            transition={SLIDE}
            aria-hidden
            className="absolute inset-x-0 -bottom-[2px] h-0.5 rounded-full bg-brand"
          />
        ))}
      {/* Chữ đậm vô hình giữ chỗ: chữ thường / chữ đậm cùng một độ rộng -> tab không đổi kích thước */}
      <span className="relative z-[1] grid">
        <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">
          {item.label}
        </span>
        <span className={`col-start-1 row-start-1 text-center ${active ? 'font-semibold' : 'font-medium'}`}>
          {item.label}
        </span>
      </span>
    </>
  )

  const hoverProps = (key: string, disabled?: boolean) =>
    isPill && !disabled
      ? {
          onMouseEnter: () => setHovered(key),
          onFocus: () => setHovered(key),
          onBlur: () => setHovered(null),
        }
      : {}

  return (
    <div
      className={`${containerClass} ${className}`}
      role={hasLinks ? undefined : 'tablist'}
      aria-label={ariaLabel}
      onMouseLeave={() => setHovered(null)}
    >
      <LayoutGroup id={groupId}>
        {items.map((item) => {
          const active = item.key === activeKey
          const lit = item.key === highlighted
          if (item.href) {
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => onChange?.(item.key)}
                className={itemClass(active, lit, item.disabled)}
                {...hoverProps(item.key, item.disabled)}
              >
                {body(item, active, lit)}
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
              className={itemClass(active, lit, item.disabled)}
              {...hoverProps(item.key, item.disabled)}
            >
              {body(item, active, lit)}
            </button>
          )
        })}
      </LayoutGroup>
    </div>
  )
}
