import PageContainer from '@/components/shared/page-container/page-container'
import Skeleton, { SkeletonRegion, SkeletonText } from '@/components/ui/skeleton/skeleton'
import { CardSkeleton } from '@/features/marketplace/components/card-grid-skeleton'

/**
 * U-39: khung chờ của trang hồ sơ, đúng bố cục trang thật: ProfileHero (ảnh đại diện, tên, dòng phụ, liên hệ) rồi
 * phần dưới: doanh nghiệp / sinh viên = cột thông tin + khung tab; nhóm = thẻ thành viên + lưới sản phẩm.
 * Dùng cả cho loading.tsx của route nên hiện ngay khi bấm sang trang.
 */
export default function ProfileSkeleton({ kind }: { kind: 'company' | 'student' | 'group' }) {
  return (
    <PageContainer>
      <SkeletonRegion className={`flex flex-col ${kind === 'group' ? 'gap-8' : 'gap-6'}`}>
        <section className="flex flex-col items-center gap-4 rounded-card border border-line bg-white px-5 py-6 shadow-card sm:flex-row sm:gap-6 sm:px-10 sm:py-8">
          <Skeleton
            className={`size-20 sm:size-[104px] ${kind === 'student' ? 'rounded-full' : 'rounded-control'}`}
          />
          <div className="flex w-full min-w-0 flex-1 flex-col items-center sm:items-start">
            <SkeletonText size="title" className="w-3/4 sm:w-2/5" />
            <SkeletonText className="mt-1 w-1/2 sm:w-1/4" />
            {kind === 'group' && <SkeletonText className="mt-2 w-4/5 sm:w-3/5" />}
          </div>
          {kind !== 'group' && (
            <div className="flex w-full flex-col gap-2 sm:w-52">
              {['w-4/5', 'w-3/5', 'w-2/3'].map((w) => (
                <div key={w} className="flex items-center gap-2.5">
                  <Skeleton className="size-4 rounded-full" />
                  <SkeletonText className="flex-1" widths={[w]} />
                </div>
              ))}
            </div>
          )}
        </section>
        {kind === 'group' ? (
          <>
            <section>
              <div className="mb-4 flex items-end justify-between">
                <SkeletonText size="heading" className="w-40" />
                <SkeletonText size="caption" className="w-20" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-card border border-line bg-white px-5 py-4 shadow-card"
                  >
                    <Skeleton className="size-9 rounded-full" />
                    <div className="min-w-0 flex-1">
                      <SkeletonText widths={['w-3/4']} />
                      <SkeletonText size="caption" widths={['w-1/2']} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <SkeletonText size="section" className="mb-5 w-64 max-w-full" />
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <CardSkeleton key={i} />
                ))}
              </div>
            </section>
          </>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            <div className="rounded-card border border-line bg-white p-5 shadow-card">
              <SkeletonText size="subtitle" className="w-32" />
              <div className="mt-4 flex flex-col gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i}>
                    <SkeletonText size="caption" widths={['w-20']} />
                    <SkeletonText widths={[i % 2 ? 'w-2/3' : 'w-5/6']} />
                  </div>
                ))}
              </div>
            </div>
            <div className="min-w-0 rounded-card border border-line bg-white shadow-card">
              <div className="flex h-[50px] items-center gap-7 border-b border-line px-4 pt-3 sm:px-5">
                <Skeleton className="h-3.5 w-20 rounded-full" />
                <Skeleton className="h-3.5 w-24 rounded-full" />
              </div>
              <div className="px-4 pt-4 pb-5 sm:px-5">
                <SkeletonText size="heading" widths={['w-44']} />
                <SkeletonText size="subtitle" lines={4} className="mt-3" />
                <SkeletonText size="heading" className="mt-6" widths={['w-36']} />
                <SkeletonText size="subtitle" lines={3} className="mt-3" />
              </div>
            </div>
          </div>
        )}
      </SkeletonRegion>
    </PageContainer>
  )
}
