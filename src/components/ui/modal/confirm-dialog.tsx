'use client'

import type { ReactNode } from 'react'
import Button from '../button/button'
import Modal from './modal'

export interface ConfirmDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  /** Ví dụ "Đăng xuất", "Xóa bài đăng", "Hủy kết nối" */
  title: ReactNode
  /** Ví dụ "Bạn có chắc muốn đăng xuất không?" */
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** danger: nút xác nhận màu đỏ */
  tone?: 'primary' | 'danger'
  loading?: boolean
}

/**
 * Hộp xác nhận nhỏ (Figma: "2. Cửa sổ đăng xuất", "3. Cửa sổ xóa bài đăng", "4. Cửa sổ hủy kết nối").
 */
export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  tone = 'danger',
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} size="sm" hideClose>
      <div className="pt-6 text-center">
        <h2 className="font-sans text-subtitle font-semibold text-text">{title}</h2>
        <p className="mt-2 text-body text-text-2">{message}</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} disabled={loading}>
            {loading ? 'Đang xử lý…' : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
