'use client'

import type { ReactNode } from 'react'
import Icon from '@/components/ui/icon/icon'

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

/** Tạo "mô tả tóm tắt" giả lập (UCAI): lấy câu đầu của mô tả, tối đa ~180 ký tự */
export function fakeSummarize(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  const first = clean.split(/(?<=[.!?])\s/)[0]
  return first.length > 180 ? first.slice(0, 177).trimEnd() + '…' : first
}

export function UcaiHint() {
  return (
    <span className="inline-flex items-center gap-1 text-caption text-text-3">
      <Icon name="sparkles" size={12} className="text-brand" /> UCAI tự tóm tắt khi bạn nhập xong mô tả
    </span>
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
