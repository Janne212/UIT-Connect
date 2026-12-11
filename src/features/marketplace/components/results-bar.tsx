'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { motion } from 'framer-motion'
import Icon, { type IconName } from '@/components/ui/icon/icon'
import Skeleton from '@/components/ui/skeleton/skeleton'

export type ListLayout = 'grid' | 'list'

const STORAGE_KEY = 'uit-connect:list-layout'
const listeners = new Set<() => void>()

function readLayout(): ListLayout {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}

/** U-16: kiểu hiển thị danh sách (thẻ / danh sách), nhớ trong trình duyệt và dùng chung cho hai trang danh sách */
export function useListLayout() {
  const layout = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    readLayout,
    () => 'grid' as ListLayout,
  )
  const setLayout = useCallback((next: ListLayout) => {
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* trình duyệt chặn localStorage: chỉ đổi trong phiên này */
    }
    listeners.forEach((l) => l())
  }, [])
  return [layout, setLayout] as const
}

const OPTIONS: { value: ListLayout; label: string; icon: IconName }[] = [
  { value: 'grid', label: 'Dạng thẻ', icon: 'layout-grid' },
  { value: 'list', label: 'Dạng danh sách', icon: 'list' },
]

/**
 * U-16: dòng ngay dưới ô tìm kiếm: "Hiển thị 1–12 trên 48 bài đăng" + nút đổi dạng thẻ / danh sách.
 * Trên điện thoại thẻ luôn ở dạng gọn nằm ngang nên không hiện nút đổi.
 */
export default function ResultsBar({
  page,
  pageSize,
  total,
  itemLabel,
  loading,
  layout,
  onLayoutChange,
}: {
  page: number
  pageSize: number
  total: number | undefined
  itemLabel: string
  loading?: boolean
  layout: ListLayout
  onLayoutChange: (layout: ListLayout) => void
}) {
  const from = total ? (page - 1) * pageSize + 1 : 0
  const to = total ? Math.min(page * pageSize, total) : 0
  return (
    <div className="flex min-h-9 items-center justify-between gap-3">
      <p className="text-small text-text-2" aria-live="polite">
        {total === undefined || loading ? (
          // U-39: khung chờ có vệt sáng chạy qua (thay khối nhấp nháy)
          <>
            <Skeleton inline className="h-3 w-48 rounded-full" />
            <span className="sr-only">Đang tải</span>
          </>
        ) : total === 0 ? (
          `Không có ${itemLabel} phù hợp`
        ) : (
          <>
            Hiển thị{' '}
            <span className="font-semibold text-ink tabular-nums">
              {from}-{to}
            </span>{' '}
            trên <span className="font-semibold text-ink tabular-nums">{total}</span> {itemLabel}
          </>
        )}
      </p>
      <div
        role="radiogroup"
        aria-label="Kiểu hiển thị"
        className="hidden items-center gap-0.5 rounded-control border border-line bg-white p-0.5 shadow-card sm:flex"
      >
        {OPTIONS.map((o) => {
          const active = layout === o.value
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              title={o.label}
              onClick={() => onLayoutChange(o.value)}
              className={`relative inline-flex h-8 items-center gap-1.5 rounded-[6px] px-2.5 text-caption font-semibold transition-colors ${
                active ? 'text-brand' : 'text-text-3 hover:text-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="results-layout-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  className="absolute inset-0 rounded-[6px] bg-brand-soft"
                />
              )}
              <Icon name={o.icon} size={16} className="relative" />
              <span className="relative hidden md:inline">{o.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
