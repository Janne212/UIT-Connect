'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { clearDraftFiles, draftFilesSignature, loadDraftFiles, saveDraftFiles } from '@/lib/draft-files'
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
// Tệp chọn từ máy (chưa tải lên) không lưu được vào localStorage: U-80 lưu riêng ở IndexedDB (src/lib/draft-files.ts)
const savable = (list: Attachment[] | undefined) => (list ?? []).filter((a) => !a.file)
const quiet = (p: Promise<unknown>) => p.catch(() => {})

/**
 * U-06: tự lưu nháp form thêm bài mới vào trình duyệt, sau khi người dùng ngừng nhập AUTOSAVE_MS;
 * form trở về trống thì xóa nháp. `enabled` = form thêm mới đã nạp xong (không dùng khi sửa bài).
 * `empty` phải giữ nguyên giữa các lần render (hằng số hoặc useMemo).
 * U-80: tệp đính kèm chọn từ máy cũng được lưu (IndexedDB) và mở lại cùng bản nháp (trước: thoát ra vào lại thì mất).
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
  // U-80: dấu của các tệp đã ghi IndexedDB; đang đọc lại tệp của bản nháp thì chưa lưu (tránh xóa tệp chưa kịp mở)
  const lastFiles = useRef('')
  const filesReady = useRef(true)
  const restoreGen = useRef(0)

  useEffect(() => {
    if (!enabled || stopped.current) return
    const timer = setTimeout(() => {
      if (stopped.current || !filesReady.current) return
      if (sameValues(values, empty)) {
        clearDraft(key)
        if (lastFiles.current) quiet(clearDraftFiles(key))
        lastSaved.current = ''
        lastFiles.current = ''
        return
      }
      const files = draftFilesSignature(values.attachments)
      if (files !== lastFiles.current) {
        lastFiles.current = files
        saveDraftFiles(key, values.attachments).catch(() =>
          setNote('Không lưu được tệp đính kèm vào bản nháp (trình duyệt hết chỗ hoặc chặn lưu trữ).'),
        )
      }
      const draft = { ...values, attachments: savable(values.attachments) }
      const json = JSON.stringify(draft) + files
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
    /**
     * Mở lại bản nháp đang soạn dở; không có nháp thì trả null.
     * U-80: tệp chọn từ máy đọc từ IndexedDB nên về sau, qua `onFiles` (form thêm vào danh sách tệp đang có).
     */
    restore(onFiles?: (files: Attachment[]) => void): T | null {
      const d = loadDraft<Partial<T>>(key)
      if (!d) {
        quiet(clearDraftFiles(key)) // tệp mồ côi của bản nháp đã xóa
        return null
      }
      const restored: T = { ...empty, ...d, attachments: savable(d.attachments) }
      // form gọi restore lại khi dữ liệu nạp xong (giá trị bị thay bằng `restored`): chỉ lần gọi sau cùng thêm tệp
      const gen = ++restoreGen.current
      filesReady.current = false
      loadDraftFiles(key)
        .then((files) => {
          if (gen !== restoreGen.current) return
          lastFiles.current = draftFilesSignature(files)
          lastSaved.current = JSON.stringify(restored) + lastFiles.current
          if (files.length && !stopped.current) onFiles?.(files)
        })
        .catch(() => {})
        .finally(() => {
          if (gen === restoreGen.current) filesReady.current = true
        })
      lastSaved.current = JSON.stringify(restored)
      setNote('Đã mở lại bản nháp đang soạn dở.')
      return restored
    },
    /** Đã đăng xong hoặc người dùng hủy: ngừng tự lưu và xóa nháp */
    discard() {
      stopped.current = true
      clearDraft(key)
      quiet(clearDraftFiles(key))
    },
  }
}
