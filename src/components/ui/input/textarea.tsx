import { forwardRef, type TextareaHTMLAttributes } from 'react'
import { inputBaseClass, inputStateClass } from './text'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean
}

/** Ô nhập nhiều dòng (mô tả, giới thiệu, lý do...) */
const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid, className = '', rows = 4, ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={[
        inputBaseClass,
        inputStateClass(invalid),
        'resize-y px-3.5 py-2.5 text-body leading-6',
        className,
      ].join(' ')}
      {...rest}
    />
  )
})

export default Textarea
