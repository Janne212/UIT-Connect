'use client'

import { useEffect, useState } from 'react'
import Button from '@/components/ui/button/button'
import ConnectionInfoCard from '@/components/ui/card/connection'
import FormField from '@/components/ui/formfield/formfield'
import TextInput from '@/components/ui/input/text'
import Textarea from '@/components/ui/input/textarea'
import Modal from '@/components/ui/modal/modal'
import type { Connection } from '@/types'
import { infoRows } from './connection-helpers'

export interface CompletionInput {
  rating: number
  deliverable: string
  result: string
  comment: string
}

/** Popup "Hoàn thành kết nối" (Figma: 14) - Luồng 7, doanh nghiệp đánh giá và kết thúc */
export default function CompleteConnectionModal({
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
  onSubmit: (v: CompletionInput) => void
}) {
  const [v, setV] = useState<CompletionInput>({ rating: 0, deliverable: '', result: '', comment: '' })
  const [touched, setTouched] = useState(false)
  useEffect(() => {
    if (open) {
      setV({ rating: 0, deliverable: '', result: '', comment: '' })
      setTouched(false)
    }
  }, [open])
  const valid = v.rating > 0 && v.deliverable.trim()

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hoàn thành kết nối"
      persistent
      footer={
        <Button
          disabled={pending}
          onClick={() => {
            setTouched(true)
            if (valid) onSubmit(v)
          }}
          className="min-w-[110px]"
        >
          {pending ? 'Đang lưu…' : 'Kết thúc'}
        </Button>
      }
    >
      <ConnectionInfoCard rows={infoRows(connection, 'complete')} />
      <fieldset className="mt-5">
        <legend className="mb-2 text-body font-semibold text-text-2">
          Điểm đánh giá đối tác <span className="text-danger">*</span>
        </legend>
        <div className="grid grid-cols-5 gap-2" role="radiogroup">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={v.rating === n}
              onClick={() => setV((x) => ({ ...x, rating: n }))}
              className={`h-11 rounded-control border text-subtitle font-semibold transition-colors ${
                v.rating === n
                  ? 'border-brand bg-info-softer text-brand'
                  : 'border-line bg-white text-text hover:border-line-strong'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-caption text-text-3">
          <span>1 - Không đạt kỳ vọng</span>
          <span>5 - Vượt kỳ vọng</span>
        </div>
        {touched && !v.rating && (
          <p className="mt-1 text-caption text-danger">Vui lòng chọn điểm đánh giá.</p>
        )}
      </fieldset>
      <div className="mt-5 flex flex-col gap-4">
        <FormField
          label="Tên sản phẩm bàn giao"
          htmlFor="deliverable"
          required
          error={touched && !v.deliverable.trim() ? 'Vui lòng nhập tên sản phẩm bàn giao.' : undefined}
        >
          <TextInput
            id="deliverable"
            value={v.deliverable}
            onChange={(e) => setV((x) => ({ ...x, deliverable: e.target.value }))}
            placeholder="Module gợi ý sản phẩm phiên bản 1.0"
            invalid={touched && !v.deliverable.trim()}
          />
        </FormField>
        <FormField label="Kết quả đạt được" htmlFor="result">
          <Textarea
            id="result"
            rows={2}
            value={v.result}
            onChange={(e) => setV((x) => ({ ...x, result: e.target.value }))}
            placeholder="Recall@20 tăng 18% so với mô hình cũ, bàn giao mã nguồn và tài liệu triển khai."
          />
        </FormField>
        <FormField label="Nhận xét về nhóm (hiển thị công khai trên hồ sơ nhóm)" htmlFor="comment">
          <Textarea
            id="comment"
            rows={2}
            value={v.comment}
            onChange={(e) => setV((x) => ({ ...x, comment: e.target.value }))}
            placeholder="Nhóm làm việc chủ động, báo cáo tiến độ đều đặn…"
          />
        </FormField>
      </div>
    </Modal>
  )
}
