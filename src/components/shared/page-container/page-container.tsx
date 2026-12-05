import type { ElementType, ReactNode } from 'react'

export interface PageContainerProps {
  children: ReactNode
  /** narrow = 880px (form, thông báo) | default = 1200px */
  width?: 'narrow' | 'default'
  as?: ElementType
  className?: string
}

/** Khung giới hạn chiều rộng nội dung, căn giữa (đúng lưới Figma 1200px) */
export default function PageContainer({
  children,
  width = 'default',
  as: Tag = 'div',
  className = '',
}: PageContainerProps) {
  return (
    <Tag className={`page-container ${width === 'narrow' ? 'max-w-[880px]' : ''} ${className}`}>
      {children}
    </Tag>
  )
}
