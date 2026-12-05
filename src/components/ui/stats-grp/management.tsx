import MetricCard, { type MetricCardProps } from '../metric-card/metric-card'

export interface StatsGroupProps {
  items: MetricCardProps[]
  className?: string
}

/** Hàng 4 ô thống kê (trang Quản lý bài đăng, Duyệt bài, Tiến trình kết nối) */
export default function ManagementStats({ items, className = '' }: StatsGroupProps) {
  return (
    <div className={`grid grid-cols-2 gap-4 lg:grid-cols-4 ${className}`}>
      {items.map((item) => (
        <MetricCard key={item.label} {...item} />
      ))}
    </div>
  )
}
