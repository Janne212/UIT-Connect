'use client'

import type { ReactNode } from 'react'
import TabBar from '@/components/ui/tabbar/tabbar'
import SearchInput from '@/components/ui/input/search'

/**
 * Khung bên phải trang hồ sơ: tab Giới thiệu / Sản phẩm (hoặc Bài toán) + ô tìm kiếm.
 * Đổi tab ngay trong cùng một trang (không tải trang khác). Địa chỉ trên thanh URL vẫn đổi theo
 * (href của tab) để có thể chia sẻ link thẳng tới tab.
 */
export default function ProfileTabs({
  tabs,
  activeKey,
  onTabChange,
  search,
  onSearchChange,
  children,
}: {
  tabs: { key: string; label: string; href: string }[]
  activeKey: string
  onTabChange: (key: string) => void
  search?: string
  onSearchChange?: (v: string) => void
  children: ReactNode
}) {
  return (
    <section data-scroll-anchor className="min-w-0 rounded-card border border-line bg-white shadow-card">
      <div className="flex flex-col-reverse gap-2 border-b border-line px-4 pt-3 sm:px-5 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <TabBar
          items={tabs.map(({ key, label }) => ({ key, label }))}
          activeKey={activeKey}
          onChange={(key) => {
            const href = tabs.find((t) => t.key === key)?.href
            if (href) window.history.replaceState(null, '', href)
            onTabChange(key)
          }}
          variant="underline"
          className="border-0"
        />
        {onSearchChange && (
          <SearchInput
            inputSize="sm"
            value={search ?? ''}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm tiêu đề, tag"
            containerClassName="sm:mb-2 sm:w-[260px]"
          />
        )}
      </div>
      <div className="px-4 pt-4 pb-5 sm:px-5">{children}</div>
    </section>
  )
}
