'use client'

import { useMemo, useState } from 'react'

/**
 * Trạng thái bộ lọc của trang danh sách:
 * - draft: đang chỉnh trong form (chưa áp dụng)
 * - applied: đã bấm "Áp dụng bộ lọc" -> dùng để lấy dữ liệu
 * Chip lĩnh vực ở dòng "Đang lọc" áp dụng ngay.
 */
export function useMarketplaceFilters<K extends string>(initial: Record<K, string>) {
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Record<K, string>>(initial)
  const [applied, setApplied] = useState<Record<K, string> & { query: string }>({ ...initial, query: '' })
  const [chips, setChips] = useState<string[]>([])
  const [page, setPage] = useState(1)

  return useMemo(
    () => ({
      query,
      setQuery,
      draft,
      setDraftValue: (key: string, value: string) => setDraft((d) => ({ ...d, [key as K]: value })),
      applied,
      chips,
      page,
      setPage,
      apply: () => {
        setApplied({ ...draft, query })
        setPage(1)
      },
      removeApplied: (key: string) => {
        setDraft((d) => ({ ...d, [key as K]: '' }))
        setApplied((a) => ({ ...a, [key as K]: '' }))
        setPage(1)
      },
      toggleChip: (chip: string) => {
        setChips((c) => (c.includes(chip) ? c.filter((x) => x !== chip) : [...c, chip]))
        setPage(1)
      },
    }),
    [query, draft, applied, chips, page],
  )
}
