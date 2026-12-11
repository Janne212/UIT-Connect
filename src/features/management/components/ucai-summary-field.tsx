'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import FormField from '@/components/ui/formfield/formfield'
import Icon from '@/components/ui/icon/icon'
import Textarea from '@/components/ui/input/textarea'
import { isPdf, readPdfText } from '@/lib/ucai/pdf-text'
import type { Attachment } from '@/types'

type UcaiState = 'idle' | 'reading' | 'thinking' | 'erasing' | 'writing' | 'error'
/** Nguồn tóm tắt: ô mô tả hoặc các tệp PDF chọn từ máy */
type UcaiSource = 'description' | 'files'
/** U-54: proposal = mô tả proposal ở form tạo kết nối (tóm tắt chính nội dung ô, 2-3 câu) */
type UcaiKind = 'problem' | 'product' | 'proposal'

/** Gọi /api/ai/summarize và nhận chữ trả về dần. Trả về cách server tóm tắt (header X-UCAI-Mode) */
async function streamSummary(
  text: string,
  kind: UcaiKind,
  signal: AbortSignal,
  onChunk: (s: string) => void,
) {
  const res = await fetch('/api/ai/summarize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, kind }),
    signal,
  })
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error ?? 'UCAI tạm thời không phản hồi.')
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    onChunk(decoder.decode(value, { stream: true }))
  }
  return res.headers.get('X-UCAI-Mode')
}

export interface UcaiSummaryFieldProps {
  id: string
  label?: string
  value: string
  onChange: (v: string) => void
  /** Mô tả gốc để tóm tắt */
  source: string
  kind: UcaiKind
  /** Tăng số này để tự tóm tắt (ví dụ khi rời ô mô tả mà ô tóm tắt còn trống) */
  trigger: number
  /** Tệp đính kèm của form: có tệp PDF chọn từ máy thì tóm tắt được từ nội dung tệp */
  attachments?: Attachment[]
  error?: string
  /** U-54: thay dòng gợi ý mặc định (khi không có lỗi) */
  hint?: ReactNode
  rows?: number
  maxLength?: number
  placeholder?: string
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Ô "Mô tả tóm tắt" có UCAI: tự tóm tắt khi rời ô mô tả, hiện "UCAI đang tóm tắt…"
 * rồi chữ chạy ra dần. Người dùng sửa lại được hoặc bấm "Tóm tắt lại".
 * Khi tóm tắt lại: phủ lớp mờ lên nội dung cũ -> xoá dần nội dung cũ -> viết nội dung mới.
 * Tóm tắt từ tệp: rút chữ của các tệp PDF chọn từ máy ngay trong trình duyệt rồi tóm tắt như mô tả; ô tóm tắt
 * còn trống mà người dùng thêm tệp PDF thì tự tóm tắt từ tệp (docs/NGHIEP-VU.md mục 18).
 */
export default function UcaiSummaryField({
  id,
  label = 'Mô tả tóm tắt',
  value,
  onChange,
  source,
  kind,
  trigger,
  attachments = [],
  error,
  hint,
  rows = 2,
  maxLength,
  placeholder,
}: UcaiSummaryFieldProps) {
  const [state, setState] = useState<UcaiState>('idle')
  const [message, setMessage] = useState('')
  // Lần tóm tắt gần nhất không dùng mô hình AI (chưa cấu hình / mô hình lỗi): báo để người dùng xem lại kỹ hơn
  const [quick, setQuick] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const valueRef = useRef(value)
  valueRef.current = value
  const pdfs = attachments.flatMap((a) => (a.file && isPdf(a.file) ? [a.file] : []))

  const run = useCallback(
    async (from: UcaiSource = 'description') => {
      if (from === 'description' && source.trim().length < 20) {
        setState('error')
        setMessage('Nhập mô tả dài hơn (ít nhất 20 ký tự) để UCAI tóm tắt.')
        return
      }
      abortRef.current?.abort()
      const ctrl = new AbortController()
      abortRef.current = ctrl
      setState(from === 'files' ? 'reading' : 'thinking')
      setMessage('')
      const startedAt = Date.now()
      let text = source
      if (from === 'files') {
        try {
          text = await readPdfText(pdfs, ctrl.signal)
        } catch (e) {
          if (ctrl.signal.aborted) return
          setState('error')
          setMessage((e as Error).message)
          return
        }
        if (ctrl.signal.aborted) return
        setState('thinking')
      }
      let acc = ''
      let ready = valueRef.current.trim() === '' // còn nội dung cũ thì phải xoá trước
      let erasing: Promise<void> | null = null

      // Xoá dần nội dung cũ (sau khi lớp mờ đã hiện ít nhất 600ms)
      const eraseOld = async () => {
        await sleep(Math.max(0, 600 - (Date.now() - startedAt)))
        setState('erasing')
        let cur = valueRef.current
        const step = Math.max(1, Math.ceil(cur.length / 16))
        while (cur.length > 0 && !ctrl.signal.aborted) {
          cur = cur.slice(0, -step)
          onChange(cur)
          await sleep(26)
        }
        ready = true
        if (!ctrl.signal.aborted) {
          setState('writing')
          onChange(acc.trimStart())
        }
      }

      try {
        const mode = await streamSummary(text, kind, ctrl.signal, (chunk) => {
          acc += chunk
          if (!ready) {
            erasing ??= eraseOld()
            return
          }
          setState('writing')
          onChange(acc.trimStart())
        })
        if (erasing) await erasing
        if (ctrl.signal.aborted) return
        setQuick(mode === 'local' || mode === 'fallback')
        setState('idle')
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
        setState('error')
        setMessage((e as Error).message)
      }
      // pdfs đổi theo attachments (mảng mới mỗi lần vẽ), nên phụ thuộc attachments
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [source, kind, onChange, attachments],
  )

  // Tự tóm tắt khi trigger đổi
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (trigger > 0) run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger])

  // Thêm tệp PDF khi ô tóm tắt còn trống -> tự tóm tắt từ tệp
  const pdfCount = useRef(pdfs.length)
  useEffect(() => {
    const added = pdfs.length > pdfCount.current
    pdfCount.current = pdfs.length
    if (added && !valueRef.current.trim() && (state === 'idle' || state === 'error')) run('files')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfs.length])

  useEffect(() => () => abortRef.current?.abort(), [])

  const busy = state === 'reading' || state === 'thinking' || state === 'erasing' || state === 'writing'
  const filesLabel = pdfs.length > 1 ? `Từ ${pdfs.length} tệp PDF` : 'Từ tệp PDF'

  return (
    <FormField
      label={label}
      htmlFor={id}
      required
      error={error}
      labelAction={
        <span className="inline-flex items-center gap-3">
          <button
            type="button"
            onClick={() => run('description')}
            disabled={busy}
            className="inline-flex items-center gap-1 text-caption font-semibold text-brand hover:underline disabled:opacity-50 disabled:no-underline"
          >
            <Icon name="sparkles" size={12} />
            {value ? 'Tóm tắt lại' : 'UCAI tóm tắt'}
          </button>
          {pdfs.length > 0 && (
            <button
              type="button"
              onClick={() => run('files')}
              disabled={busy}
              title={`Tóm tắt nội dung ${pdfs.map((f) => f.name).join(', ')}`}
              className="inline-flex items-center gap-1 text-caption font-semibold text-brand hover:underline disabled:opacity-50 disabled:no-underline"
            >
              <Icon name="file" size={12} />
              {filesLabel}
            </button>
          )}
        </span>
      }
      hint={
        state === 'error' ? (
          <span className="text-danger">{message}</span>
        ) : quick && state === 'idle' ? (
          <span className="inline-flex items-center gap-1 text-text-3">
            <Icon name="sparkles" size={11} className="text-brand" /> Tóm tắt nhanh: trích câu tiêu biểu của
            nội dung (chưa dùng mô hình AI), hãy xem lại.
          </span>
        ) : hint ? (
          hint
        ) : (
          <span className="inline-flex items-center gap-1 text-text-3">
            <Icon name="sparkles" size={11} className="text-brand" /> UCAI tự tóm tắt khi bạn nhập xong mô tả
            {pdfs.length > 0 ? ' hoặc từ tệp PDF đính kèm' : ''}, có thể sửa lại.
          </span>
        )
      }
    >
      <div className="relative">
        <Textarea
          id={id}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          value={value}
          readOnly={busy}
          onChange={(e) => {
            setQuick(false)
            onChange(e.target.value)
          }}
          invalid={!!error}
          className={busy ? 'bg-brand-softer/50' : ''}
        />
        {(state === 'reading' || state === 'thinking' || state === 'erasing') && (
          <span className="pointer-events-none absolute inset-px flex animate-[fade-in_150ms_ease-out] items-center gap-2 rounded-control bg-white/60 px-3 text-body text-brand backdrop-blur-[3px]">
            {/* motion-reduce: hiệu ứng lặp vô hạn bị rút ngắn còn 0,01ms sẽ nhấp nháy liên tục, nên tắt hẳn */}
            <Icon name="sparkles" size={14} className="animate-pulse motion-reduce:animate-none" />
            <span className="animate-pulse motion-reduce:animate-none">
              {state === 'reading' ? 'UCAI đang đọc tệp' : 'UCAI đang tóm tắt'}
            </span>
            {/* U-35: ba chấm sáng dần lần lượt, không nảy */}
            <span className="inline-flex gap-1" aria-hidden="true">
              <span className="size-1 animate-dot-wave rounded-full bg-brand motion-reduce:animate-none" />
              <span className="size-1 animate-dot-wave rounded-full bg-brand [animation-delay:0.15s] motion-reduce:animate-none" />
              <span className="size-1 animate-dot-wave rounded-full bg-brand [animation-delay:0.3s] motion-reduce:animate-none" />
            </span>
          </span>
        )}
        {state === 'writing' && (
          <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-pill bg-white px-2 py-0.5 text-micro font-semibold text-brand shadow-card">
            <Icon name="sparkles" size={10} /> đang viết
          </span>
        )}
      </div>
    </FormField>
  )
}
