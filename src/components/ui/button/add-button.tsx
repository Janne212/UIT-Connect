import Icon from '../icon/icon'
import Button from './button'
import LinkButton from './link-button'
import type { ButtonVariant } from './button'

export interface AddButtonProps {
  label: string
  href?: string
  onClick?: () => void
  variant?: ButtonVariant
}

/**
 * Nút "Thêm ..." đặt cạnh tiêu đề trang.
 * Máy tính: nút có chữ. Điện thoại: chỉ còn nút tròn dấu +.
 */
export default function AddButton({ label, href, onClick, variant = 'accent' }: AddButtonProps) {
  const content = (
    <>
      <Icon name="plus" size={16} strokeWidth={2.4} className="sm:hidden" />
      <span className="hidden sm:inline">{label}</span>
    </>
  )
  const cls = 'max-sm:size-9 max-sm:rounded-full max-sm:px-0'
  return href ? (
    <LinkButton href={href} variant={variant} size="sm" className={cls} aria-label={label}>
      {content}
    </LinkButton>
  ) : (
    <Button variant={variant} size="sm" className={cls} onClick={onClick} aria-label={label}>
      {content}
    </Button>
  )
}
