import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ButtonVariant =
  'primary' | 'accent' | 'outline' | 'secondary' | 'danger' | 'danger-outline' | 'ghost'
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: xanh đặc | accent: cam | outline: viền xanh | secondary: viền xám (Google/Apple) | danger: đỏ | danger-outline: viền đỏ (Từ chối) | ghost: chỉ chữ */
  variant?: ButtonVariant
  /** md = 44px (mặc định, đúng Figma) */
  size?: ButtonSize
  fullWidth?: boolean
  /** Icon / nội dung đặt trước chữ */
  leftIcon?: ReactNode
  /** Icon / nội dung đặt sau chữ (ví dụ mũi tên) */
  rightIcon?: ReactNode
}

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover active:bg-brand-active disabled:hover:bg-line-2',
  accent: 'bg-accent text-on-accent font-bold hover:bg-accent-hover active:brightness-95 disabled:hover:bg-line-2',
  outline:
    'border border-brand bg-white text-brand hover:bg-brand-softer active:bg-brand-soft disabled:hover:bg-line-2',
  secondary:
    'border border-line bg-white text-ink hover:border-line-strong hover:bg-surface active:bg-line-2',
  danger: 'bg-danger-strong text-on-brand hover:bg-danger active:brightness-90 disabled:hover:bg-line-2',
  'danger-outline':
    'border border-danger-strong bg-white text-danger-strong hover:bg-danger-soft active:brightness-95',
  ghost: 'bg-transparent text-brand hover:bg-brand-softer active:bg-brand-soft disabled:hover:bg-transparent',
}

const sizes: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-caption',
  sm: 'h-8 px-3.5 text-small',
  md: 'h-10 px-4 text-body',
  lg: 'h-11 px-5 text-subtitle',
}

/** Class của nút - dùng lại cho LinkButton (thẻ <a>) */
export function buttonClass({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
}: { variant?: ButtonVariant; size?: ButtonSize; fullWidth?: boolean; className?: string } = {}) {
  return [
    'inline-flex items-center justify-center gap-2 rounded-control font-semibold tracking-[0.1px] whitespace-nowrap',
    'transition-colors duration-150 select-none',
    'disabled:cursor-not-allowed disabled:border-transparent disabled:bg-line-2 disabled:text-muted',
    sizes[size],
    variants[variant],
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}

export default function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  leftIcon,
  rightIcon,
  type = 'button',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      // disabled: xám, giống nút "Đã hết hạn" ở Figma
      className={buttonClass({ variant, size, fullWidth, className })}
      {...rest}
    >
      {leftIcon}
      {children}
      {rightIcon}
    </button>
  )
}
