'use client'

import { useEffect, type ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import type { Session } from '@/types'
import { SessionProvider } from '@/hooks/use-session'
import { ThemeProvider } from '@/hooks/use-theme'
import { ToastProvider } from '@/components/ui/toast/toast'
import { hydrateFromStorage } from '@/api/mock/db'
import { BACKEND } from '@/api/backend/config'
import { bootstrap } from '@/api/backend/client'
import RealtimeNotifications from './realtime-notifications'
import DevRoleSwitcher from '../dev-role-switcher/dev-role-switcher'
import GuestDetailGate from '../guest-detail-gate/guest-detail-gate'
import NetworkStatus from '../network-status/network-status'
import LiveNotifications from './live-notifications'
import SessionWatcher from './session-watcher'

/** Bọc toàn bộ ứng dụng: phiên đăng nhập, thông báo nổi, dữ liệu (server hoặc dữ liệu mẫu) */
export default function Providers({
  initialSession,
  children,
}: {
  initialSession: Session | null
  children: ReactNode
}) {
  useEffect(() => {
    // Chế độ BACKEND: tải phiên + dữ liệu của tôi từ server; chế độ dữ liệu mẫu: nạp dữ liệu đã lưu trong trình duyệt
    if (BACKEND) void bootstrap()
    else hydrateFromStorage()
  }, [])

  return (
    // reducedMotion="user": người dùng bật "giảm chuyển động" trong hệ điều hành thì hiệu ứng trượt chỉ còn đổi tức thì
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <SessionProvider initialSession={initialSession}>
          <ToastProvider>
            {children}
            <LiveNotifications />
            <SessionWatcher />
            {/* U-39: báo mất mạng / mạng chậm, có mạng lại thì đọc lại dữ liệu */}
            <NetworkStatus />
            {/* U-42: khách bấm vào bài toán / sản phẩm thì hiện popup mời đăng nhập */}
            <GuestDetailGate />
            {BACKEND ? initialSession && <RealtimeNotifications userId={initialSession.userId} /> : <DevRoleSwitcher />}
          </ToastProvider>
        </SessionProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
