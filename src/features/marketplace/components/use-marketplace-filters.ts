'use client'

import { useEffect, useMemo, useState } from 'react'
import type { AppliedFilter, FilterValue } from '@/components/ui/filter-panel/active'

/**
 * Trạng thái bộ lọc của trang danh sách:
 * - draft: đang chỉnh trong form (chưa áp dụng)
 * - applied: đã bấm "Áp dụng bộ lọc" (hoặc Enter ở ô tìm kiếm) -> dùng để lấy dữ liệu
 * U-19: bộ lọc chọn nhiều (Lĩnh vực, Kỹ năng) có giá trị là mảng; bỏ từng giá trị ở dòng "Đang lọc".
 * D-03: ô tìm kiếm tự lọc khi ngừng gõ (không cần Enter), kể cả từ gõ dở ("h", "Nguy"): server tìm theo tiền tố.
 */
export function useMarketplaceFilters<V extends Record<string, FilterValue>>(initial: V) {
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<V>(initial)
  const [applied, setApplied] = useState<V & { query: string }>({ ...initial, query: '' })
  const [page, setPage] = useState(1)

  useEffect(() => {
    const q = query.trim()
    if (q === applied.query) return
    const t = setTimeout(() => {
      setApplied((a) => ({ ...a, query: q }))
      setPage(1)
    }, 400)
    return () => clearTimeout(t)
  }, [query, applied.query])

  return useMemo(() => {
    const without = <T extends Record<string, unknown>>(obj: T, key: string, value?: string): T => {
      const current = obj[key]
      if (Array.isArray(current) && value !== undefined) return { ...obj, [key]: current.filter((x) => x !== value) }
      return { ...obj, [key]: Array.isArray(current) ? [] : '' }
    }
    return {
      query,
      setQuery,
      draft,
      setDraftValue: (key: string, value: FilterValue) => setDraft((d) => ({ ...d, [key]: value })),
      applied,
      page,
      setPage,
      apply: () => {
        setApplied({ ...draft, query: query.trim() })
        setPage(1)
      },
      removeApplied: (key: string, value?: string) => {
        if (key === 'query') setQuery('')
        else setDraft((d) => without(d, key, value))
        setApplied((a) => without(a, key, value))
        setPage(1)
      },
      /** Thẻ "Đang lọc" của một bộ lọc chọn nhiều: mỗi giá trị một thẻ */
      appliedList: (key: string): AppliedFilter[] => {
        const v = applied[key]
        return (Array.isArray(v) ? v : []).map((x) => ({ key, label: x, value: x }))
      },
    }
  }, [query, draft, applied, page])
}
