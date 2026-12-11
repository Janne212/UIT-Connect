import Button from '../button/button'
import Icon from '../icon/icon'
import EmptyState from './empty-state'

export interface LoadErrorProps {
  /** Gọi lại hàm đọc (useApi().reload) */
  onRetry: () => void
  /** Đang đọc lại: khóa nút */
  retrying?: boolean
  title?: string
  description?: string
  /** card: có nền trắng + bóng | plain: đặt trong panel có sẵn */
  variant?: 'card' | 'plain'
  className?: string
}

/**
 * D-02: đọc dữ liệu lỗi (mất mạng, server lỗi, quá thời gian) thì báo lỗi + nút Thử lại,
 * không hiện "Không tìm thấy…" như thể danh sách rỗng.
 */
export default function LoadError({
  onRetry,
  retrying = false,
  title = 'Không tải được dữ liệu',
  description = 'Kết nối tới máy chủ bị gián đoạn hoặc có lỗi xảy ra. Hãy kiểm tra mạng rồi thử lại.',
  variant = 'card',
  className = '',
}: LoadErrorProps) {
  return (
    <EmptyState
      variant={variant}
      icon="alert-circle"
      title={title}
      description={description}
      className={className}
      action={
        <Button variant="outline" disabled={retrying} onClick={onRetry} leftIcon={<Icon name="refresh" size={16} />}>
          {retrying ? 'Đang tải…' : 'Thử lại'}
        </Button>
      }
    />
  )
}
