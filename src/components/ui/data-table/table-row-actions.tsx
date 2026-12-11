'use client'

import Menu, { type MenuItem } from '../menu/menu'

/** Nút ⋮ cuối mỗi dòng bảng bài đăng */
export default function TableRowActions({
  items,
  label = 'Thao tác',
}: {
  items: MenuItem[]
  label?: string
}) {
  return <Menu items={items} label={label} />
}
