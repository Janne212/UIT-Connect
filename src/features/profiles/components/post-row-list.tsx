'use client'

import { useState } from 'react'
import EmptyState from '@/components/ui/empty-state/empty-state'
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
}: {
  items: PostRowData[]
  query: string
  itemLabel: string
  emptyTitle: string
  emptyDescription: string
}) {
  const [page, setPage] = useState(1)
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
        className="mt-3 !px-2"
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
