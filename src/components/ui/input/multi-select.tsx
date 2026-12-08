'use client'

import { useCallback, useId, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../icon/icon'
import { dropdownItemClass, dropdownMotion, dropdownPanelClass, useFloating } from '../menu/use-floating'
import { usePresence } from '@/hooks/use-presence'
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
}: MultiSelectProps) {
  const autoId = useId()
  const listId = `${id ?? autoId}-list`
  const [open, setOpen] = useState(false)
  // U-35: giữ khung thêm một lúc khi đóng để chạy hiệu ứng đóng
  const panel = usePresence(open, 160)
  const [active, setActive] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const style = useFloating(open, triggerRef, panelRef, 'bottom-start', close, 320)

  const enabled = options.filter((o) => !o.disabled)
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
      setActive(0)
      setOpen(true)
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
        onClick={() => setOpen((o) => !o)}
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
            <ul id={listId} role="listbox" aria-multiselectable="true" className="flex flex-col">
              {options.map((o) => {
                const idx = enabled.indexOf(o)
                const checked = value.includes(o.value)
                return (
                  <li key={o.value} role="option" aria-selected={checked} aria-disabled={o.disabled}>
                    <button
                      type="button"
                      disabled={o.disabled}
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
