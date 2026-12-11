'use client'

import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import Icon from '../icon/icon'

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  /** Nội dung bên cạnh ô tick (có thể là chữ hoặc link) */
  label?: ReactNode
}

const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, className = '', ...rest },
  ref,
) {
  return (
    <label
      className={`inline-flex cursor-pointer items-start gap-2.5 select-none has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 ${className}`}
    >
      <span className="relative mt-0.5 inline-flex size-4 shrink-0">
        <input
          ref={ref}
          type="checkbox"
          className={
            'peer absolute inset-0 size-4 cursor-[inherit] appearance-none rounded-[4px] border border-line-strong bg-white ' +
            'transition-colors hover:border-brand checked:border-brand checked:bg-brand'
          }
          {...rest}
        />
        <Icon
          name="check"
          size={12}
          strokeWidth={3}
          className="pointer-events-none absolute inset-0 m-auto text-on-brand opacity-0 peer-checked:opacity-100"
        />
      </span>
      {label && <span className="text-small leading-5 text-text-2">{label}</span>}
    </label>
  )
})

export default Checkbox
