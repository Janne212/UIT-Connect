import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile } from '@/lib/auth/session'
import type { DB } from '@/lib/db'
import type { Role as FrontendRole, Session } from '@/types'
import type { Role } from '@/types/backend'

// Người xem của một lần gọi lớp nối: client Supabase mang phiên (RLS áp dụng) + hồ sơ (null = khách).
export type Viewer = {
  db: DB
  user: { id: string; role: Role; frontendRole: FrontendRole } | null
}

// L-13: frontend có đủ 4 vai trò (trước: admin đi theo giao diện giảng viên, FLAW B-01). Giữ hàm để một chỗ đổi kiểu.
export const toFrontendRole = (role: Role): FrontendRole => role

export async function getViewer(): Promise<Viewer> {
  const [db, profile] = await Promise.all([createClient(), getCurrentProfile()])
  // L-14: tài khoản Google / Apple chưa hoàn tất đăng ký coi như khách (database cũng chặn ghi, xem complete_signup)
  const user = profile && profile.is_active && !profile.signup_pending
    ? { id: profile.id, role: profile.role, frontendRole: toFrontendRole(profile.role) }
    : null
  return { db, user }
}

export function sessionOf(viewer: Viewer): Session | null {
  return viewer.user ? { userId: viewer.user.id, role: viewer.user.frontendRole } : null
}

export class BridgeError extends Error {
  constructor(message: string, public field?: string) {
    super(message)
  }
}

/**
 * U-88: cách đăng nhập của tài khoản ('email' = email + mật khẩu, 'google', 'apple'). Gộp danh tính (identities) với
 * app_metadata.providers: tài khoản nạp bằng seed có thể không có dòng auth.identities.
 */
export function loginProviders(user: { identities?: { provider: string }[]; app_metadata?: { providers?: unknown; provider?: unknown } }) {
  const meta = user.app_metadata ?? {}
  const fromMeta = Array.isArray(meta.providers) ? meta.providers : typeof meta.provider === 'string' ? [meta.provider] : []
  return [...new Set([...(user.identities ?? []).map((i) => i.provider), ...fromMeta.filter((p): p is string => typeof p === 'string')])]
}

export function requireUser(viewer: Viewer, ...roles: Role[]) {
  if (!viewer.user) throw new BridgeError('Vui lòng đăng nhập để tiếp tục')
  if (roles.length && !roles.includes(viewer.user.role)) throw new BridgeError('Bạn không có quyền thực hiện thao tác này')
  return viewer.user
}
