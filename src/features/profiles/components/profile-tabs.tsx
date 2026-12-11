'use client'

import type { ReactNode } from 'react'
import TabBar from '@/components/ui/tabbar/tabbar'
import SearchInput from '@/components/ui/input/search'

/**
 * Khung bên phải trang hồ sơ: tab Giới thiệu / Sản phẩm (hoặc Bài toán) + ô tìm kiếm.
 * Đổi tab ngay trong cùng một trang (không tải trang khác).
 * U-34: hồ sơ là MỘT trang: đổi tab không đổi địa chỉ trên thanh URL (trước đây đổi sang .../products, .../problems).
 * Nội dung tab mới hiện dần lên (animate-tab-in).
 */
export default function ProfileTabs({
  tabs,
  activeKey,
  onTabChange,
  search,
  onSearchChange,
  children,
}: {
  tabs: { key: string; label: string }[]
  activeKey: string
  onTabChange: (key: string) => void
  search?: string
  onSearchChange?: (v: string) => void
  children: ReactNode
}) {
  // U-61: ô tìm kiếm luôn giữ chỗ (ẩn ở tab Giới thiệu): trước đây tab Giới thiệu không có ô này nên cả hàng tab đổi
  // bố cục, các tab bị lệch / nhảy khi đổi tab. U-72: giữ kiểu chữ + gạch chân như cũ (U-61 từng đổi sang viên thuốc
  // như header); gạch chân trượt mượt sang tab mới (TabBar, U-60)
  const searchable = !!onSearchChange
  return (
    <section data-scroll-anchor className="min-w-0 rounded-card border border-line bg-white shadow-card">
      {/* U-77: tab (chữ) và ô tìm kiếm cùng căn giữa theo chiều dọc, gạch chân sát mép dưới (đè lên đường viền).
          U-79: thanh thấp lại 60 -> 50 px (ô tìm kiếm cách lề trên / dưới 8 px), như khung danh sách (ListPanel) */}
      <div className="flex flex-col-reverse gap-1 border-b border-line px-4 pt-2 sm:min-h-[50px] sm:flex-row sm:items-stretch sm:justify-between sm:gap-6 sm:px-5 sm:pt-0">
        <TabBar
          items={tabs}
          activeKey={activeKey}
          onChange={onTabChange}
          variant="underline"
          stretch
          className="-mb-px"
        />
        <div aria-hidden={!searchable} className={`sm:self-center ${searchable ? '' : 'invisible'}`}>
          <SearchInput
            inputSize="sm"
            value={search ?? ''}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Tìm tiêu đề, tag"
            disabled={!searchable}
            tabIndex={searchable ? undefined : -1}
            containerClassName="sm:w-[260px]"
          />
        </div>
      </div>
      <div key={activeKey} className="animate-tab-in px-4 pt-4 pb-5 sm:px-5">
        {children}
      </div>
    </section>
  )
}
