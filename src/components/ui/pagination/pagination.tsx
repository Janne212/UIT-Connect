'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Icon from '../icon/icon'

export interface PaginationProps {
  /** Trang hiện tại (bắt đầu từ 1) */
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  /** Tổng số mục - cùng pageSize để tự tạo dòng "Hiển thị 1–6 trên 124 bài đăng" */
  totalItems?: number
  pageSize?: number
  /** Tên mục trong dòng tóm tắt, ví dụ "bài đăng", "sản phẩm" */
  itemLabel?: string
  /** Tự viết dòng tóm tắt riêng (ghi đè dòng tự tạo) */
  summary?: ReactNode
  /** Số trang hiện ở mỗi bên trang hiện tại */
  siblingCount?: number
  prevLabel?: string
  nextLabel?: string
  /** Nhãn cho nút "…" (bấm vào để nhập số trang cần tới) */
  jumpLabel?: string
  className?: string
}

type PageToken = number | 'gap-left' | 'gap-right'

/** Ví dụ: page 1 / 21 -> 1 2 … 21 */
export function getPageTokens(page: number, total: number, sibling = 1): PageToken[] {
  const set = new Set<number>([1, total])
  for (let p = page - sibling; p <= page + sibling; p++) {
    if (p >= 1 && p <= total) set.add(p)
  }
  const sorted = [...set].sort((a, b) => a - b)
  const tokens: PageToken[] = []
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1]
    if (prev !== undefined) {
      if (p - prev === 2) tokens.push(prev + 1)
      else if (p - prev > 2) tokens.push(i === sorted.length - 1 ? 'gap-right' : 'gap-left')
    }
    tokens.push(p)
  })
  return tokens
}

const boxClass =
  'inline-flex size-8 items-center justify-center rounded-[8px] border text-caption font-semibold transition-colors'

/** Ô "…": bấm vào thì thành ô nhập số trang. Enter = đi tới, Esc / bấm ra ngoài = huỷ */
function JumpBox({
  totalPages,
  label,
  onJump,
}: {
  totalPages: number
  label: string
  onJump: (page: number) => void
}) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  const close = () => {
    setEditing(false)
    setValue('')
  }

  if (!editing) {
    return (
      <button
        type="button"
        aria-label={`${label} (1-${totalPages})`}
        title={`${label} (1-${totalPages})`}
        onClick={() => setEditing(true)}
        className={`${boxClass} border-line bg-white text-text-2 hover:border-brand hover:text-brand`}
      >
        …
      </button>
    )
  }

  return (
    <input
      ref={inputRef}
      value={value}
      inputMode="numeric"
      aria-label={`${label} (1-${totalPages})`}
      placeholder="…"
      maxLength={String(totalPages).length}
      onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
      onBlur={close}
      onKeyDown={(e) => {
        // U-45: Esc chỉ đóng ô nhập trang, không đóng popup chứa phân trang
        if (e.key === 'Escape') {
          e.preventDefault()
          close()
        }
        if (e.key === 'Enter' && value !== '') {
          onJump(Number(value))
          close()
        }
      }}
      className="h-8 w-11 rounded-[8px] border border-brand bg-white text-center text-caption font-semibold text-ink outline-none ring-2 ring-brand/20 placeholder:text-muted"
    />
  )
}

export default function Pagination({
  page,
  totalPages,
  onPageChange,
  totalItems,
  pageSize,
  itemLabel = 'bài đăng',
  summary,
  siblingCount = 1,
  prevLabel = 'Trang trước',
  nextLabel = 'Trang sau',
  jumpLabel = 'Đi tới trang',
  className = '',
}: PaginationProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  // Chuyển trang xong thì cuộn về đầu danh sách (phần tử cha có data-scroll-anchor)
  const go = (p: number) => {
    const next = Math.min(Math.max(1, p), Math.max(1, totalPages))
    if (next === page) return
    onPageChange(next)
    const anchor = (rootRef.current?.closest('[data-scroll-anchor]') as HTMLElement | null) ?? null
    const top = anchor ? anchor.getBoundingClientRect().top + window.scrollY - 96 : 0
    if (!anchor || anchor.getBoundingClientRect().top < 80)
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }

  let text: ReactNode = summary
  if (text === undefined && totalItems !== undefined && pageSize) {
    const from = totalItems === 0 ? 0 : (page - 1) * pageSize + 1
    const to = Math.min(page * pageSize, totalItems)
    text = `Hiển thị ${from}-${to} trên ${totalItems} ${itemLabel}`
  }

  return (
    <div ref={rootRef} className={`flex flex-wrap items-center justify-between gap-3 py-3 ${className}`}>
      <p className="text-caption text-text-3">{text}</p>

      {totalPages >= 1 && (
        <nav aria-label="Phân trang" className="flex items-center gap-2">
          <button
            type="button"
            aria-label={prevLabel}
            disabled={page <= 1}
            onClick={() => go(page - 1)}
            className="inline-flex size-8 items-center justify-center rounded-[8px] text-text-3 transition-colors enabled:hover:bg-brand-softer enabled:hover:text-brand disabled:cursor-not-allowed disabled:text-line-strong"
          >
            <Icon name="chevron-left" size={16} />
          </button>

          {getPageTokens(page, totalPages, siblingCount).map((t) =>
            typeof t === 'number' ? (
              <button
                key={t}
                type="button"
                aria-current={t === page ? 'page' : undefined}
                onClick={() => go(t)}
                className={
                  t === page
                    ? `${boxClass} border-brand bg-brand text-on-brand`
                    : `${boxClass} border-line bg-white text-text-2 hover:border-brand hover:text-brand`
                }
              >
                {t}
              </button>
            ) : (
              <JumpBox key={t} totalPages={totalPages} label={jumpLabel} onJump={go} />
            ),
          )}

          <button
            type="button"
            aria-label={nextLabel}
            disabled={page >= totalPages}
            onClick={() => go(page + 1)}
            className="inline-flex size-8 items-center justify-center rounded-[8px] text-text-3 transition-colors enabled:hover:bg-brand-softer enabled:hover:text-brand disabled:cursor-not-allowed disabled:text-line-strong"
          >
            <Icon name="chevron-right" size={16} />
          </button>
        </nav>
      )}
    </div>
  )
}
