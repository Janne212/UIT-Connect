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
  searchPlaceholder = 'Tìm tiêu đề, mã bài đăng hoặc người đăng...',
  toolbar,
  children,
  footer,
  className = '',
}: ListPanelProps) {
  return (
    <section className={`overflow-hidden rounded-card border border-line bg-white shadow-card ${className}`}>
      {(tabs || onSearchChange || toolbar) && (
        <div className="flex flex-col gap-3 border-b border-line px-5 pt-4 lg:flex-row lg:items-end lg:justify-between">
          {tabs ? (
            <div className="-mb-px overflow-x-auto">
              <TabBar
                items={tabs}
                activeKey={activeTab}
                onChange={onTabChange}
                variant="underline"
                className="w-max border-0"
              />
            </div>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-3 pb-3">
            {toolbar}
            {onSearchChange && (
              <SearchInput
                inputSize="sm"
                value={search ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="lg:w-[300px]"
              />
            )}
          </div>
        </div>
      )}
      <div>{children}</div>
      {footer && <div className="border-t border-line-2 px-5 py-4">{footer}</div>}
    </section>
  )
}
