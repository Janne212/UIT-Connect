'use client'

import { useEffect, useState } from 'react'
import Button from '@/components/ui/button/button'
import FormField from '@/components/ui/formfield/formfield'
import Textarea from '@/components/ui/input/textarea'
import Modal from '@/components/ui/modal/modal'
import type { Connection } from '@/types'

/** Chỉnh sửa nội dung yêu cầu kết nối khi còn chờ phản hồi - Luồng 6 */
export default function EditRequestModal({
  connection,
  open,
  onClose,
  pending,
  onSubmit,
}: {
  connection: Connection
  open: boolean
  onClose: () => void
  pending: boolean
  onSubmit: (v: { context: string; proposal: string; resourcesText: string }) => void
}) {
  const [v, setV] = useState({ context: '', proposal: '', resourcesText: '' })
  // U-45: chỉ nạp nội dung lúc mở popup. Trước phụ thuộc cả `connection`: dữ liệu được tải lại (chế độ Supabase, tab khác
  // ghi dữ liệu mẫu) là object mới nên chữ đang sửa bị ghi đè
  useEffect(() => {
    if (open)
      setV({
        context: connection.context,
        proposal: connection.proposal,
        resourcesText: connection.resources.join('\n'),
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Chỉnh sửa yêu cầu kết nối"
      persistent
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button disabled={pending || !v.context.trim()} onClick={() => onSubmit(v)}>
            {pending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField label="Bối cảnh & Mục tiêu hợp tác" htmlFor="ctx" required>
          <Textarea
            id="ctx"
            rows={4}
            value={v.context}
            onChange={(e) => setV((x) => ({ ...x, context: e.target.value }))}
          />
        </FormField>
        <FormField label="Đề xuất kỹ thuật & Hồ sơ Proposal" htmlFor="proposal">
          <Textarea
            id="proposal"
            rows={4}
            value={v.proposal}
            onChange={(e) => setV((x) => ({ ...x, proposal: e.target.value }))}
          />
        </FormField>
        <FormField
          label="Tài nguyên & Hỗ trợ"
          htmlFor="res"
          hint="Mỗi dòng một mục. Bọc chữ trong **...** để in đậm."
        >
          <Textarea
            id="res"
            rows={3}
            value={v.resourcesText}
            onChange={(e) => setV((x) => ({ ...x, resourcesText: e.target.value }))}
          />
        </FormField>
      </div>
    </Modal>
  )
}
