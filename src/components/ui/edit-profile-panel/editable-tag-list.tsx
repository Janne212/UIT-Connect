'use client'

import { useState } from 'react'
import Tag from '../badge/tag'
import Icon from '../icon/icon'

export interface EditableTagListProps {
  label: string
  value: string[]
  onChange: (value: string[]) => void
}

/** Một hàng thẻ kỹ năng có nút x và "+ Thêm thẻ" (Figma: 13. Chỉnh sửa hồ sơ SV) */
export default function EditableTagList({ label, value, onChange }: EditableTagListProps) {
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')

  const commit = () => {
    const t = text.trim()
    if (t && !value.includes(t)) onChange([...value, t])
    setText('')
    setAdding(false)
  }

  return (
    <div>
      <p className="mb-2 text-micro font-bold tracking-wide text-text-strong uppercase">{label}</p>
      <div className="flex flex-wrap items-center gap-2">
        {value.map((t) => (
          <Tag key={t} onRemove={() => onChange(value.filter((x) => x !== t))} removeLabel={`Xóa ${t}`}>
            {t}
          </Tag>
        ))}
        {adding ? (
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                commit()
              }
              if (e.key === 'Escape') {
                e.preventDefault() // U-45: không đóng popup chứa ô này
                setText('')
                setAdding(false)
              }
            }}
            placeholder="Nhập rồi Enter"
            className="h-6 w-32 rounded-pill border border-brand bg-white px-2.5 text-caption outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex h-6 items-center gap-1 rounded-pill bg-brand-softer px-2.5 text-caption font-semibold text-brand transition-colors hover:bg-brand-soft"
          >
            <Icon name="plus" size={12} strokeWidth={2.5} />
            Thêm thẻ
          </button>
        )}
      </div>
    </div>
  )
}
