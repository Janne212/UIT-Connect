'use client'

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@/types'
import { markWelcome, writeSessionCookie } from '@/lib/session'
import { ROLE_HOME } from '@/constants/roles'

interface SessionContextValue {
  session: Session | null
  /** Đăng nhập xong: ghi cookie, chuyển tới `next` hoặc trang chủ của vai trò */
  signIn: (
    session: Session,
    options?: { remember?: boolean; next?: string | null; welcome?: 'back' | 'new' | false },
  ) => void
  signOut: () => void
}

const SessionContext = createContext<SessionContextValue | null>(null)

export function SessionProvider({
  initialSession,
  children,
}: {
  initialSession: Session | null
  children: ReactNode
}) {
  const [session] = useState<Session | null>(initialSession)

  const signIn = useCallback<SessionContextValue['signIn']>((next, options = {}) => {
    writeSessionCookie(next, options.remember ?? true)
    if (options.welcome !== false) markWelcome(options.welcome ?? 'back')
    // Chỉ cho phép chuyển trong nội bộ trang (tránh open redirect)
    const target =
      options.next && options.next.startsWith('/') && !options.next.startsWith('//')
        ? options.next
        : ROLE_HOME[next.role]
    // Tải lại hẳn trang đích: proxy.ts kiểm tra quyền với cookie mới, không còn trạng thái của vai trò cũ
    window.location.assign(target)
  }, [])

  const signOut = useCallback(() => {
    writeSessionCookie(null)
    window.location.assign('/')
  }, [])

  const value = useMemo(() => ({ session, signIn, signOut }), [session, signIn, signOut])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession phải nằm trong <SessionProvider>')
  return ctx
}

/** Dùng trong trang bắt buộc đăng nhập (proxy.ts đã chặn trước, đây chỉ để TypeScript biết chắc có session) */
export function useRequiredSession(): Session {
  const { session } = useSession()
  if (!session) throw new Error('Trang này yêu cầu đăng nhập')
  return session
}
