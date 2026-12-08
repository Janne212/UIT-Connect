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

// Frontend chỉ có 3 vai trò; admin tạm đi theo quyền route của giảng viên (FLAW B-01, L-13)
export const toFrontendRole = (role: Role): FrontendRole => (role === 'admin' ? 'lecturer' : role)

export async function getViewer(): Promise<Viewer> {
  const [db, profile] = await Promise.all([createClient(), getCurrentProfile()])
  const user = profile && profile.is_active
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

export function requireUser(viewer: Viewer, ...roles: Role[]) {
  if (!viewer.user) throw new BridgeError('Vui lòng đăng nhập để tiếp tục')
  if (roles.length && !roles.includes(viewer.user.role)) throw new BridgeError('Bạn không có quyền thực hiện thao tác này')
  return viewer.user
}
