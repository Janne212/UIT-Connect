'use client'

import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import Icon, { type IconName } from '../icon/icon'

export type InputSize = 'sm' | 'md'

export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** md = 40px (mặc định), sm = 34px (thanh lọc, ô tìm kiếm trong bảng) */
  inputSize?: InputSize
  /** Viền đỏ khi có lỗi */
  invalid?: boolean
  /** Icon bên trái ô */
  leftIcon?: IconName
  /** Nội dung bên phải ô (ví dụ nút hiện mật khẩu) */
  rightSlot?: ReactNode
  /** Class cho khung bọc ngoài (độ rộng, khoảng cách). className chỉ áp vào ô nhập. */
  containerClassName?: string
}

/** Style nền dùng chung cho các ô nhập (Select cũng dùng lại) */
export const inputBaseClass =
  'w-full rounded-control border bg-white text-text outline-none transition-colors duration-150 ' +
  'placeholder:text-muted hover:border-line-strong focus:border-brand focus:ring-2 focus:ring-brand/20 ' +
  'disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted disabled:hover:border-line'

export const inputSizeClass: Record<InputSize, string> = {
  md: 'h-10 text-body',
  sm: 'h-[34px] text-small',
}

export const inputStateClass = (invalid?: boolean) =>
  invalid ? 'border-danger hover:border-danger focus:border-danger focus:ring-danger/20' : 'border-line'

const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  {
    inputSize = 'md',
    invalid,
    leftIcon,
    rightSlot,
    className = '',
    containerClassName = '',
    type = 'text',
    ...rest
  },
  ref,
) {
  return (
    <div className={`relative w-full ${containerClassName}`}>
      {leftIcon && (
        <span className="pointer-events-none absolute top-1/2 left-3 flex -translate-y-1/2 items-center text-text-3">
          <Icon name={leftIcon} size={15} />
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
          leftIcon ? 'pl-9' : 'pl-3',
          rightSlot ? 'pr-10' : 'pr-3',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      />
      {rightSlot && (
        <span className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center">{rightSlot}</span>
      )}
    </div>
  )
})

export default TextInput
