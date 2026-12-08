'use client'

import { useCallback, useId, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../icon/icon'
import { dropdownItemClass, dropdownMotion, dropdownPanelClass, useFloating } from '../menu/use-floating'
import { usePresence } from '@/hooks/use-presence'
import { inputBaseClass, inputSizeClass, inputStateClass, type InputSize } from './text'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps {
  /** Danh sách lựa chọn - truyền từ ngoài vào, không hard-code trong component */
  options: SelectOption[]
  value?: string
  /** Giữ dạng giống thẻ select gốc: e.target.value là giá trị mới */
  onChange?: (e: { target: { value: string } }) => void
  /** Chữ gợi ý khi chưa chọn (ví dụ "Tất cả kỹ năng") */
  placeholder?: string
  inputSize?: InputSize
  invalid?: boolean
  disabled?: boolean
  id?: string
  className?: string
  'aria-label'?: string
}

/**
 * Ô chọn dùng chung toàn trang (bộ lọc, form). Thay cho thẻ <select> gốc của trình duyệt
 * để mọi danh sách thả xuống cùng một kiểu khung và mũi tên thả/thu.
 */
export default function Select({
  options,
  value = '',
  onChange,
  placeholder,
  inputSize = 'md',
  invalid,
  disabled,
  id,
  className = '',
  'aria-label': ariaLabel,
}: SelectProps) {
  const autoId = useId()
  const listId = `${id ?? autoId}-list`
  const [open, setOpen] = useState(false)
  // U-35: giữ khung thêm một lúc khi đóng để chạy hiệu ứng đóng
  const panel = usePresence(open, 160)
  const [active, setActive] = useState(0)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLUListElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const style = useFloating(open, triggerRef, panelRef, 'bottom-start', close)

  // Placeholder trùng tên một lựa chọn (ví dụ "Mới nhất") thì không thêm dòng placeholder riêng,
  // coi lựa chọn đó là mặc định khi chưa chọn gì.
  const placeholderIsOption = !!placeholder && options.some((o) => o.label === placeholder)
  const selected =
    options.find((o) => o.value === value) ??
    (value === '' && placeholderIsOption ? options.find((o) => o.label === placeholder) : undefined)
  const enabled = options.filter((o) => !o.disabled)

  const choose = (v: string) => {
    onChange?.({ target: { value: v } })
    setOpen(false)
    triggerRef.current?.focus()
  }

  const openList = () => {
    if (disabled) return
    setActive(
      Math.max(
        0,
        enabled.findIndex((o) => o.value === value),
      ),
    )
    setOpen(true)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      openList()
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
      if (enabled[active]) choose(enabled[active].value)
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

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
        onClick={() => (open ? setOpen(false) : openList())}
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
        <span className={`truncate ${selected ? 'text-text' : 'text-muted'}`}>
          {selected?.label ?? placeholder ?? 'Chọn…'}
        </span>
        <Icon
          name="chevron-down"
          size={15}
          className={`shrink-0 text-text-3 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {panel.mounted &&
        createPortal(
          <ul
            ref={panelRef}
            id={listId}
            role="listbox"
            style={
              style
                ? { top: style.top, left: style.left, minWidth: style.minWidth, maxHeight: style.maxHeight }
                : { visibility: 'hidden' }
            }
            className={`${dropdownPanelClass} ${dropdownMotion(panel.closing)}`}
          >
            {placeholder && !placeholderIsOption && (
              <li role="option" aria-selected={!selected}>
                <button
                  type="button"
                  className={`${dropdownItemClass(!selected)} text-text-3`}
                  onClick={() => choose('')}
                >
                  {placeholder}
                </button>
              </li>
            )}
            {options.map((o) => {
              const idx = enabled.indexOf(o)
              const isSelected = o === selected
              return (
                <li key={o.value} role="option" aria-selected={isSelected} aria-disabled={o.disabled}>
                  <button
                    type="button"
                    disabled={o.disabled}
                    onMouseEnter={() => idx >= 0 && setActive(idx)}
                    onClick={() => choose(o.value)}
                    className={`${dropdownItemClass(idx === active)} justify-between`}
                  >
                    <span>{o.label}</span>
                    {isSelected && <Icon name="check" size={14} className="text-brand" />}
                  </button>
                </li>
              )
            })}
          </ul>,
          document.body,
        )}
    </>
  )
}
