import Skeleton, { SkeletonRegion, SkeletonText } from './skeleton'

const TITLE = ['w-1/2', 'w-2/5', 'w-3/5', 'w-1/3']
const LINE = ['w-4/5', 'w-2/3', 'w-3/4', 'w-3/5']

/**
 * U-39: khung chờ các dòng trong khung danh sách (ListPanel) của trang Kết nối, Nhóm, Thông báo. Mỗi dòng giống dòng
 * thật (src/components/ui/list-item): cùng lề, cùng chiều cao chữ, cùng đường kẻ, nên tải xong không bị nhảy.
 */
export default function ListRowsSkeleton({
  variant,
  rows = 4,
}: {
  variant: 'connection' | 'group' | 'notification'
  rows?: number
}) {
  return (
    <SkeletonRegion>
      {variant === 'notification' && (
        <div className="border-y border-line-2 bg-surface-2/60 px-5 py-2">
          <SkeletonText size="caption" widths={['w-16']} />
        </div>
      )}
      {Array.from({ length: rows }, (_, i) => {
        const title = TITLE[i % TITLE.length]
        const line = LINE[i % LINE.length]
        if (variant === 'group') {
          return (
            <div
              key={i}
              className="flex flex-col items-start gap-1 border-b border-line-2 px-5 py-4 last:border-0"
            >
              <span className="flex h-6 w-full items-center gap-2">
                <Skeleton className={`h-3.5 rounded-full ${title}`} />
                <Skeleton className="h-5 w-20 rounded-pill" />
              </span>
              <SkeletonText className="w-full" widths={[line]} />
            </div>
          )
        }
        if (variant === 'notification') {
          return (
            <div key={i} className="flex items-start gap-4 border-b border-line-2 px-5 py-4 last:border-0">
              <Skeleton className="size-9 rounded-lg" />
              <span className="min-w-0 flex-1">
                <SkeletonText widths={[title]} />
                <SkeletonText widths={[line]} />
                <SkeletonText size="caption" className="mt-0.5" widths={['w-20']} />
              </span>
            </div>
          )
        }
        return (
          <div key={i} className="flex items-center gap-4 border-b border-line-2 px-5 py-4 last:border-0">
            <span className="min-w-0 flex-1">
              <SkeletonText size="subtitle" widths={[title]} />
              <SkeletonText size="caption" className="mt-0.5" widths={['w-40 max-w-full']} />
              <SkeletonText size="caption" className="mt-1" widths={[line]} />
            </span>
            <Skeleton className="h-6 w-24 rounded-pill" />
          </div>
        )
      })}
    </SkeletonRegion>
  )
}
