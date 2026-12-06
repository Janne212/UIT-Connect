'use client'

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import Icon from '../icon/icon'

export type ToastTone = 'success' | 'info' | 'danger'

export interface ToastItem {
  id: number
  message: ReactNode
  tone: ToastTone
}

interface ToastContextValue {
  show: (message: ReactNode, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const toneClass: Record<ToastTone, string> = {
  success: 'text-success',
  info: 'text-brand',
  danger: 'text-danger',
}

const toneIcon = { success: 'check-circle', info: 'bell', danger: 'alert-circle' } as const

/**
 * Thông báo nổi tự tắt sau 3,5 giây
 * (Figma: "Thông báo gửi thành công", "5. Cửa sổ thông báo bài đăng lưu nháp").
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const show = useCallback((message: ReactNode, tone: ToastTone = 'success') => {
    const id = Date.now() + Math.random()
    setItems((list) => [...list, { id, message, tone }])
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 3500)
  }, [])

  const value = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex flex-col items-center gap-2 px-4"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex max-w-[400px] animate-slide-up items-start gap-3 rounded-card bg-white px-5 py-4 text-body text-text shadow-modal"
          >
            <Icon name={toneIcon[t.tone]} size={20} className={`mt-0.5 ${toneClass[t.tone]}`} />
            <div className="leading-5">{t.message}</div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast phải nằm trong <ToastProvider>')
  return ctx
}
