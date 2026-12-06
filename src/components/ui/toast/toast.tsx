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
 * Thông báo nổi ở góc trên bên phải: chào mừng khi đăng nhập, thông báo mới,
 * kết quả thao tác (đã gửi, đã lưu...) và lỗi. Tự tắt sau ~4,5 giây, có nút X để tắt sớm.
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
        className="pointer-events-none fixed top-[68px] right-3 z-[60] flex w-[min(340px,calc(100%-24px))] flex-col gap-2.5 sm:right-5"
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
              className={`pointer-events-auto relative flex min-h-[68px] w-full items-center gap-3 rounded-card border border-line bg-white py-3 pr-10 pl-3.5 text-body text-text shadow-pop transition-all duration-200 ${
                t.leaving ? 'translate-x-4 opacity-0' : 'animate-slide-up'
              } ${t.href ? 'cursor-pointer hover:border-brand-soft' : ''} ${t.tone === 'danger' ? 'border-l-4 border-l-danger-strong' : ''}`}
            >
              {t.leading ?? (
                <span className={`grid size-9 shrink-0 place-items-center rounded-full ${icon.cls}`}>
                  <Icon name={icon.name} size={18} />
                </span>
              )}
              {/* Tối đa 2 dòng, chia đều độ dài các dòng; dài hơn thì hiện "…" */}
              <div
                className="line-clamp-2 min-w-0 flex-1 leading-5 text-balance"
                title={typeof t.message === 'string' ? t.message : undefined}
              >
                {t.message}
              </div>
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
