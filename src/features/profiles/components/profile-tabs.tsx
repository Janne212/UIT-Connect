'use client'

import type { ReactNode } from 'react'
import TabBar from '@/components/ui/tabbar/tabbar'
import SearchInput from '@/components/ui/input/search'

/**
 * Khung bên phải trang hồ sơ: tab Giới thiệu / Sản phẩm (hoặc Bài toán) + ô tìm kiếm.
 * Mỗi tab là một route riêng nên có thể chia sẻ link thẳng tới tab.
 * (Phần này trước đây nằm trong components/ui/pagehero/section.tsx)
 */
export default function ProfileTabs({
  tabs,
  activeKey,
  search,
  onSearchChange,
  children,
}: {
  tabs: { key: string; label: string; href: string }[]
  activeKey: string
  search?: string
  onSearchChange?: (v: string) => void
  children: ReactNode
}) {
  return (
    <section className="min-w-0 rounded-card border border-line bg-white shadow-card">
      <div className="flex flex-col gap-3 px-6 pt-4 sm:flex-row sm:items-end sm:justify-between">
        <TabBar items={tabs} activeKey={activeKey} variant="underline" className="border-0" />
        {onSearchChange && (
          <SearchInput
            inputSize="sm"
            value={search ?? ''}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm tiêu đề, tag"
            className="mb-3 sm:w-[300px]"
          />
        )}
      </div>
      <div className="px-6 pt-4 pb-6">{children}</div>
    </section>
  )
}
