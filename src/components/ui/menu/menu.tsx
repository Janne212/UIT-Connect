'use client'

import Link from 'next/link'
import { useCallback, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../icon/icon'
import { dropdownItemClass, dropdownMotion, dropdownPanelClass, useFloating } from './use-floating'
import { usePresence } from '@/hooks/use-presence'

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
  className?: string
}

/**
 * Menu thao tác (nút ⋮ trên bảng bài đăng, popup chi tiết kết nối, chi tiết nhóm).
 * Mở sang bên phải nút, nổi trên mọi thứ (không bị bảng cắt, không làm hiện thanh cuộn).
 */
export default function Menu({ items, label = 'Thêm thao tác', trigger, className = '' }: MenuProps) {
  const [open, setOpen] = useState(false)
  // U-35: giữ khung thêm một lúc khi đóng để chạy hiệu ứng đóng
  const panel = usePresence(open, 160)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const close = useCallback(() => setOpen(false), [])
  const style = useFloating(open, triggerRef, panelRef, 'right-start', close)

  if (items.length === 0) return null

  return (
    <div className={`inline-flex ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((v) => !v)
        }}
        className={`inline-flex size-8 items-center justify-center rounded-lg transition-colors hover:bg-surface hover:text-ink ${
          open ? 'bg-surface text-ink' : 'text-text-3'
        }`}
      >
        {trigger ?? <Icon name="more-vertical" size={17} />}
      </button>
      {panel.mounted &&
        createPortal(
          <div
            ref={panelRef}
            id={id}
            role="menu"
            onClick={(e) => e.stopPropagation()}
            style={
              style
                ? { top: style.top, left: style.left, maxHeight: style.maxHeight }
                : { visibility: 'hidden' }
            }
            className={`${dropdownPanelClass} ${dropdownMotion(panel.closing)} min-w-[190px]`}
          >
            {items.map((item) =>
              item.href ? (
                <Link
                  key={item.key}
                  role="menuitem"
                  href={item.href}
                  className={dropdownItemClass(false, item.danger)}
                  onClick={close}
                >
                  {item.label}
                </Link>
              ) : (
                <button
                  key={item.key}
                  role="menuitem"
                  type="button"
                  disabled={item.disabled}
                  className={dropdownItemClass(false, item.danger)}
                  onClick={() => {
                    close()
                    item.onSelect?.()
                  }}
                >
                  {item.label}
                </button>
              ),
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}
