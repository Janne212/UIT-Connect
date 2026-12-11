import PageContainer from '@/components/shared/page-container/page-container'
import Skeleton, { SkeletonRegion, SkeletonText } from '@/components/ui/skeleton/skeleton'

/**
 * Khung chờ của trang chi tiết bài toán / sản phẩm.
 * U-39: đúng bố cục trang thật (DetailHero: ảnh bìa + tiêu đề + dòng thông tin; khung nội dung các mục; cột phải các
 * thẻ thông tin) thay cho ba khối nhấp nháy. Dùng cả cho loading.tsx của route nên hiện ngay khi bấm sang trang.
 */
export default function DetailSkeleton() {
  return (
    <PageContainer>
      <SkeletonRegion className="flex flex-col gap-6">
        <section className="overflow-hidden rounded-card border border-line bg-white shadow-card">
          <Skeleton className="h-[110px] w-full rounded-none sm:h-[140px]" />
          <div className="px-6 py-5 sm:px-8">
            <SkeletonText size="title" widths={['w-4/5 sm:w-1/2']} />
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <SkeletonText size="caption" className="w-28" />
              <SkeletonText size="caption" className="w-36" />
              <Skeleton className="h-[18px] w-14 rounded-pill" />
              <Skeleton className="h-[18px] w-16 rounded-pill" />
            </div>
          </div>
        </section>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 rounded-card border border-line bg-white px-6 py-6 shadow-card sm:px-8">
            {[4, 5, 3].map((lines, i) => (
              <div key={i} className={i > 0 ? 'mt-6' : ''}>
                <SkeletonText size="heading" widths={['w-40']} />
                <SkeletonText size="subtitle" lines={lines} className="mt-3" />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-5">
            <div className="rounded-card border border-line bg-white p-5 shadow-card">
              <SkeletonText size="subtitle" widths={['w-32']} />
              <div className="mt-4 flex flex-col gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center justify-between gap-3">
                    <SkeletonText size="caption" className="w-20" />
                    <SkeletonText className="w-24" />
                  </div>
                ))}
              </div>
              <Skeleton className="mt-5 h-11 w-full rounded-control" />
            </div>
            <div className="rounded-card border border-line bg-white p-5 shadow-card">
              <SkeletonText size="subtitle" widths={['w-28']} />
              <SkeletonText lines={4} className="mt-3" widths={['w-full', 'w-11/12', 'w-full', 'w-2/3']} />
            </div>
          </div>
        </div>
      </SkeletonRegion>
    </PageContainer>
  )
}
