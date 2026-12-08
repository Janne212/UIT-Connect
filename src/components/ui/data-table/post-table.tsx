import type { ReactNode } from 'react'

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
}

/** Bảng bài đăng (Figma: 17/18 Quản lý bài đăng, 16 Duyệt bài) */
export default function PostTable<T>({ columns, rows, rowKey, empty, onRowClick }: PostTableProps<T>) {
  // Không có dữ liệu: hiện trạng thái trống gọn trong thẻ, không nằm trong bảng cuộn ngang
  // (tránh bị kéo dài theo chiều rộng tối thiểu của bảng trên điện thoại)
  if (rows.length === 0) return <div className="border-t border-line-2">{empty}</div>

  return (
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
}
