import type { ReactNode } from 'react'
import Skeleton, { SkeletonRegion, SkeletonText } from '../skeleton/skeleton'

export interface Column<T> {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  /** Tailwind class cho cột (độ rộng, căn lề) */
  className?: string
}

export interface PostTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  empty?: ReactNode
  onRowClick?: (row: T) => void
  /** U-39: đang tải: giữ hàng tiêu đề cột, thay các dòng bằng chừng này dòng khung chờ */
  loadingRows?: number
}

const TITLE_WIDTHS = ['w-4/5', 'w-3/5', 'w-2/3', 'w-1/2']

/** Bảng bài đăng (Figma: 17/18 Quản lý bài đăng, 16 Duyệt bài) */
export default function PostTable<T>({
  columns,
  rows,
  rowKey,
  empty,
  onRowClick,
  loadingRows = 0,
}: PostTableProps<T>) {
  // Không có dữ liệu: hiện trạng thái trống gọn trong thẻ, không nằm trong bảng cuộn ngang
  // (tránh bị kéo dài theo chiều rộng tối thiểu của bảng trên điện thoại)
  if (!loadingRows && rows.length === 0) return <div className="border-t border-line-2">{empty}</div>

  const table = (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead>
          <tr className="bg-surface-2/70">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={`px-5 py-3 text-micro font-semibold tracking-wide text-text-strong uppercase ${c.className ?? ''}`}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {/* U-39: khung chờ: cột đầu là tiêu đề, cột hai là nhãn trạng thái, cột cuối là nút ⋮ (như dòng thật) */}
          {Array.from({ length: loadingRows }, (_, i) => (
            <tr key={`skeleton-${i}`} className="border-b border-line-2 last:border-0">
              {columns.map((c, j) => (
                <td key={c.key} className={`px-5 py-4 ${c.className ?? ''}`}>
                  {j === 0 ? (
                    <SkeletonText widths={[TITLE_WIDTHS[i % TITLE_WIDTHS.length]]} />
                  ) : j === 1 ? (
                    <Skeleton className="h-6 w-20 rounded-pill" />
                  ) : j === columns.length - 1 ? (
                    <Skeleton className="mx-auto size-8 rounded-control" />
                  ) : (
                    <SkeletonText className="w-14" />
                  )}
                </td>
              ))}
            </tr>
          ))}
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`animate-fade-in border-b border-line-2 last:border-0 ${onRowClick ? 'cursor-pointer hover:bg-brand-softer/50' : ''}`}
            >
              {columns.map((c) => (
                <td key={c.key} className={`px-5 py-4 text-body text-text-2 ${c.className ?? ''}`}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
  return loadingRows ? <SkeletonRegion>{table}</SkeletonRegion> : table
}
