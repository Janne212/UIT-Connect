import type { Role, Session } from '@/types'

/**
 * Phiên đăng nhập GIẢ: lưu {userId, role} trong cookie để cả server (proxy.ts, layout) và
 * trình duyệt cùng đọc được.
 * KHI CÓ BACKEND: thay bằng cookie httpOnly do server cấp (JWT / session id),
 * proxy.ts chỉ cần đọc vai trò từ token.
 */

export const SESSION_COOKIE = 'uc_session'

const ROLES: Role[] = ['student', 'company', 'lecturer', 'admin']

export function encodeSession(session: Session): string {
  return encodeURIComponent(`${session.role}:${session.userId}`)
}

export function decodeSession(value: string | undefined | null): Session | null {
  if (!value) return null
  const [role, userId] = decodeURIComponent(value).split(':')
  if (!userId || !ROLES.includes(role as Role)) return null
  return { role: role as Role, userId }
}

/** Đọc cookie phiên ở trình duyệt (S-07: cookie dùng chung mọi tab nên có thể vừa đổi ở tab khác) */
export function readSessionCookie(): Session | null {
  if (typeof document === 'undefined') return null
  const entry = document.cookie.split('; ').find((c) => c.startsWith(`${SESSION_COOKIE}=`))
  return decodeSession(entry?.slice(SESSION_COOKIE.length + 1))
}

/** Ghi cookie phía trình duyệt. remember = false -> cookie phiên (đóng trình duyệt là mất) */
export function writeSessionCookie(session: Session | null, remember = true) {
  if (typeof document === 'undefined') return
  if (!session) {
    document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`
    return
  }
  const maxAge = remember ? `; max-age=${60 * 60 * 24 * 30}` : ''
  document.cookie = `${SESSION_COOKIE}=${encodeSession(session)}; path=/${maxAge}; samesite=lax`
}

const WELCOME_KEY = 'uc_welcome'

/** Đánh dấu để trang sau khi tải lại hiện lời chào ('back' = đăng nhập, 'new' = vừa đăng ký) */
export function markWelcome(kind: 'back' | 'new') {
  try {
    window.sessionStorage.setItem(WELCOME_KEY, kind)
  } catch {
    /* bỏ qua */
  }
}

/** Đọc rồi xoá dấu chào mừng */
export function consumeWelcome(): 'back' | 'new' | null {
  try {
    const v = window.sessionStorage.getItem(WELCOME_KEY)
    window.sessionStorage.removeItem(WELCOME_KEY)
    return v === 'back' || v === 'new' ? v : null
  } catch {
    return null
  }
}
