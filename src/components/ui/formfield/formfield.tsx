import type { ReactNode } from 'react'

export interface FormFieldProps {
  /** Nhãn phía trên ô nhập */
  label?: ReactNode
  /** id của ô nhập bên trong (để bấm vào nhãn thì focus vào ô) */
  htmlFor?: string
  /** Hiện dấu * đỏ */
  required?: boolean
  /** Phần bên phải dòng nhãn, ví dụ link "Quên mật khẩu?" */
  labelAction?: ReactNode
  /** Gợi ý nhỏ dưới ô nhập */
  hint?: ReactNode
  /** Thông báo lỗi (có lỗi thì thay cho hint) */
  error?: ReactNode
  /** Ô nhập: TextInput, PasswordInput, Select... */
  children: ReactNode
  className?: string
}

export default function FormField({
  label,
  htmlFor,
  required = false,
  labelAction,
  hint,
  error,
  children,
  className = '',
}: FormFieldProps) {
  return (
    <div className={`flex w-full flex-col gap-1.5 ${className}`}>
      {(label || labelAction) && (
        <div className="flex items-center justify-between gap-3">
          {label && (
            <label htmlFor={htmlFor} className="text-caption font-semibold tracking-[0.1px] text-text-2">
              {label}
              {required && (
                <span className="ml-1 text-danger" aria-hidden="true">
                  *
                </span>
              )}
            </label>
          )}
          {labelAction && <div className="text-caption font-semibold text-brand">{labelAction}</div>}
        </div>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-caption text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-caption text-text-3">{hint}</p>
      ) : null}
    </div>
  )
}
