'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../icon/icon'
import { dropdownMotion, dropdownPanelClass, useFloating } from '../menu/use-floating'
import { usePresence } from '@/hooks/use-presence'
import { todayVN } from '@/lib/time'
import { inputBaseClass, inputSizeClass, inputStateClass, type InputSize } from './text'

export interface DateInputProps {
  /** Giá trị dạng YYYY-MM-DD (giống input type="date"), rỗng = chưa chọn */
  value?: string
  /** Giữ dạng giống thẻ input gốc: e.target.value là giá trị mới */
  onChange?: (e: { target: { value: string } }) => void
  /** Ngày nhỏ nhất được chọn (YYYY-MM-DD) */
  min?: string
  placeholder?: string
  inputSize?: InputSize
  invalid?: boolean
  disabled?: boolean
  id?: string
  className?: string
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const pad = (n: number) => String(n).padStart(2, '0')
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parseISO = (s?: string) => {
  const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}
// U-45: "hôm nay" theo giờ Việt Nam (quy tắc 10), không theo múi giờ của máy
const todayDate = () => parseISO(todayVN())!

/**
 * Ô chọn ngày dùng chung. Thay cho lịch mặc định của trình duyệt để cùng kiểu khung,
 * mũi tên và khung thả xuống với các dropdown khác (components/ui/input/select.tsx).
 */
export default function DateInput({
  value = '',
  onChange,
  min,
  placeholder = 'dd/mm/yyyy',
  inputSize = 'md',
  invalid,
  disabled,
  id,
  className = '',
}: DateInputProps) {
  const selected = parseISO(value)
  const minDate = parseISO(min)
  const [open, setOpen] = useState(false)
  // U-35: giữ khung thêm một lúc khi đóng để chạy hiệu ứng đóng
  const panel = usePresence(open, 160)
  const [view, setView] = useState(() => {
    const base = selected ?? todayDate()
    return new Date(base.getFullYear(), base.getMonth(), 1)
  })
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const style = useFloating(open, triggerRef, panelRef, 'bottom-start', close, 380)

  const todayISO = todayVN()

  // 6 hàng x 7 ngày, tuần bắt đầu từ thứ Hai
  const days = useMemo(() => {
    const first = new Date(view.getFullYear(), view.getMonth(), 1)
    const offset = (first.getDay() + 6) % 7
    return Array.from({ length: 42 }, (_, i) => new Date(view.getFullYear(), view.getMonth(), 1 - offset + i))
  }, [view])

  const pick = (d: Date | null) => {
    onChange?.({ target: { value: d ? toISO(d) : '' } })
    setOpen(false)
    triggerRef.current?.focus()
  }

  const openPanel = () => {
    const base = selected ?? todayDate()
    setView(new Date(base.getFullYear(), base.getMonth(), 1))
    setOpen(true)
  }

  const shiftMonth = (n: number) => setView((v) => new Date(v.getFullYear(), v.getMonth() + n, 1))

  const navBtn =
    'grid size-7 place-items-center rounded-[6px] text-text-3 transition-colors hover:bg-brand-softer hover:text-brand'

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openPanel())}
        className={[
          inputBaseClass,
          inputSizeClass[inputSize],
          inputStateClass(invalid),
          'flex cursor-pointer items-center justify-between gap-2 pr-2.5 pl-3 text-left',
          open ? 'border-brand ring-2 ring-brand/20' : '',
          className,
        ].join(' ')}
      >
        <span className={`flex items-center gap-2 truncate ${selected ? 'text-text' : 'text-muted'}`}>
          <Icon name="calendar" size={15} className="shrink-0 text-text-3" />
          {selected
            ? `${pad(selected.getDate())}/${pad(selected.getMonth() + 1)}/${selected.getFullYear()}`
            : placeholder}
        </span>
        <Icon
          name="chevron-down"
          size={15}
          className={`shrink-0 text-text-3 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {panel.mounted &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Chọn ngày"
            style={
              style
                ? { top: style.top, left: style.left, maxHeight: style.maxHeight }
                : { visibility: 'hidden' }
            }
            className={`${dropdownPanelClass} ${dropdownMotion(panel.closing)} w-[272px] !p-2.5`}
          >
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                className={navBtn}
                onClick={() => shiftMonth(-1)}
                aria-label="Tháng trước"
              >
                <Icon name="chevron-left" size={16} />
              </button>
              <span className="text-body font-semibold text-ink">
                Tháng {view.getMonth() + 1}, {view.getFullYear()}
              </span>
              <button type="button" className={navBtn} onClick={() => shiftMonth(1)} aria-label="Tháng sau">
                <Icon name="chevron-right" size={16} />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center">
              {WEEKDAYS.map((w) => (
                <span key={w} className="py-1 text-micro font-semibold text-text-3">
                  {w}
                </span>
              ))}
              {days.map((d) => {
                const iso = toISO(d)
                const inMonth = d.getMonth() === view.getMonth()
                const isSelected = iso === value
                const isToday = iso === todayISO
                const isDisabled = !!minDate && d < minDate
                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => pick(d)}
                    aria-pressed={isSelected}
                    className={[
                      'h-8 rounded-[6px] text-body transition-colors disabled:cursor-not-allowed disabled:opacity-30',
                      isSelected
                        ? 'bg-brand font-semibold text-on-brand'
                        : `hover:bg-brand-softer hover:text-brand ${inMonth ? 'text-text' : 'text-muted'}`,
                      isToday && !isSelected
                        ? 'font-semibold text-brand ring-1 ring-brand/40 ring-inset'
                        : '',
                    ].join(' ')}
                  >
                    {d.getDate()}
                  </button>
                )
              })}
            </div>
            <div className="mt-2 flex justify-between border-t border-line-2 pt-2">
              <button
                type="button"
                onClick={() => pick(null)}
                className="rounded-[6px] px-2 py-1 text-caption font-semibold text-text-3 hover:bg-surface hover:text-ink"
              >
                Xóa
              </button>
              <button
                type="button"
                onClick={() => pick(todayDate())}
                disabled={!!min && todayISO < min}
                className="rounded-[6px] px-2 py-1 text-caption font-semibold text-brand hover:bg-brand-softer disabled:opacity-40"
              >
                Hôm nay
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
