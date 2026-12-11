'use client'

import type { ReactNode } from 'react'
import SearchInput from '../input/search'
import TabBar, { type TabItem } from '../tabbar/tabbar'

export interface ListPanelProps {
  tabs?: TabItem[]
  activeTab?: string
  onTabChange?: (key: string) => void
  search?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
  /** Nút / nội dung thêm trên dòng tab */
  toolbar?: ReactNode
  children: ReactNode
  /** Phân trang */
  footer?: ReactNode
  className?: string
}

/**
 * Khung danh sách có tab + ô tìm kiếm + phân trang
 * (Figma: Nhóm, Tiến trình kết nối, Thông báo, tab Bài toán/Sản phẩm trong hồ sơ).
 */
export default function ListPanel({
  tabs,
  activeTab = '',
  onTabChange,
  search,
  onSearchChange,
  searchPlaceholder = 'Tìm tiêu đề, mã bài đăng hoặc người đăng…',
  toolbar,
  children,
  footer,
  className = '',
}: ListPanelProps) {
  return (
    <section
      data-scroll-anchor
      className={`overflow-hidden rounded-card border border-line bg-white shadow-card ${className}`}
    >
      {(tabs || onSearchChange || toolbar) && (
        // U-79: thanh trên cùng cao 50 px: chữ tab và ô tìm kiếm cùng căn giữa theo chiều dọc, cách lề trên / dưới đều
        // nhau (8 px quanh ô tìm kiếm); gạch chân sát mép dưới, đè lên đường viền (trước: tab lệch xuống, ô tìm kiếm
        // cách lề dưới 8 px nhưng lề trên 12 px). Cùng kiểu với tab trang hồ sơ (U-77)
        <div className="flex flex-col-reverse gap-1 border-b border-line px-4 pt-2 sm:px-5 lg:min-h-[50px] lg:flex-row lg:items-stretch lg:justify-between lg:gap-6 lg:pt-0">
          {tabs ? (
            <div className="-mb-px flex overflow-x-auto">
              <TabBar
                items={tabs}
                activeKey={activeTab}
                onChange={onTabChange}
                variant="underline"
                stretch
                className="w-max"
              />
            </div>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-3 lg:self-center">
            {toolbar}
            {onSearchChange && (
              <SearchInput
                inputSize="sm"
                value={search ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                containerClassName="lg:w-[280px]"
              />
            )}
          </div>
        </div>
      )}
      <div>{children}</div>
      {footer && <div className="border-t border-line-2 px-4 py-1 sm:px-5">{footer}</div>}
    </section>
  )
}
