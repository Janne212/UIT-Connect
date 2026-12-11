'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../icon/icon'
import { usePresence } from '@/hooks/use-presence'
import { useEscapeLayer, useFocusTrap, useScrollLock } from '@/hooks/use-layer'

export type ModalSize = 'sm' | 'md' | 'lg'

export interface ModalProps {
  open: boolean
  onClose: () => void
  /** Tiêu đề trên cùng (ví dụ "Chi tiết kết nối", "Hủy kết nối") */
  title?: ReactNode
  /** sm = 320px (xác nhận), md = 520px (form lý do), lg = 680px (chi tiết) */
  size?: ModalSize
  /** Hàng nút dưới cùng (có viền trên) */
  footer?: ReactNode
  /** Ẩn nút X */
  hideClose?: boolean
  /** Không đóng khi bấm nền mờ (form đang nhập dở) */
  persistent?: boolean
  /** Giữ chiều cao cố định (popup có tab, đổi tab không bị co giãn) */
  fixedHeight?: boolean
  children?: ReactNode
  className?: string
  bodyClassName?: string
}

const sizes: Record<ModalSize, string> = {
  sm: 'max-w-[320px]',
  md: 'max-w-[520px]',
  lg: 'max-w-[680px]',
}

/**
 * Modal - khung popup dùng chung (Figma: các "Cửa sổ ...").
 * Đóng bằng Esc, nút X hoặc bấm nền mờ. Khoá cuộn trang khi mở.
 * U-35: đóng cũng có hiệu ứng (nền mờ đi, khung thu nhỏ nhẹ) thay vì biến mất ngay; lúc đóng vẫn vẽ nội dung cũ
 * (nơi gọi thường xoá dữ liệu ngay khi đóng) để khung không bị co lại giữa chừng.
 */
export default function Modal({
  open,
  onClose,
  title,
  size = 'md',
  footer,
  hideClose = false,
  persistent = false,
  fixedHeight = false,
  children,
  className = '',
  bodyClassName = '',
}: ModalProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const { mounted, closing } = usePresence(open, 180)
  const last = useRef({ title, footer, children })
  if (open) last.current = { title, footer, children }
  const view = open ? { title, footer, children } : last.current

  // U-45: Esc chỉ đóng popup trên cùng (popup chồng popup, menu trong popup); khóa cuộn có đếm; Tab đi vòng trong popup
  useEscapeLayer(open, () => onCloseRef.current())
  useScrollLock(open)
  useFocusTrap(open, panelRef)
  useEffect(() => {
    if (!open) return
    const prevFocus = document.activeElement as HTMLElement | null
    panelRef.current?.focus()
    return () => {
      // nút mở popup có thể đã biến mất (menu ⋮ đã đóng): chỉ trả focus khi nó còn trên trang
      if (prevFocus?.isConnected) prevFocus.focus?.()
    }
  }, [open])

  if (!mounted || typeof document === 'undefined') return null

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 ${closing ? 'pointer-events-none' : ''}`}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-overlay/30 backdrop-blur-[2px] ${closing ? 'animate-fade-out' : 'animate-fade-in'}`}
        onClick={persistent ? undefined : onClose}
      />
      <div
        ref={panelRef}
        data-layer={open ? '' : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={view.title ? titleId : undefined}
        tabIndex={-1}
        className={`relative flex max-h-[calc(100dvh-24px)] w-full ${closing ? 'animate-pop-out' : 'animate-pop-in'} flex-col overflow-hidden rounded-modal bg-white shadow-modal outline-none sm:max-h-[calc(100dvh-48px)] ${
          fixedHeight ? 'h-[min(600px,calc(100dvh-24px))]' : ''
        } ${sizes[size]} ${className}`}
      >
        {(view.title || !hideClose) && (
          <div className="flex shrink-0 items-center justify-between gap-4 px-4 pt-4 pb-2 sm:px-5">
            {view.title ? (
              <h2 id={titleId} className="font-sans text-subtitle font-semibold text-text">
                {view.title}
              </h2>
            ) : (
              <span />
            )}
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="-mr-1.5 inline-flex size-8 items-center justify-center rounded-full text-text-3 transition-colors hover:bg-surface hover:text-ink"
              >
                <Icon name="x" size={18} />
              </button>
            )}
          </div>
        )}
        <div className={`min-h-0 flex-1 overflow-y-auto px-4 pb-5 sm:px-5 ${bodyClassName}`}>{view.children}</div>
        {view.footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-line-2 px-4 py-3 sm:px-5">
            {view.footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
