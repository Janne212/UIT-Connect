'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../icon/icon'

export type ModalSize = 'sm' | 'md' | 'lg'

export interface ModalProps {
  open: boolean
  onClose: () => void
  /** Tiêu đề trên cùng (ví dụ "Chi tiết kết nối", "Hủy kết nối") */
  title?: ReactNode
  /** sm = 360px (xác nhận), md = 600px (form lý do), lg = 800px (chi tiết) */
  size?: ModalSize
  /** Hàng nút dưới cùng (có viền trên) */
  footer?: ReactNode
  /** Ẩn nút X */
  hideClose?: boolean
  /** Không đóng khi bấm nền mờ (form đang nhập dở) */
  persistent?: boolean
  children?: ReactNode
  className?: string
  bodyClassName?: string
}

const sizes: Record<ModalSize, string> = {
  sm: 'max-w-[360px]',
  md: 'max-w-[600px]',
  lg: 'max-w-[800px]',
}

/**
 * Modal - khung popup dùng chung (Figma: các "Cửa sổ ...").
 * Đóng bằng Esc, nút X hoặc bấm nền mờ. Khoá cuộn trang khi mở.
 */
export default function Modal({
  open,
  onClose,
  title,
  size = 'md',
  footer,
  hideClose = false,
  persistent = false,
  children,
  className = '',
  bodyClassName = '',
}: ModalProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    const prevFocus = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
      prevFocus?.focus?.()
    }
  }, [open])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        aria-hidden="true"
        className="absolute inset-0 animate-fade-in bg-ink/30 backdrop-blur-[2px]"
        onClick={persistent ? undefined : onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={`relative flex max-h-[calc(100vh-48px)] w-full animate-pop-in flex-col overflow-hidden rounded-modal bg-white shadow-modal outline-none ${sizes[size]} ${className}`}
      >
        {(title || !hideClose) && (
          <div className="flex shrink-0 items-center justify-between gap-4 px-6 pt-5 pb-3">
            {title ? (
              <h2 id={titleId} className="font-sans text-heading font-semibold text-text">
                {title}
              </h2>
            ) : (
              <span />
            )}
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="-mr-2 inline-flex size-9 items-center justify-center rounded-full text-text-3 transition-colors hover:bg-surface hover:text-ink"
              >
                <Icon name="x" size={20} />
              </button>
            )}
          </div>
        )}
        <div className={`min-h-0 flex-1 overflow-y-auto px-6 pb-6 ${bodyClassName}`}>{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-line-2 px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
