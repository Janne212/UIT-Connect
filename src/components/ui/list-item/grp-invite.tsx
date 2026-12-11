import type { ReactNode } from 'react'

export interface GroupInviteItemProps {
  name: string
  description: string
  /** Ví dụ "Trần Gia Huy mời bạn · 2 ngày trước" */
  meta?: string
  actions: ReactNode
}

/** Một lời mời vào nhóm (Figma: 15. Nhóm - tab Lời mời) */
export default function GroupInviteItem({ name, description, meta, actions }: GroupInviteItemProps) {
  return (
    <div className="flex animate-fade-in flex-col gap-3 border-b border-line-2 px-5 py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-heading text-subtitle font-bold text-ink">{name}</p>
        <p className="text-body text-text-2">{description}</p>
        {meta && <p className="mt-1 text-caption text-muted">{meta}</p>}
      </div>
      <div className="flex shrink-0 gap-2">{actions}</div>
    </div>
  )
}
