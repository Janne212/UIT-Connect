'use client'

import type { ReactNode } from 'react'
import Avatar from '@/components/ui/avatar/avatar'

/**
 * U-54: một dòng người gửi / người nhận ở form tạo kết nối: ảnh, tên, ghi chú (Trưởng nhóm, Doanh nghiệp…) và email
 * nhận thông báo để người gửi kiểm tra lại. Thiếu email liên hệ thì email gửi tới email đăng nhập (trình duyệt không
 * đọc được, L-30) nên ghi "Email đăng nhập".
 */
export default function MailPersonRow({
  name,
  email,
  note,
  src,
  muted = false,
  action,
}: {
  name: string
  email?: string
  note?: string
  src?: string
  /** true = đã bỏ khỏi danh sách nhận */
  muted?: boolean
  action?: ReactNode
}) {
  return (
    <li className={`flex items-center gap-3 py-2 ${muted ? 'opacity-55' : ''}`}>
      <Avatar name={name} src={src} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-small font-medium text-text">
          {name}
          {note && <span className="font-normal text-text-3"> · {note}</span>}
        </p>
        <p className={`truncate text-caption ${muted ? 'text-text-3 line-through' : 'text-text-2'}`}>
          {email || 'Email đăng nhập'}
        </p>
      </div>
      {action}
    </li>
  )
}
