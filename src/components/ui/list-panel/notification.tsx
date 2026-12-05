import type { ReactNode } from 'react'

/** Tiêu đề nhóm thông báo theo thời gian: "HÔM NAY", "TUẦN NÀY" */
export function NotificationGroupLabel({ children }: { children: ReactNode }) {
  return (
    <div className="border-y border-line-2 bg-surface-2/60 px-5 py-2 text-caption font-semibold tracking-wide text-text-strong uppercase">
      {children}
    </div>
  )
}

export { default } from './list-panel'
