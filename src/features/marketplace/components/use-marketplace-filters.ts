'use client'

import { useMemo, useState } from 'react'

/**
 * Trạng thái bộ lọc của trang danh sách:
 * - draft: đang chỉnh trong form (chưa áp dụng)
 * - applied: đã bấm "Áp dụng bộ lọc" (hoặc Enter ở ô tìm kiếm) -> dùng để lấy dữ liệu
 */
export function useMarketplaceFilters<K extends string>(initial: Record<K, string>) {
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Record<K, string>>(initial)
  const [applied, setApplied] = useState<Record<K, string> & { query: string }>({ ...initial, query: '' })
  const [page, setPage] = useState(1)

  return useMemo(
    () => ({
      query,
      setQuery,
      draft,
      setDraftValue: (key: string, value: string) => setDraft((d) => ({ ...d, [key as K]: value })),
      applied,
      page,
      setPage,
      apply: () => {
        setApplied({ ...draft, query: query.trim() })
        setPage(1)
      },
      removeApplied: (key: string) => {
        if (key === 'query') setQuery('')
        else setDraft((d) => ({ ...d, [key as K]: '' }))
        setApplied((a) => ({ ...a, [key]: '' }))
        setPage(1)
      },
    }),
    [query, draft, applied, page],
  )
}
