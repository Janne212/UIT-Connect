export interface ProgressBarProps {
  value: number
  label?: string
  className?: string
}

/** Thanh tiến độ (Figma: popup "Chi tiết kết nối" - tab Tiến trình) */
export default function ProgressBar({ value, label = 'Tiến độ', className = '' }: ProgressBarProps) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-center justify-between text-caption font-semibold text-brand">
        <span>{label}</span>
        <span>{v}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="h-2 overflow-hidden rounded-pill bg-line-2"
      >
        <div
          className="h-full rounded-pill bg-brand transition-[width] duration-300"
          style={{ width: `${v}%` }}
        />
      </div>
    </div>
  )
}
