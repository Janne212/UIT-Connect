import StatusBadge from '../badge/status-badge'

export interface GroupListItemProps {
  name: string
  description: string
  isLeader: boolean
  onOpen: () => void
}

/** Một dòng nhóm trong tab "Nhóm của tôi" (Figma: 15. Nhóm) */
export default function GroupListItem({ name, description, isLeader, onOpen }: GroupListItemProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full animate-fade-in flex-col items-start gap-1 border-b border-line-2 px-5 py-4 text-left transition-colors last:border-0 hover:bg-brand-softer/60"
    >
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-heading text-subtitle font-bold text-ink">{name}</span>
        <StatusBadge tone="info" className="h-5 px-2 text-[10px] normal-case">
          {isLeader ? 'Trưởng nhóm' : 'Thành viên'}
        </StatusBadge>
      </span>
      <span className="text-body text-text-2">{description}</span>
    </button>
  )
}
