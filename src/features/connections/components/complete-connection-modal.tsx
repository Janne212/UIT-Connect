'use client'

import { useEffect, useState } from 'react'
import Button from '@/components/ui/button/button'
import ConnectionInfoCard from '@/components/ui/card/connection'
import FileDropzone from '@/components/ui/file-dropzone/file-dropzone'
import FormField from '@/components/ui/formfield/formfield'
import Icon from '@/components/ui/icon/icon'
import TextInput from '@/components/ui/input/text'
import Textarea from '@/components/ui/input/textarea'
import Modal from '@/components/ui/modal/modal'
import { getCompanySync } from '@/api/users'
import { DEFAULT_CONNECTION_MAX_MB } from '@/lib/constants'
import type { Attachment, Connection } from '@/types'
import { infoRows } from './connection-helpers'
import MailPersonRow from './mail-person-row'

export interface CompletionInput {
  rating: number
  deliverable: string
  result: string
  comment: string
  deliverableFile?: Attachment
}

// Định dạng tệp kết nối được phép (SystemSetting attachment_allowed_mime): PDF, ảnh, Word, Excel, PowerPoint, ZIP
const DELIVERABLE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.docx,.xlsx,.pptx,.zip'
const DELIVERABLE_EXT = /\.(pdf|jpe?g|png|docx|xlsx|pptx|zip)$/i
const RATING_LABEL = ['', 'Không đạt kỳ vọng', 'Cần cải thiện', 'Đạt kỳ vọng', 'Tốt', 'Vượt kỳ vọng']
const EMPTY: CompletionInput = { rating: 0, deliverable: '', result: '', comment: '' }

/**
 * Popup "Hoàn thành kết nối" (Figma: 14) - Luồng 7, doanh nghiệp đánh giá và kết thúc.
 * U-55 (yêu cầu 10/12/2026), form thu thập đánh giá: 1. Người viết đánh giá (doanh nghiệp: tên, email, người đại diện
 * để xác nhận); 2. Điểm đánh giá 1-5 sao (bắt buộc); 3. Nhận xét (bắt buộc, công khai trên hồ sơ nhóm / sinh viên);
 * 4. Sản phẩm hoàn thiện gửi kèm (tên + tệp, không bắt buộc); 5. Mô tả ngắn kết quả (bắt buộc, hiện như Abstract ở trang
 * bài toán đã giải quyết). Trước: tên sản phẩm bàn giao bắt buộc, kết quả và nhận xét không bắt buộc, không gửi được tệp.
 */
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
  const [v, setV] = useState<CompletionInput>(EMPTY)
  const [files, setFiles] = useState<Attachment[]>([])
  const [fileError, setFileError] = useState('')
  const [hover, setHover] = useState(0)
  const [touched, setTouched] = useState(false)
  useEffect(() => {
    if (open) {
      setV(EMPTY)
      setFiles([])
      setFileError('')
      setTouched(false)
    }
  }, [open])

  const company = getCompanySync(connection.companyId)
  const errors = {
    rating: !v.rating ? 'Vui lòng chọn điểm đánh giá.' : '',
    comment: v.comment.trim().length < 10 ? 'Nhận xét cần tối thiểu 10 ký tự.' : '',
    result: v.result.trim().length < 20 ? 'Mô tả kết quả cần tối thiểu 20 ký tự.' : '',
  }
  const show = (k: keyof typeof errors) => (touched ? errors[k] : '')
  const shown = hover || v.rating

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hoàn thành kết nối"
      size="lg"
      persistent
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending} className="min-w-[90px]">
            Hủy
          </Button>
          <Button
            disabled={pending || !!fileError}
            onClick={() => {
              setTouched(true)
              if (Object.values(errors).some(Boolean)) return
              onSubmit({ ...v, deliverableFile: files[0] })
            }}
            className="min-w-[110px]"
          >
            {pending ? 'Đang lưu…' : 'Gửi đánh giá và hoàn thành'}
          </Button>
        </>
      }
    >
      <ConnectionInfoCard rows={infoRows(connection, 'complete')} />

      <section aria-labelledby="review-writer" className="mt-5 rounded-control bg-surface px-4 py-3">
        <h3 id="review-writer" className="text-small font-semibold text-text">
          Người viết đánh giá
        </h3>
        <p className="mt-0.5 text-caption text-text-3">
          Đánh giá hiện dưới tên doanh nghiệp trên hồ sơ của bên thực hiện. Kiểm tra lại trước khi gửi.
        </p>
        <ul className="mt-1">
          <MailPersonRow
            name={company?.name ?? 'Doanh nghiệp'}
            email={company?.email}
            src={company?.logoUrl}
            note={company?.representative?.name ? `Đại diện: ${company.representative.name}` : 'Doanh nghiệp'}
          />
        </ul>
      </section>

      <fieldset className="mt-5">
        <legend className="mb-2 text-body font-semibold text-text-2">
          Điểm đánh giá <span className="text-danger">*</span>
        </legend>
        <div className="flex items-center gap-3">
          <div
            className="flex gap-1"
            role="radiogroup"
            aria-label="Điểm đánh giá"
            onMouseLeave={() => setHover(0)}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={v.rating === n}
                aria-label={`${n} sao - ${RATING_LABEL[n]}`}
                onMouseEnter={() => setHover(n)}
                onClick={() => setV((x) => ({ ...x, rating: n }))}
                className="rounded-control p-1 text-warning transition-transform ease-smooth hover:scale-110 motion-reduce:transition-none motion-reduce:hover:scale-100"
              >
                <Icon name="star" size={30} className={n <= shown ? 'fill-current' : 'opacity-30'} />
              </button>
            ))}
          </div>
          <span className="text-small font-medium text-text-2">
            {shown ? `${shown}/5 · ${RATING_LABEL[shown]}` : 'Chọn từ 1 đến 5 sao'}
          </span>
        </div>
        {show('rating') && <p className="mt-1 text-caption text-danger">{show('rating')}</p>}
      </fieldset>

      <div className="mt-5 flex flex-col gap-4">
        <FormField
          label="Nhận xét về bên thực hiện"
          htmlFor="comment"
          required
          hint="Hiển thị công khai trên hồ sơ nhóm / sinh viên (tối thiểu 10 ký tự)."
          error={show('comment') || undefined}
        >
          <Textarea
            id="comment"
            rows={3}
            maxLength={2000}
            value={v.comment}
            invalid={!!show('comment')}
            onChange={(e) => setV((x) => ({ ...x, comment: e.target.value }))}
            placeholder="Nhóm làm việc chủ động, báo cáo tiến độ đều đặn…"
          />
        </FormField>

        <fieldset className="rounded-control border border-line px-4 py-3">
          <legend className="px-1 text-caption font-semibold text-text-2">
            Sản phẩm hoàn thiện (không bắt buộc)
          </legend>
          <p className="text-caption text-text-3">
            Gửi kèm thì sản phẩm hiện ở trang bài toán đã giải quyết, người xem tải về được.
          </p>
          <div className="mt-3 flex flex-col gap-3">
            <FormField label="Tên sản phẩm" htmlFor="deliverable">
              <TextInput
                id="deliverable"
                maxLength={200}
                value={v.deliverable}
                onChange={(e) => setV((x) => ({ ...x, deliverable: e.target.value }))}
                placeholder="Module gợi ý sản phẩm phiên bản 1.0"
              />
            </FormField>
            <FormField
              label="Tệp sản phẩm"
              hint={`PDF, ảnh, Word, Excel, PowerPoint hoặc ZIP, tối đa ${DEFAULT_CONNECTION_MAX_MB} MB.`}
              error={fileError || undefined}
            >
              <FileDropzone
                compact
                multiple={false}
                accept={DELIVERABLE_ACCEPT}
                maxSizeMb={DEFAULT_CONNECTION_MAX_MB}
                value={files}
                invalid={!!fileError}
                onChange={(list) => {
                  const wrong = list.find((f) => !DELIVERABLE_EXT.test(f.name))
                  if (wrong) {
                    setFileError(`Tệp “${wrong.name}” không đúng định dạng được phép.`)
                    return
                  }
                  setFiles(list)
                  if (list.length) setFileError('')
                }}
                onError={setFileError}
              />
            </FormField>
          </div>
        </fieldset>

        <FormField
          label="Mô tả ngắn kết quả"
          htmlFor="result"
          required
          hint="Như phần tóm tắt (Abstract): đã giải quyết gì, cách làm, kết quả đo được. Hiện công khai ở trang bài toán."
          error={show('result') || undefined}
        >
          <Textarea
            id="result"
            rows={4}
            maxLength={3000}
            value={v.result}
            invalid={!!show('result')}
            onChange={(e) => setV((x) => ({ ...x, result: e.target.value }))}
            placeholder="Nhóm xây dựng mô hình gợi ý dựa trên lịch sử mua hàng; Recall@20 tăng 18% so với mô hình cũ, bàn giao mã nguồn và tài liệu triển khai."
          />
        </FormField>
      </div>
    </Modal>
  )
}
