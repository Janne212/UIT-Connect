'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import Icon from '../icon/icon'

export interface MenuItem {
  key: string
  label: ReactNode
  onSelect?: () => void
  href?: string
  /** Chữ đỏ (xóa, hủy) */
  danger?: boolean
  disabled?: boolean
}

export interface MenuProps {
  items: MenuItem[]
  /** Nhãn đọc cho nút mở menu */
  label?: string
  /** Nút mở tuỳ chỉnh; mặc định là dấu ⋮ */
  trigger?: ReactNode
  align?: 'left' | 'right'
  className?: string
}

/** Menu thả xuống (nút ⋮ trên bảng bài đăng, popup chi tiết kết nối, chi tiết nhóm) */
export default function Menu({
  items,
  label = 'Thêm thao tác',
  trigger,
  align = 'right',
  className = '',
}: MenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const visible = items.filter(Boolean)
  if (visible.length === 0) return null

  const itemClass = (item: MenuItem) =>
    `flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-body transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
      item.danger
        ? 'text-danger-strong hover:bg-danger-soft'
        : 'text-text hover:bg-brand-softer hover:text-brand'
    }`

  return (
    <div ref={ref} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((v) => !v)
        }}
        className="inline-flex size-8 items-center justify-center rounded-lg text-text-3 transition-colors hover:bg-surface hover:text-ink"
      >
        {trigger ?? <Icon name="more-vertical" size={18} />}
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          className={`absolute top-full z-40 mt-1 min-w-[200px] animate-pop-in rounded-control border border-line-2 bg-white p-1.5 shadow-pop ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {visible.map((item) =>
            item.href ? (
              <Link
                key={item.key}
                role="menuitem"
                href={item.href}
                className={itemClass(item)}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            ) : (
              <button
                key={item.key}
                role="menuitem"
                type="button"
                disabled={item.disabled}
                className={itemClass(item)}
                onClick={(e) => {
                  e.stopPropagation()
                  setOpen(false)
                  item.onSelect?.()
                }}
              >
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}
