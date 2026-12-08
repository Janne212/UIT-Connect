import StatusBadge, { type StatusTone } from '../badge/status-badge'

export interface ConnectionListItemProps {
  title: string
  /** Bên còn lại (nhóm / doanh nghiệp) */
  partyName: string
  description: string
  statusLabel: string
  statusTone: StatusTone
  /** "Đã gửi" / "Đã nhận" */
  directionLabel?: string
  onOpen: () => void
}

/** Một dòng kết nối (Figma: 19. Tiến trình kết nối) */
export default function ConnectionListItem({
  title,
  partyName,
  description,
  statusLabel,
  statusTone,
  directionLabel,
  onOpen,
}: ConnectionListItemProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full animate-fade-in items-center gap-4 border-b border-line-2 px-5 py-4 text-left transition-colors last:border-0 hover:bg-brand-softer/60"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-subtitle font-bold text-ink">{title}</span>
        <span className="mt-0.5 block text-caption font-semibold text-text-strong">
          {partyName}
          {directionLabel && <span className="font-normal text-muted"> · {directionLabel}</span>}
        </span>
        <span className="mt-1 block truncate text-caption text-text-3">{description}</span>
      </span>
      <StatusBadge tone={statusTone} className="shrink-0 normal-case">
        {statusLabel}
      </StatusBadge>
    </button>
  )
}
