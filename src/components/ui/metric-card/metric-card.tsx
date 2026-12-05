export type MetricTone = 'brand' | 'success' | 'warning' | 'neutral'

export interface MetricCardProps {
  value: number | string
  label: string
  hint?: string
  tone?: MetricTone
  className?: string
}

const tones: Record<MetricTone, string> = {
  brand: 'text-brand',
  success: 'text-success',
  warning: 'text-warning',
  neutral: 'text-text-3',
}

/** Ô thống kê (Figma: "124 TỔNG BÀI ĐĂNG", "12 TỔNG KẾT NỐI"...) */
export default function MetricCard({ value, label, hint, tone = 'brand', className = '' }: MetricCardProps) {
  return (
    <div className={`rounded-card border border-line bg-white px-5 py-5 shadow-card ${className}`}>
      <p className={`font-heading text-section font-bold ${tones[tone]}`}>{value}</p>
      <p className="mt-2 text-caption font-semibold tracking-wide text-text-strong uppercase">{label}</p>
      {hint && <p className="mt-1 text-caption text-text-3">{hint}</p>}
    </div>
  )
}
