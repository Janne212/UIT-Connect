import Skeleton, { SkeletonRegion, SkeletonText } from '@/components/ui/skeleton/skeleton'

/**
 * Khung chờ khi đang tải danh sách thẻ bài toán / sản phẩm.
 * U-39: đúng hình dạng thẻ thật (ContentCardShell) ở cả ba dạng: thẻ đứng, hàng ngang (dạng danh sách) và thẻ gọn trên
 * điện thoại; vệt sáng chạy qua thay cho khối nhấp nháy. Tải xong thì thẻ thật nằm đúng chỗ, trang không nhảy.
 */
export default function CardGridSkeleton({
  count = 6,
  layout = 'grid',
}: {
  count?: number
  layout?: 'grid' | 'list'
}) {
  return (
    <SkeletonRegion
      className={
        layout === 'list'
          ? 'flex flex-col gap-3 sm:gap-4'
          : 'grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3'
      }
    >
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} layout={layout} />
      ))}
    </SkeletonRegion>
  )
}

const tags = (
  <div className="flex gap-1.5">
    <Skeleton className="h-6 w-10 rounded-pill" />
    <Skeleton className="h-6 w-14 rounded-pill" />
    <Skeleton className="h-6 w-16 rounded-pill" />
  </div>
)

/** Khung chờ của một thẻ (cùng kích thước, khoảng cách với ContentCardShell) */
export function CardSkeleton({ layout = 'grid' }: { layout?: 'grid' | 'list' }) {
  return (
    <>
      {/* Điện thoại: thẻ gọn nằm ngang */}
      <div className="flex items-start gap-3 rounded-card border border-line bg-white p-3 shadow-card sm:hidden">
        <Skeleton className="mt-0.5 size-12 rounded-control" />
        <div className="min-w-0 flex-1">
          <Skeleton className="mb-1 h-6 w-24 rounded-pill" />
          <SkeletonText lines={2} widths={['w-full', 'w-4/5']} />
          <SkeletonText size="caption" className="mt-0.5" widths={['w-11/12']} />
          <SkeletonText size="caption" className="mt-1.5" widths={['w-1/2']} />
        </div>
      </div>
      {layout === 'list' ? (
        <div className="hidden overflow-hidden rounded-card border border-line bg-white shadow-card sm:flex">
          <Skeleton className="w-[200px] self-stretch rounded-none lg:w-[248px]" />
          <div className="flex min-w-0 flex-1 flex-col gap-2 px-5 py-4">
            <div className="flex items-center gap-2">
              <Skeleton className="size-7 rounded-control" />
              <SkeletonText size="caption" widths={['w-32']} />
            </div>
            <SkeletonText size="subtitle" widths={['w-1/2']} />
            <SkeletonText widths={['w-4/5']} />
            <div className="mt-auto flex items-end justify-between gap-3 pt-1">
              {tags}
              <div className="flex items-center gap-3">
                <SkeletonText size="caption" widths={['w-14']} className="w-14" />
                <Skeleton className="h-8 w-[122px] rounded-control" />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="hidden flex-col overflow-hidden rounded-card border border-line bg-white shadow-card sm:flex">
          <Skeleton className="h-[95px] w-full rounded-none" />
          <div className="flex flex-1 flex-col px-4 pb-4">
            <div className="relative z-[1] -mt-5 flex items-end gap-2">
              <Skeleton className="size-12 rounded-control ring-4 ring-white" />
              <SkeletonText size="caption" className="mb-1 w-28" widths={['w-28']} />
            </div>
            <SkeletonText size="subtitle" lines={2} className="mt-3" widths={['w-full', 'w-2/3']} />
            <SkeletonText lines={2} className="mt-1" widths={['w-full', 'w-4/5']} />
            <div className="mt-3">{tags}</div>
            <div className="mt-auto pt-3">
              <div className="flex items-center justify-between gap-3 border-t border-line-2 pt-3">
                <SkeletonText size="caption" className="w-16" widths={['w-16']} />
                <Skeleton className="h-8 w-[122px] rounded-control" />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
