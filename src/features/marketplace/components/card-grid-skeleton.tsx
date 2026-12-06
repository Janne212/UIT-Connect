/** Khung xương khi đang tải danh sách thẻ */
export default function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3" aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-[330px] animate-pulse rounded-card border border-line bg-white/70" />
      ))}
    </div>
  )
}
