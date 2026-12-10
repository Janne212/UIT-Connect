import Skeleton, { SkeletonText } from '../skeleton/skeleton'

export type MetricTone = 'brand' | 'success' | 'warning' | 'neutral'

export interface MetricCardProps {
  value: number | string
  label: string
  hint?: string
  tone?: MetricTone
  /** U-39: đang tải: khung chờ thay cho con số và dòng gợi ý (trước hiện số 0 rồi nhảy sang số thật) */
  loading?: boolean
  className?: string
}

const tones: Record<MetricTone, string> = {
  brand: 'text-brand',
  success: 'text-success',
  warning: 'text-warning',
  neutral: 'text-text-3',
}

/** Ô thống kê (Figma: "124 TỔNG BÀI ĐĂNG", "12 TỔNG KẾT NỐI"...) */
export default function MetricCard({
  value,
  label,
  hint,
  tone = 'brand',
  loading = false,
  className = '',
}: MetricCardProps) {
  return (
    <div className={`rounded-card border border-line bg-white px-5 py-5 shadow-card ${className}`}>
      {loading ? (
        <span className="flex h-10 items-center sm:h-[46px]">
          <Skeleton className="h-8 w-16 sm:h-9" />
        </span>
      ) : (
        // U-13: số to hơn (trước 22px), chữ giữ nguyên
        <p
          className={`font-heading text-[34px] leading-[40px] font-extrabold tracking-tight tabular-nums sm:text-[40px] sm:leading-[46px] ${tones[tone]}`}
        >
          {value}
        </p>
      )}
      <p className="mt-2 text-caption font-semibold tracking-wide text-text-strong uppercase">{label}</p>
      {hint &&
        (loading ? (
          <SkeletonText size="caption" className="mt-1" widths={['w-3/4']} />
        ) : (
          <p className="mt-1 text-caption text-text-3">{hint}</p>
        ))}
    </div>
  )
}
