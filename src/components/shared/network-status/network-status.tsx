'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Icon from '@/components/ui/icon/icon'
import { usePresence } from '@/hooks/use-presence'
import { invalidate } from '@/api/mock/db'

/** Khung chờ hiện quá chừng này mà chưa có dữ liệu thì báo mạng chậm */
const SLOW_AFTER = 6000

// U-39: số vùng đang chờ dữ liệu (SkeletonRegion đang hiện) và thời điểm bắt đầu chờ
let waiting = 0
let since = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribeWaiting = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** Khung chờ gọi khi hiện, tự gỡ khi nội dung đã tải xong (khung chờ biến mất) */
export function useLoadingSignal() {
  useEffect(() => {
    if (waiting++ === 0) since = Date.now()
    emit()
    return () => {
      waiting--
      emit()
    }
  }, [])
}

const subscribeOnline = (l: () => void) => {
  window.addEventListener('online', l)
  window.addEventListener('offline', l)
  return () => {
    window.removeEventListener('online', l)
    window.removeEventListener('offline', l)
  }
}

type State = 'offline' | 'back' | 'slow'

const VIEW: Record<State, { text: string; tone: string }> = {
  offline: {
    text: 'Mất kết nối mạng. Trang sẽ tự tải lại dữ liệu khi có mạng.',
    tone: 'border-danger/30 bg-danger-soft text-danger',
  },
  back: { text: 'Đã kết nối lại', tone: 'border-success/30 bg-success-soft text-success' },
  slow: { text: 'Mạng chậm, vẫn đang tải…', tone: 'border-line bg-white text-text-2' },
}

/**
 * U-39: dải nhỏ ngay dưới header báo tình trạng mạng (đặt một lần trong Providers):
 * - mất mạng: "Mất kết nối mạng…" cho đến khi có mạng lại;
 * - có mạng lại: "Đã kết nối lại" trong 3 giây, đồng thời mọi màn hình đọc lại dữ liệu (màn hình đang báo
 *   "Không tải được dữ liệu" tự hết lỗi, không phải bấm Thử lại);
 * - khung chờ hiện quá 6 giây: "Mạng chậm, vẫn đang tải…".
 */
export default function NetworkStatus() {
  const loading = useSyncExternalStore(
    subscribeWaiting,
    () => waiting > 0,
    () => false,
  )
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  )
  const [slow, setSlow] = useState(false)
  const [back, setBack] = useState(false)
  const wasOffline = useRef(false)

  useEffect(() => {
    if (!loading) {
      setSlow(false)
      return
    }
    const id = window.setTimeout(() => setSlow(true), Math.max(0, SLOW_AFTER - (Date.now() - since)))
    return () => window.clearTimeout(id)
  }, [loading])

  useEffect(() => {
    if (!online) {
      wasOffline.current = true
      setBack(false)
      return
    }
    if (!wasOffline.current) return
    wasOffline.current = false
    invalidate()
    setBack(true)
    const id = window.setTimeout(() => setBack(false), 3000)
    return () => window.clearTimeout(id)
  }, [online])

  const state: State | null = !online ? 'offline' : back ? 'back' : slow ? 'slow' : null
  // giữ nội dung cũ trong lúc chạy hiệu ứng đóng
  const last = useRef<State>('slow')
  if (state) last.current = state
  const presence = usePresence(state !== null, 160)
  const view = VIEW[state ?? last.current]

  return (
    <div
      role="status"
      className="pointer-events-none fixed top-[calc(var(--header-h)+12px)] left-1/2 z-[60] w-max max-w-[calc(100%-24px)] -translate-x-1/2"
    >
      {presence.mounted && (
        <p
          className={`flex items-center gap-2 rounded-pill border px-4 py-2 text-small font-semibold shadow-pop ${view.tone} ${
            presence.closing ? 'animate-pop-out' : 'animate-pop-in'
          }`}
        >
          {(state ?? last.current) === 'slow' ? (
            <span aria-hidden="true" className="flex items-center gap-1">
              <span className="size-1 animate-dot-wave rounded-full bg-brand motion-reduce:animate-none" />
              <span className="size-1 animate-dot-wave rounded-full bg-brand [animation-delay:0.15s] motion-reduce:animate-none" />
              <span className="size-1 animate-dot-wave rounded-full bg-brand [animation-delay:0.3s] motion-reduce:animate-none" />
            </span>
          ) : (
            <Icon name={(state ?? last.current) === 'offline' ? 'wifi-off' : 'check-circle'} size={16} />
          )}
          {view.text}
        </p>
      )}
    </div>
  )
}
