'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Attachment } from '@/types'

/** Khối nhóm trường trong form ("Thông tin chung", "Phân loại và yêu cầu") */
export function FormSection({
  title,
  note,
  children,
}: {
  title: string
  note?: string
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-subtitle">{title}</h2>
        {note && <p className="text-caption text-text-3 italic">{note}</p>}
      </div>
      {children}
    </section>
  )
}

/** Lưu nháp form vào trình duyệt */
export function loadDraft<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function saveDraft(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function clearDraft(key: string) {
  try {
    window.localStorage.removeItem(key)
  } catch {
    /* bỏ qua */
  }
}

/** So sánh giá trị form theo từng trường của b (không phụ thuộc thứ tự khóa) */
export function sameValues<T extends object>(a: T, b: T) {
  return (Object.keys(b) as (keyof T)[]).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]))
}

const AUTOSAVE_MS = 800
// Tệp chọn từ máy (chưa tải lên) không lưu được vào nháp
const savable = (list: Attachment[] | undefined) => (list ?? []).filter((a) => !a.file)

/**
 * U-06: tự lưu nháp form thêm bài mới vào trình duyệt, sau khi người dùng ngừng nhập AUTOSAVE_MS;
 * form trở về trống thì xóa nháp. `enabled` = form thêm mới đã nạp xong (không dùng khi sửa bài).
 * `empty` phải giữ nguyên giữa các lần render (hằng số hoặc useMemo).
 */
export function useDraftAutosave<T extends { attachments: Attachment[] }>(
  key: string,
  values: T,
  empty: T,
  enabled: boolean,
) {
  const [note, setNote] = useState<string | null>(null)
  // đã đăng / đã hủy: không tự lưu nữa (tránh ghi lại bản nháp vừa xóa)
  const stopped = useRef(false)
  const lastSaved = useRef('')

  useEffect(() => {
    if (!enabled || stopped.current) return
    const timer = setTimeout(() => {
      if (stopped.current) return
      if (sameValues(values, empty)) {
        clearDraft(key)
        lastSaved.current = ''
        return
      }
      const draft = { ...values, attachments: savable(values.attachments) }
      const json = JSON.stringify(draft)
      if (json === lastSaved.current) return
      if (saveDraft(key, draft)) {
        lastSaved.current = json
        const time = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
        setNote(`Đã tự động lưu nháp lúc ${time}.`)
      }
    }, AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [key, values, empty, enabled])

  return {
    /** Dòng trạng thái nháp cho chân form */
    note,
    /** Mở lại bản nháp đang soạn dở; không có nháp thì trả null */
    restore(): T | null {
      const d = loadDraft<Partial<T>>(key)
      if (!d) return null
      const restored: T = { ...empty, ...d, attachments: savable(d.attachments) }
      lastSaved.current = JSON.stringify(restored)
      setNote('Đã mở lại bản nháp đang soạn dở.')
      return restored
    },
    /** Đã đăng xong hoặc người dùng hủy: ngừng tự lưu và xóa nháp */
    discard() {
      stopped.current = true
      clearDraft(key)
    },
  }
}
