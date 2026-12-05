'use client'

import { useId, useState, type KeyboardEvent } from 'react'
import Tag from '../badge/tag'
import { inputStateClass } from './text'

export interface TagInputProps {
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  /** Gợi ý để chọn nhanh (hiện khi gõ) */
  suggestions?: string[]
  invalid?: boolean
  id?: string
  /** Giới hạn số thẻ */
  max?: number
}

/**
 * Ô nhập dạng thẻ (Figma form: "Lĩnh vực", "Công nghệ sử dụng", "Kỹ năng mong muốn").
 * Gõ rồi Enter / dấu phẩy để thêm, Backspace khi ô trống để xoá thẻ cuối.
 */
export default function TagInput({
  value,
  onChange,
  placeholder = 'Thêm…',
  suggestions = [],
  invalid,
  id,
  max,
}: TagInputProps) {
  const autoId = useId()
  const [text, setText] = useState('')
  const listId = `${id ?? autoId}-list`

  const add = (raw: string) => {
    const tag = raw.trim().replace(/,$/, '')
    if (!tag || value.includes(tag) || (max && value.length >= max)) return
    onChange([...value, tag])
    setText('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add(text)
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div
      className={`flex min-h-11 w-full flex-wrap items-center gap-1.5 rounded-control border bg-white px-2 py-1.5 transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 ${inputStateClass(invalid)}`}
    >
      {value.map((t) => (
        <Tag
          key={t}
          variant="active"
          onRemove={() => onChange(value.filter((x) => x !== t))}
          removeLabel={`Xoá ${t}`}
        >
          {t}
        </Tag>
      ))}
      <input
        id={id}
        list={suggestions.length ? listId : undefined}
        value={text}
        onChange={(e) => {
          const v = e.target.value
          // chọn từ danh sách gợi ý thì thêm luôn
          if (suggestions.includes(v)) add(v)
          else setText(v)
        }}
        onKeyDown={onKeyDown}
        onBlur={() => add(text)}
        placeholder={value.length ? '' : placeholder}
        aria-invalid={invalid || undefined}
        className="h-7 min-w-[120px] flex-1 border-0 bg-transparent px-1.5 text-body text-text outline-none placeholder:text-muted"
      />
      {suggestions.length > 0 && (
        <datalist id={listId}>
          {suggestions
            .filter((s) => !value.includes(s))
            .map((s) => (
              <option key={s} value={s} />
            ))}
        </datalist>
      )}
    </div>
  )
}
