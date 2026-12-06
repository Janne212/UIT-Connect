'use client'

import { useEffect, type ReactNode } from 'react'
import type { Session } from '@/types'
import { SessionProvider } from '@/hooks/use-session'
import { ToastProvider } from '@/components/ui/toast/toast'
import { hydrateFromStorage } from '@/api/mock/db'
import DevRoleSwitcher from '../dev-role-switcher/dev-role-switcher'
import LiveNotifications from './live-notifications'

/** Bọc toàn bộ ứng dụng: phiên đăng nhập, thông báo nổi, dữ liệu giả */
export default function Providers({
  initialSession,
  children,
}: {
  initialSession: Session | null
  children: ReactNode
}) {
  useEffect(() => {
    hydrateFromStorage()
  }, [])

  return (
    <SessionProvider initialSession={initialSession}>
      <ToastProvider>
        {children}
        <LiveNotifications />
        <DevRoleSwitcher />
      </ToastProvider>
    </SessionProvider>
  )
}
