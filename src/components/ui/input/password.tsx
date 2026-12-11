'use client'

import { forwardRef, useState } from 'react'
import Icon from '../icon/icon'
import TextInput, { type TextInputProps } from './text'

export interface PasswordInputProps extends Omit<TextInputProps, 'type' | 'rightSlot' | 'leftIcon'> {
  /** Nhãn đọc cho nút khi mật khẩu đang ẩn */
  showLabel?: string
  /** Nhãn đọc cho nút khi mật khẩu đang hiện */
  hideLabel?: string
}

const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput(
  { showLabel = 'Hiện mật khẩu', hideLabel = 'Ẩn mật khẩu', autoComplete = 'current-password', ...rest },
  ref,
) {
  const [visible, setVisible] = useState(false)
  return (
    <TextInput
      ref={ref}
      type={visible ? 'text' : 'password'}
      autoComplete={autoComplete}
      rightSlot={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
          disabled={rest.disabled}
          className="inline-flex size-8 items-center justify-center rounded-lg text-text-3 transition-colors enabled:hover:text-ink disabled:cursor-not-allowed"
        >
          {/* U-10: đang ẩn mật khẩu -> mắt nhắm, đang hiện -> mắt mở (trước bị ngược) */}
          <Icon name={visible ? 'eye' : 'eye-off'} size={18} />
        </button>
      }
      {...rest}
    />
  )
})

export default PasswordInput
