'use client'

import { useState } from 'react'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LoadError from '@/components/ui/empty-state/load-error'
import Skeleton, { SkeletonRegion, SkeletonText } from '@/components/ui/skeleton/skeleton'
import Pagination from '@/components/ui/pagination/pagination'
import { matches, paginate } from '@/lib/format'
import PostRow from './post-row'

const PER_PAGE = 5

export interface PostRowData {
  id: string
  title: string
  summary: string
  tags: string[]
  href: string
}

/** Danh sách dòng + phân trang + trạng thái rỗng dùng trong tab hồ sơ */
export default function PostRowList({
  items,
  query,
  itemLabel,
  emptyTitle,
  emptyDescription,
  loading = false,
  error = null,
  onRetry,
}: {
  items: PostRowData[]
  query: string
  itemLabel: string
  emptyTitle: string
  emptyDescription: string
  /** U-39: đang tải lần đầu: các dòng khung chờ (trước hiện "Chưa có…" trong lúc chờ) */
  loading?: boolean
  /** D-02: đọc lỗi: báo lỗi + Thử lại, không hiện như danh sách rỗng */
  error?: Error | null
  onRetry?: () => void
}) {
  const [page, setPage] = useState(1)
  if (error && onRetry) return <LoadError variant="plain" onRetry={onRetry} retrying={loading} />
  if (loading)
    return (
      <SkeletonRegion className="flex flex-col gap-3">
        {['w-3/5', 'w-1/2', 'w-2/3'].map((w) => (
          <div key={w} className="rounded-card border border-line px-5 py-4">
            <SkeletonText size="subtitle" widths={[w]} />
            <SkeletonText size="caption" className="mt-1" widths={['w-11/12']} />
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-line-2 pt-3">
              <div className="flex gap-1.5">
                <Skeleton className="h-6 w-12 rounded-pill" />
                <Skeleton className="h-6 w-16 rounded-pill" />
              </div>
              <Skeleton className="h-8 w-[122px] rounded-control" />
            </div>
          </div>
        ))}
      </SkeletonRegion>
    )
  const filtered = items.filter((i) => matches(query, i.title, i.summary, ...i.tags))
  const paged = paginate(filtered, page, PER_PAGE)
  if (filtered.length === 0)
    return (
      <EmptyState
        title={query ? 'Không tìm thấy kết quả' : emptyTitle}
        description={query ? 'Thử từ khóa khác.' : emptyDescription}
      />
    )
  return (
    <>
      <div className="flex flex-col gap-3">
        {paged.items.map((i) => (
          <PostRow key={i.id} {...i} />
        ))}
      </div>
      <Pagination
        className="mt-2"
        page={paged.page}
        totalPages={paged.totalPages}
        onPageChange={setPage}
        totalItems={paged.total}
        pageSize={PER_PAGE}
        itemLabel={itemLabel}
      />
    </>
  )
}
