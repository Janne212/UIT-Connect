'use client'

import { useCallback, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import Tag from '../badge/tag'
import Icon from '../icon/icon'
import { dropdownItemClass, dropdownMotion, dropdownPanelClass, useFloating } from '../menu/use-floating'
import { usePresence } from '@/hooks/use-presence'
import { normalize } from '@/lib/format'
import { inputStateClass } from './text'

export interface TagInputProps {
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  /** Gợi ý để chọn nhanh (bấm mũi tên hoặc gõ để lọc) */
  suggestions?: string[]
  invalid?: boolean
  id?: string
  /** Giới hạn số thẻ */
  max?: number
  /** U-84: chỉ nhận giá trị có trong `suggestions` (ô Lĩnh vực: danh mục cố định ở database) */
  strict?: boolean
}

/**
 * Ô nhập dạng thẻ (form: "Lĩnh vực", "Công nghệ sử dụng", "Kỹ năng mong muốn").
 * Gõ rồi Enter / dấu phẩy để thêm, Backspace khi ô trống để xoá thẻ cuối.
 * Danh sách gợi ý dùng chung khung với ô chọn (Select).
 */
export default function TagInput({
  value,
  onChange,
  placeholder = 'Thêm…',
  suggestions = [],
  invalid,
  id,
  max,
  strict = false,
}: TagInputProps) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  // U-45: -1 = chưa chọn gợi ý nào bằng phím mũi tên / chuột, Enter thêm đúng chữ đã gõ
  const [active, setActive] = useState(-1)
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLUListElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const style = useFloating(open, boxRef, panelRef, 'bottom-start', close)
  const full = !!max && value.length >= max

  const filtered = suggestions.filter(
    (s) => !value.includes(s) && normalize(s).includes(normalize(text.trim())),
  )
  // U-35: giữ khung gợi ý thêm một lúc khi đóng để chạy hiệu ứng đóng
  const panel = usePresence(open && !full && filtered.length > 0, 160)

  const add = (raw: string) => {
    const typed = raw.trim().replace(/,$/, '')
    // U-84: chữ gõ trùng một gợi ý (khác hoa thường, dấu) luôn dùng đúng tên gợi ý, kể cả khi rời ô (trước chỉ khi
    // Enter), để nhãn của bài khớp nhãn của bộ lọc. strict: chữ không có trong gợi ý thì bỏ.
    const known = suggestions.find((s) => normalize(s) === normalize(typed))
    const tag = known ?? (strict ? '' : typed)
    if (strict && typed && !known) setText('')
    if (!tag || value.some((v) => normalize(v) === normalize(tag)) || full) return
    onChange([...value, tag])
    setText('')
    setActive(-1)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(filtered.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      // U-45: trước đây Enter luôn lấy gợi ý đầu tiên, gõ "AI" thành "AI ứng dụng". Giờ chỉ lấy gợi ý
      // khi đã chọn bằng mũi tên / chuột; chữ gõ trùng một gợi ý (khác hoa thường, dấu) thì dùng tên gợi ý.
      const picked = e.key === 'Enter' && open ? filtered[active] : undefined
      // strict: Enter khi chỉ còn một gợi ý khớp chữ đang gõ thì chọn gợi ý đó
      const only = strict && text.trim() && filtered.length === 1 ? filtered[0] : undefined
      add(picked ?? only ?? text)
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <>
      <div
        ref={boxRef}
        onClick={() => inputRef.current?.focus()}
        className={`flex min-h-10 w-full cursor-text flex-wrap items-center gap-1.5 rounded-control border bg-white py-1.5 pr-2 pl-2 transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 ${inputStateClass(invalid)}`}
      >
        {value.map((t) => (
          <Tag
            key={t}
            variant="active"
            onRemove={() => onChange(value.filter((x) => x !== t))}
            removeLabel={`Xóa ${t}`}
          >
            {t}
          </Tag>
        ))}
        <input
          ref={inputRef}
          id={id}
          value={text}
          disabled={full}
          onChange={(e) => {
            setText(e.target.value)
            setActive(-1)
            if (suggestions.length) setOpen(true)
          }}
          onFocus={() => suggestions.length && setOpen(true)}
          onKeyDown={onKeyDown}
          onBlur={() => {
            // chờ lượt bấm vào gợi ý xử lý xong
            setTimeout(() => {
              if (!panelRef.current?.contains(document.activeElement)) add(text)
            }, 120)
          }}
          placeholder={value.length ? '' : placeholder}
          aria-invalid={invalid || undefined}
          aria-expanded={open}
          role={suggestions.length ? 'combobox' : undefined}
          className="h-6 min-w-[100px] flex-1 border-0 bg-transparent px-1 text-body text-text outline-none placeholder:text-muted disabled:cursor-not-allowed"
        />
        {suggestions.length > 0 && !full && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={open ? 'Đóng gợi ý' : 'Mở gợi ý'}
            onClick={(e) => {
              e.stopPropagation()
              setOpen((v) => !v)
              inputRef.current?.focus()
            }}
            className="ml-auto inline-flex size-6 items-center justify-center text-text-3"
          >
            <Icon
              name="chevron-down"
              size={15}
              className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>
      {panel.mounted &&
        createPortal(
          <ul
            ref={panelRef}
            role="listbox"
            style={
              style
                ? { top: style.top, left: style.left, minWidth: style.minWidth, maxHeight: style.maxHeight }
                : { visibility: 'hidden' }
            }
            className={`${dropdownPanelClass} ${dropdownMotion(panel.closing)}`}
          >
            {filtered.map((s, i) => (
              <li key={s} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => {
                    add(s)
                    inputRef.current?.focus()
                  }}
                  className={dropdownItemClass(i === active)}
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  )
}
