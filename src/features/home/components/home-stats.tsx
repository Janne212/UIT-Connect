'use client'

import PlatformStats, { PlatformPromises } from '@/components/ui/stats-grp/platform'
import { PLATFORM_PROMISES, PLATFORM_STAT_LABELS } from '@/constants/home'
import { useHomeData } from './use-home-data'

/**
 * U-41: 4 con số ở phần đầu trang chủ, cập nhật theo dữ liệu (bài được duyệt, kết nối hoàn thành… là số đổi ngay).
 * Nền tảng còn ít dữ liệu (dưới 10 bài đã duyệt) thì nêu 3 cam kết thay cho con số.
 */
export default function HomeStats({ className = '' }: { className?: string }) {
  const data = useHomeData()
  if (!data) return <PlatformStats items={[]} loading className={className} />
  if (data.scale !== 'many') return <PlatformPromises items={PLATFORM_PROMISES} className={className} />
  return (
    <PlatformStats
      items={PLATFORM_STAT_LABELS.map(({ key, label }) => ({ value: data.stats[key], label }))}
      className={className}
    />
  )
}
