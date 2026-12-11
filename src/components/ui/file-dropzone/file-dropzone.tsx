'use client'

import { useRef, useState, type DragEvent } from 'react'
import type { Attachment } from '@/types'
import Icon from '../icon/icon'

export interface FileDropzoneProps {
  value: Attachment[]
  onChange: (files: Attachment[]) => void
  /** Định dạng chấp nhận */
  accept?: string
  /** MB mỗi tệp */
  maxSizeMb?: number
  multiple?: boolean
  /** compact: một dòng (popup hủy kết nối) */
  compact?: boolean
  invalid?: boolean
  onError?: (message: string) => void
  /**
   * U-22 (B-04): mỗi tệp MỚI có ô "Khách xem được" (Attachment.isPublic, mặc định bật).
   * Tệp đã lưu chỉ hiện trạng thái (đổi quyền xem tệp đã lưu chưa hỗ trợ).
   */
  visibility?: boolean
}

function formatSize(bytes: number) {
  return bytes > 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** U-45: tệp kéo thả không qua bộ lọc `accept` của hộp chọn tệp, nên tự lọc theo đuôi (.pdf) hoặc kiểu (image/*). */
function acceptsFile(file: File, accept: string) {
  const rules = accept
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean)
  if (!rules.length) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return rules.some((r) =>
    r.startsWith('.') ? name.endsWith(r) : r.endsWith('/*') ? type.startsWith(r.slice(0, -1)) : type === r,
  )
}

/**
 * Vùng kéo thả tệp (Figma: "Tải tệp đính kèm" - JPG, PNG, PDF, tối đa 10MB mỗi tệp).
 * Giữ kèm đối tượng File: chạy với backend thì tệp được tải lên Storage khi gửi form (src/api/backend/upload.ts).
 */
export default function FileDropzone({
  value,
  onChange,
  accept = '.jpg,.jpeg,.png,.pdf',
  maxSizeMb = 10,
  multiple = true,
  compact = false,
  invalid,
  onError,
  visibility = false,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const addFiles = (list: FileList | null) => {
    if (!list) return
    const next: Attachment[] = []
    for (const f of Array.from(list)) {
      if (!acceptsFile(f, accept)) {
        onError?.(`Tệp "${f.name}" không đúng định dạng cho phép.`)
        continue
      }
      if (f.size > maxSizeMb * 1024 * 1024) {
        onError?.(`Tệp "${f.name}" vượt quá ${maxSizeMb}MB.`)
        continue
      }
      next.push({ name: f.name, size: formatSize(f.size), file: f, ...(visibility ? { isPublic: true } : {}) })
    }
    onChange(multiple ? [...value, ...next] : next.slice(0, 1))
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    addFiles(e.dataTransfer.files)
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          // U-45: chặn phím Space cuộn trang khi mở hộp chọn tệp
          e.preventDefault()
          inputRef.current?.click()
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-card border text-center transition-colors ${
          compact ? 'gap-1 px-4 py-4' : 'gap-2 px-6 py-10'
        } ${
          dragging
            ? 'border-brand bg-brand-soft'
            : invalid
              ? 'border-danger bg-danger-soft'
              : 'border-line bg-brand-softer/60 hover:border-brand'
        }`}
      >
        {compact ? (
          <p className="flex items-center gap-1.5 text-small text-text-3">
            <Icon name="upload" size={14} />
            Kéo thả hoặc <span className="font-semibold text-text">chọn tệp</span>
          </p>
        ) : (
          <>
            <Icon name="upload" size={22} className="text-text-3" />
            <p className="text-body text-text-2">
              Kéo thả hoặc <span className="font-semibold text-brand">chọn tệp</span>
            </p>
            <p className="text-caption text-muted">Chấp nhận JPG, PNG, PDF · tối đa {maxSizeMb}MB mỗi tệp</p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>
      {value.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {value.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center gap-3 rounded-control bg-surface-2 px-3 py-2"
            >
              <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand text-on-brand">
                <Icon name="file" size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-medium text-text">{f.name}</span>
                <span className="text-caption text-text-3">{f.size}</span>
              </span>
              {visibility &&
                (f.file ? (
                  <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-caption text-text-2 select-none">
                    <input
                      type="checkbox"
                      checked={f.isPublic !== false}
                      onChange={(e) =>
                        onChange(value.map((x, j) => (j === i ? { ...x, isPublic: e.target.checked } : x)))
                      }
                      className="size-3.5 accent-[var(--color-brand)]"
                    />
                    Khách xem được
                  </label>
                ) : (
                  <span className="flex shrink-0 items-center gap-1 text-caption text-text-3">
                    {f.isPublic === false && <Icon name="lock" size={12} />}
                    {f.isPublic === false ? 'Chỉ người đã đăng nhập' : 'Khách xem được'}
                  </span>
                ))}
              <button
                type="button"
                aria-label={`Xóa ${f.name}`}
                onClick={() => onChange(value.filter((_, j) => j !== i))}
                className="inline-flex size-8 items-center justify-center rounded-lg text-text-3 hover:bg-white hover:text-danger"
              >
                <Icon name="x" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
