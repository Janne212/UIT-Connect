'use client'

import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import Icon, { type IconName } from '../icon/icon'

export type InputSize = 'sm' | 'md'

export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** md = 44px (mặc định, đúng Figma), sm = 36px (thanh lọc) */
  inputSize?: InputSize
  /** Viền đỏ khi có lỗi */
  invalid?: boolean
  /** Icon bên trái ô */
  leftIcon?: IconName
  /** Nội dung bên phải ô (ví dụ nút hiện mật khẩu) */
  rightSlot?: ReactNode
}

/** Style nền dùng chung cho các ô nhập (Select cũng dùng lại) */
export const inputBaseClass =
  'w-full rounded-control border bg-white text-text outline-none transition-colors duration-150 ' +
  'placeholder:text-muted hover:border-line-strong focus:border-brand focus:ring-2 focus:ring-brand/20 ' +
  'disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted disabled:hover:border-line'

export const inputSizeClass: Record<InputSize, string> = {
  md: 'h-11 text-body',
  sm: 'h-9 text-small',
}

export const inputStateClass = (invalid?: boolean) =>
  invalid ? 'border-danger hover:border-danger focus:border-danger focus:ring-danger/20' : 'border-line'

const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { inputSize = 'md', invalid, leftIcon, rightSlot, className = '', type = 'text', ...rest },
  ref,
) {
  return (
    <div className="relative w-full">
      {leftIcon && (
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-text-3">
          <Icon name={leftIcon} size={16} />
        </span>
      )}
      <input
        ref={ref}
        type={type}
        aria-invalid={invalid || undefined}
        className={[
          inputBaseClass,
          inputSizeClass[inputSize],
          inputStateClass(invalid),
          leftIcon ? 'pl-10' : 'pl-3.5',
          rightSlot ? 'pr-11' : 'pr-3.5',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      />
      {rightSlot && <span className="absolute inset-y-0 right-2 flex items-center">{rightSlot}</span>}
    </div>
  )
})

export default TextInput
