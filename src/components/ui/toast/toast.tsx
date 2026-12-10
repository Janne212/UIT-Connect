'use client'

import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import Icon from '../icon/icon'

export type ToastTone = 'success' | 'info' | 'danger'

export interface ToastOptions {
  /** Ảnh / avatar / biểu tượng bên trái (mặc định: icon theo tone) */
  leading?: ReactNode
  /** Bấm vào thông báo thì mở trang này */
  href?: string
  /** Thời gian hiện (ms). 0 = không tự tắt */
  duration?: number
}

interface ToastItem extends ToastOptions {
  id: number
  message: ReactNode
  tone: ToastTone
  leaving?: boolean
}

interface ToastContextValue {
  show: (message: ReactNode, tone?: ToastTone, options?: ToastOptions) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const toneIcon = {
  success: { name: 'check-circle', cls: 'bg-success-soft text-success' },
  info: { name: 'bell', cls: 'bg-brand-soft text-brand' },
  danger: { name: 'alert-circle', cls: 'bg-danger-soft text-danger-strong' },
} as const

const MAX = 4

/**
 * Thông báo nổi ở góc DƯỚI bên phải (U-12, trước ở góc trên che header): chào mừng khi đăng nhập, thông báo mới,
 * kết quả thao tác (đã gửi, đã lưu...) và lỗi. Tự tắt sau ~4,5 giây, có nút X để tắt sớm.
 * Mọi thông báo cùng một chiều rộng và cùng cách căn (biểu tượng 36px + chữ căn trái, tối đa 2 dòng) nên
 * nhiều thông báo xếp chồng vẫn thẳng hàng; thông báo mới nhất nằm dưới cùng, gần góc màn hình.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)))
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 180)
  }, [])

  const show = useCallback<ToastContextValue['show']>(
    (message, tone = 'success', options = {}) => {
      const id = ++seq.current
      setItems((list) => [...list.slice(-(MAX - 1)), { id, message, tone, ...options }])
      const duration = options.duration ?? (tone === 'danger' ? 6000 : 4500)
      if (duration > 0) setTimeout(() => dismiss(id), duration)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        // U-24: khi nút "Lên đầu trang" đang hiện (html[data-back-to-top]) thì đẩy thông báo lên trên nút
        className="pointer-events-none fixed right-3 bottom-3 z-[60] flex w-[min(360px,calc(100%-24px))] flex-col items-stretch gap-2.5 transition-[bottom] duration-200 sm:right-5 sm:bottom-5 [html[data-back-to-top]_&]:bottom-[68px] sm:[html[data-back-to-top]_&]:bottom-[80px]"
      >
        {items.map((t) => {
          const icon = toneIcon[t.tone]
          return (
            <div
              key={t.id}
              role={t.tone === 'danger' ? 'alert' : 'status'}
              onClick={
                t.href
                  ? () => {
                      dismiss(t.id)
                      router.push(t.href!)
                    }
                  : undefined
              }
              className={`pointer-events-auto relative flex min-h-[64px] w-full items-center gap-3 overflow-hidden rounded-card border border-line bg-white py-3 pr-10 pl-4 text-body text-text shadow-pop transition-all duration-200 ${
                t.leaving ? 'translate-x-6 opacity-0' : 'animate-toast-in'
              } ${t.href ? 'cursor-pointer hover:border-brand/40' : ''}`}
            >
              {/* Vạch màu bên trái theo loại thông báo (không làm lệch nội dung như viền dày) */}
              <span
                aria-hidden
                className={`absolute inset-y-0 left-0 w-1 ${t.tone === 'danger' ? 'bg-danger-strong' : t.tone === 'success' ? 'bg-success' : 'bg-brand'}`}
              />
              <span className="grid size-9 shrink-0 place-items-center">
                {t.leading ?? (
                  <span className={`grid size-9 place-items-center rounded-full ${icon.cls}`}>
                    <Icon name={icon.name} size={18} />
                  </span>
                )}
              </span>
              {/* Tối đa 2 dòng, căn trái; dài hơn thì hiện "…".
                  U-45: thông báo có liên kết thì phần chữ là nút để dùng được bằng bàn phím
                  (Enter / Space bắn sự kiện click, nổi lên khung ngoài để chuyển trang) */}
              {t.href ? (
                <button
                  type="button"
                  className="line-clamp-2 min-w-0 flex-1 cursor-pointer rounded-[4px] text-left leading-5 outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                  title={typeof t.message === 'string' ? t.message : undefined}
                >
                  {t.message}
                </button>
              ) : (
                <div
                  className="line-clamp-2 min-w-0 flex-1 text-left leading-5"
                  title={typeof t.message === 'string' ? t.message : undefined}
                >
                  {t.message}
                </div>
              )}
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={(e) => {
                  e.stopPropagation()
                  dismiss(t.id)
                }}
                className="absolute top-2 right-2 inline-flex size-7 items-center justify-center rounded-full text-text-3 transition-colors hover:bg-surface hover:text-ink"
              >
                <Icon name="x" size={16} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast phải nằm trong <ToastProvider>')
  return ctx
}
