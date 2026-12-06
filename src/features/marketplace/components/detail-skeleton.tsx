import PageContainer from '@/components/shared/page-container/page-container'

export default function DetailSkeleton() {
  return (
    <PageContainer className="flex flex-col gap-6" aria-busy="true">
      <div className="h-[210px] animate-pulse rounded-card bg-white/70" />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="h-[420px] animate-pulse rounded-card bg-white/70" />
        <div className="h-[260px] animate-pulse rounded-card bg-white/70" />
      </div>
    </PageContainer>
  )
}
