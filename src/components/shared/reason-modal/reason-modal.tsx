'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Button from '@/components/ui/button/button'
import ConnectionInfoCard, { type ConnectionInfoRow } from '@/components/ui/card/connection'
import FormField from '@/components/ui/formfield/formfield'
import Textarea from '@/components/ui/input/textarea'
import Modal from '@/components/ui/modal/modal'
import RadioCard from '@/components/ui/radio-card/radio-card'

export interface ReasonModalProps {
  open: boolean
  onClose: () => void
  title: string
  infoRows: ConnectionInfoRow[]
  reasonLabel: string
  reasons: string[]
  noteLabel: string
  notePlaceholder?: string
  /** Lỗi hiện khi chưa nhập đủ, ví dụ "Phải nhập lý do thì mới hủy được kết nối" */
  requiredMessage: string
  confirmLabel: string
  /** Nội dung thêm dưới ô mô tả (tệp đính kèm, checkbox...) */
  extra?: ReactNode
  /** Điều kiện thêm để được gửi (ví dụ đã đính kèm tệp) */
  extraValid?: boolean
  pending?: boolean
  /** U-45: giá trị điền sẵn khi mở (quay lại từ bước xác nhận thì giữ lý do, ghi chú đã nhập) */
  initial?: { reason: string; note: string } | null
  onSubmit: (reason: string, note: string) => void
}

/**
 * Popup chọn lý do + mô tả (Figma: 13. Hủy kết nối, 15. Từ chối yêu cầu kết nối, 16. Từ chối bài đăng).
 * Nút xác nhận viền đỏ; chưa chọn lý do / chưa nhập mô tả thì báo lỗi.
 */
export default function ReasonModal({
  open,
  onClose,
  title,
  infoRows,
  reasonLabel,
  reasons,
  noteLabel,
  notePlaceholder = 'Nêu cụ thể để nhóm sinh viên rút kinh nghiệm và chỉnh sửa…',
  requiredMessage,
  confirmLabel,
  extra,
  extraValid = true,
  pending = false,
  initial = null,
  onSubmit,
}: ReasonModalProps) {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (open) {
      setReason(initial?.reason ?? '')
      setNote(initial?.note ?? '')
      setTouched(false)
    }
    // chỉ điền lại lúc mở, không ghi đè khi người dùng đang nhập
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const valid = !!reason && note.trim().length > 0 && extraValid
  const submit = () => {
    setTouched(true)
    if (valid) onSubmit(reason, note.trim())
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="md"
      persistent
      footer={
        <Button variant="danger-outline" onClick={submit} disabled={pending}>
          {pending ? 'Đang xử lý…' : confirmLabel}
        </Button>
      }
    >
      <ConnectionInfoCard rows={infoRows} />
      <fieldset className="mt-5">
        <legend className="mb-2 text-body font-semibold text-text-2">
          {reasonLabel} <span className="text-danger">*</span>
        </legend>
        <div className="flex flex-col gap-2.5">
          {reasons.map((r) => (
            <RadioCard
              key={r}
              name="reason"
              value={r}
              checked={reason === r}
              onChange={setReason}
              title={<span className="font-normal">{r}</span>}
            />
          ))}
        </div>
      </fieldset>
      <FormField
        label={noteLabel}
        htmlFor="reason-note"
        required
        className="mt-5"
        error={touched && !valid ? requiredMessage : undefined}
      >
        <Textarea
          id="reason-note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={notePlaceholder}
          invalid={touched && !note.trim()}
        />
      </FormField>
      {extra && <div className="mt-4">{extra}</div>}
    </Modal>
  )
}
