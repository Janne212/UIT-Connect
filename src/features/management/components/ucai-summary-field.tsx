'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import FormField from '@/components/ui/formfield/formfield'
import Icon from '@/components/ui/icon/icon'
import Textarea from '@/components/ui/input/textarea'

type UcaiState = 'idle' | 'thinking' | 'erasing' | 'writing' | 'error'
/** U-54: proposal = mô tả proposal ở form tạo kết nối (tóm tắt chính nội dung ô, 2-3 câu) */
type UcaiKind = 'problem' | 'product' | 'proposal'

/** Gọi /api/ai/summarize và nhận chữ trả về dần */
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
 */
export default function UcaiSummaryField({
  id,
  label = 'Mô tả tóm tắt',
  value,
  onChange,
  source,
  kind,
  trigger,
  error,
  hint,
  rows = 2,
  maxLength,
  placeholder,
}: UcaiSummaryFieldProps) {
  const [state, setState] = useState<UcaiState>('idle')
  const [message, setMessage] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const valueRef = useRef(value)
  valueRef.current = value

  const run = useCallback(async () => {
    if (source.trim().length < 20) {
      setState('error')
      setMessage('Nhập mô tả dài hơn (ít nhất 20 ký tự) để UCAI tóm tắt.')
      return
    }
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setState('thinking')
    setMessage('')
    const startedAt = Date.now()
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
      await streamSummary(source, kind, ctrl.signal, (chunk) => {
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
      setState('idle')
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setState('error')
      setMessage((e as Error).message)
    }
  }, [source, kind, onChange])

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

  useEffect(() => () => abortRef.current?.abort(), [])

  const busy = state === 'thinking' || state === 'erasing' || state === 'writing'

  return (
    <FormField
      label={label}
      htmlFor={id}
      required
      error={error}
      labelAction={
        <button
          type="button"
          onClick={run}
          disabled={busy}
          className="inline-flex items-center gap-1 text-caption font-semibold text-brand hover:underline disabled:opacity-50 disabled:no-underline"
        >
          <Icon name="sparkles" size={12} />
          {value ? 'Tóm tắt lại' : 'UCAI tóm tắt'}
        </button>
      }
      hint={
        state === 'error' ? (
          <span className="text-danger">{message}</span>
        ) : hint ? (
          hint
        ) : (
          <span className="inline-flex items-center gap-1 text-text-3">
            <Icon name="sparkles" size={11} className="text-brand" /> UCAI tự tóm tắt khi bạn nhập xong mô tả,
            có thể sửa lại.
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
          onChange={(e) => onChange(e.target.value)}
          invalid={!!error}
          className={busy ? 'bg-brand-softer/50' : ''}
        />
        {(state === 'thinking' || state === 'erasing') && (
          <span className="pointer-events-none absolute inset-px flex animate-[fade-in_150ms_ease-out] items-center gap-2 rounded-control bg-white/60 px-3 text-body text-brand backdrop-blur-[3px]">
            {/* motion-reduce: hiệu ứng lặp vô hạn bị rút ngắn còn 0,01ms sẽ nhấp nháy liên tục, nên tắt hẳn */}
            <Icon name="sparkles" size={14} className="animate-pulse motion-reduce:animate-none" />
            <span className="animate-pulse motion-reduce:animate-none">UCAI đang tóm tắt</span>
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
