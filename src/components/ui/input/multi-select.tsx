'use client'

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../icon/icon'
import { dropdownItemClass, dropdownMotion, dropdownPanelClass, useFloating } from '../menu/use-floating'
import { usePresence } from '@/hooks/use-presence'
import { normalize } from '@/lib/format'
import type { SelectOption } from './select'
import { inputBaseClass, inputSizeClass, inputStateClass, type InputSize } from './text'

export interface MultiSelectProps {
  options: SelectOption[]
  /** Các giá trị đang chọn */
  value: string[]
  onChange: (value: string[]) => void
  /** Chữ khi chưa chọn gì (ví dụ "Tất cả lĩnh vực") */
  placeholder?: string
  inputSize?: InputSize
  invalid?: boolean
  disabled?: boolean
  id?: string
  className?: string
  'aria-label'?: string
  /** U-87: ô tìm kiếm ở đầu danh sách (bộ lọc Lĩnh vực, Công nghệ: danh sách dài) */
  searchable?: boolean
  /** U-87: chữ mờ của ô tìm kiếm */
  searchPlaceholder?: string
}

/**
 * U-19: ô chọn nhiều giá trị (bộ lọc Lĩnh vực, Kỹ năng). Cùng kiểu khung với Select;
 * danh sách giữ mở khi tick để chọn liên tiếp, bấm ra ngoài hoặc Esc để đóng.
 */
export default function MultiSelect({
  options,
  value,
  onChange,
  placeholder = 'Tất cả',
  inputSize = 'md',
  invalid,
  disabled,
  id,
  className = '',
  'aria-label': ariaLabel,
  searchable = false,
  searchPlaceholder = 'Tìm…',
}: MultiSelectProps) {
  const autoId = useId()
  const listId = `${id ?? autoId}-list`
  const [open, setOpen] = useState(false)
  // U-35: giữ khung thêm một lúc khi đóng để chạy hiệu ứng đóng
  const panel = usePresence(open, 160)
  const [active, setActive] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const close = useCallback(() => {
    // U-87: đóng bằng Esc / Tab khi con trỏ ở ô tìm kiếm: trả con trỏ về ô chọn
    if (panelRef.current?.contains(document.activeElement)) triggerRef.current?.focus({ preventScroll: true })
    setOpen(false)
  }, [])
  const style = useFloating(open, triggerRef, panelRef, 'bottom-start', close, 320)
  const openPanel = () => {
    setQuery('')
    setActive(0)
    setOpen(true)
  }

  // U-87: khung đã có vị trí thì đưa con trỏ vào ô tìm kiếm
  const ready = searchable && open && !!style
  useEffect(() => {
    if (ready) searchRef.current?.focus({ preventScroll: true })
  }, [ready])

  const q = normalize(query.trim())
  const shown = searchable && q ? options.filter((o) => normalize(o.label).includes(q)) : options
  const enabled = shown.filter((o) => !o.disabled)
  const selected = options.filter((o) => value.includes(o.value))
  // đọc giá trị mới nhất qua ref: bấm liên tiếp trước khi component vẽ lại không làm mất lựa chọn trước
  const latest = useRef(value)
  latest.current = value
  const toggle = (v: string) => {
    const cur = latest.current
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]
    latest.current = next
    onChange(next)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      openPanel()
      return
    }
    if (!open) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(enabled.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (enabled[active]) toggle(enabled[active].value)
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  // U-87: phím trong ô tìm kiếm: mũi tên chọn dòng, Enter tick / bỏ tick, Tab đóng (Space là gõ chữ)
  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return // đang gõ tiếng Việt bằng bộ gõ
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(enabled.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (enabled[active]) toggle(enabled[active].value)
    } else if (e.key === 'Tab') {
      e.preventDefault()
      close()
    }
  }

  const summary =
    selected.length === 0
      ? placeholder
      : selected.length === 1
        ? selected[0].label
        : `${selected[0].label} +${selected.length - 1}`

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? close() : openPanel())}
        onKeyDown={onKeyDown}
        className={[
          inputBaseClass,
          inputSizeClass[inputSize],
          inputStateClass(invalid),
          'flex cursor-pointer items-center justify-between gap-2 pr-2.5 pl-3 text-left',
          open ? 'border-brand ring-2 ring-brand/20' : '',
          className,
        ].join(' ')}
      >
        <span className={`truncate ${selected.length ? 'text-text' : 'text-muted'}`}>{summary}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          {selected.length > 1 && (
            <span className="rounded-full bg-brand px-1.5 text-[11px] leading-[18px] font-bold text-on-brand tabular-nums">
              {selected.length}
            </span>
          )}
          <Icon
            name="chevron-down"
            size={15}
            className={`text-text-3 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>
      {panel.mounted &&
        createPortal(
          <div
            ref={panelRef}
            style={
              style
                ? { top: style.top, left: style.left, minWidth: style.minWidth, maxHeight: style.maxHeight }
                : { visibility: 'hidden' }
            }
            className={`${dropdownPanelClass} ${dropdownMotion(panel.closing)} flex flex-col`}
          >
            <div className="flex items-center justify-between gap-3 px-2.5 pt-1 pb-1.5 text-caption text-text-3">
              <span>{selected.length ? `Đã chọn ${selected.length}` : 'Chọn một hoặc nhiều'}</span>
              <button
                type="button"
                disabled={!selected.length}
                onClick={() => onChange([])}
                className="font-semibold text-brand enabled:hover:underline disabled:text-muted"
              >
                Bỏ chọn
              </button>
            </div>
            {searchable && (
              <div className="mx-1 mb-1 flex shrink-0 items-center gap-2 rounded-control border border-line px-2 focus-within:border-brand">
                <Icon name="search" size={14} className="shrink-0 text-text-3" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setActive(0)
                  }}
                  onKeyDown={onSearchKey}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  aria-controls={listId}
                  className="h-8 min-w-0 flex-1 border-0 bg-transparent text-body text-text outline-none placeholder:text-muted"
                />
              </div>
            )}
            <ul
              id={listId}
              role="listbox"
              aria-multiselectable="true"
              className={`flex flex-col ${searchable ? 'min-h-0 flex-1 overflow-y-auto' : ''}`}
            >
              {shown.length === 0 && (
                <li className="px-2.5 py-2 text-body text-muted">Không tìm thấy kết quả</li>
              )}
              {shown.map((o) => {
                const idx = enabled.indexOf(o)
                const checked = value.includes(o.value)
                return (
                  <li key={o.value} role="option" aria-selected={checked} aria-disabled={o.disabled}>
                    <button
                      type="button"
                      disabled={o.disabled}
                      // U-87: bấm chọn mà con trỏ vẫn ở ô tìm kiếm, gõ tiếp được ngay
                      onMouseDown={searchable ? (e) => e.preventDefault() : undefined}
                      onMouseEnter={() => idx >= 0 && setActive(idx)}
                      onClick={() => toggle(o.value)}
                      className={dropdownItemClass(idx === active)}
                    >
                      <span
                        aria-hidden
                        className={`grid size-4 shrink-0 place-items-center rounded-[4px] border transition-colors ${
                          checked ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-white'
                        }`}
                      >
                        {checked && <Icon name="check" size={12} strokeWidth={3} />}
                      </span>
                      <span className="truncate">{o.label}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>,
          document.body,
        )}
    </>
  )
}
