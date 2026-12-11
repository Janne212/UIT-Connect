import type { NotificationTone } from '@/types'

export interface NotificationListItemProps {
  badge: string
  tone: NotificationTone
  title: string
  body: string
  time: string
  unread: boolean
  onOpen: () => void
}

const tones: Record<NotificationTone, string> = {
  success: 'bg-success-soft text-success',
  info: 'bg-brand-soft text-brand',
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  neutral: 'bg-surface text-text-3',
}

/** Một thông báo (Figma: 20. Thông báo) - chưa đọc có nền xanh nhạt + chấm xanh */
export default function NotificationListItem({
  badge,
  tone,
  title,
  body,
  time,
  unread,
  onOpen,
}: NotificationListItemProps) {
  // U-58: ở nền sáng brand-soft/60 gần trùng brand-softer nên hover chưa đọc không thấy gì: nền sáng dùng
  // brand-soft đủ đậm, nền tối giữ /60 như cũ
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`flex w-full animate-fade-in items-start gap-4 border-b border-line-2 px-5 py-4 text-left transition-colors last:border-0 ${
        unread
          ? 'bg-brand-softer hover:bg-brand-soft dark:hover:bg-brand-soft/60'
          : 'bg-white hover:bg-surface-2'
      }`}
    >
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-lg text-micro font-bold ${tones[tone]}`}
      >
        {badge}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-text">{title}</span>
        <span className="block text-body text-text-2">{body}</span>
        <span className="mt-0.5 block text-caption text-muted">{time}</span>
      </span>
      {unread && <span aria-label="Chưa đọc" className="mt-2 size-2 shrink-0 rounded-full bg-brand" />}
    </button>
  )
}
