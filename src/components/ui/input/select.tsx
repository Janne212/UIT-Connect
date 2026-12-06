'use client'

import { forwardRef, useState, type ChangeEvent, type SelectHTMLAttributes } from 'react'
import Icon from '../icon/icon'
import { inputBaseClass, inputSizeClass, inputStateClass, type InputSize } from './text'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  /** Danh sách lựa chọn - truyền từ ngoài vào, không hard-code trong component */
  options: SelectOption[]
  /** Chữ gợi ý khi chưa chọn (ví dụ "Tất cả kỹ năng") */
  placeholder?: string
  inputSize?: InputSize
  invalid?: boolean
}

const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { options, placeholder, inputSize = 'md', invalid, className = '', value, defaultValue, onChange, ...rest },
  ref,
) {
  // Theo dõi giá trị để đổi màu chữ gợi ý (chạy được cả controlled và uncontrolled)
  const [inner, setInner] = useState(String(defaultValue ?? ''))
  const current = value !== undefined ? String(value) : inner
  const isEmpty = current === ''

  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setInner(e.target.value)
    onChange?.(e)
  }

  return (
    <div className="relative w-full">
      <select
        ref={ref}
        value={value}
        defaultValue={value === undefined ? (defaultValue ?? (placeholder ? '' : undefined)) : undefined}
        onChange={handleChange}
        aria-invalid={invalid || undefined}
        className={[
          inputBaseClass,
          inputSizeClass[inputSize],
          inputStateClass(invalid),
          'cursor-pointer appearance-none pr-10 pl-3.5',
          isEmpty && placeholder ? 'text-muted' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled} className="text-text">
            {o.label}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-text-3">
        <Icon name="chevron-down" size={16} />
      </span>
    </div>
  )
})

export default Select
