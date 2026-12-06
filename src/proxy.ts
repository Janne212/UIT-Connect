import { NextResponse, type NextRequest } from 'next/server'
import { decodeSession, SESSION_COOKIE } from '@/lib/session'
import { findRouteRule, GUEST_ONLY_ROUTES, ROLE_HOME } from '@/constants/roles'
import { isSupabaseConfigured, updateSession } from '@/lib/supabase/proxy'

/**
 * Chặn route theo vai trò (Next.js 16: proxy.ts thay cho middleware.ts).
 * Quy tắc lấy từ src/constants/roles.ts.
 *
 * - Chưa đăng nhập vào trang cần đăng nhập  -> /login?next=<trang đang mở>
 * - Đăng nhập rồi mà vào sai vai trò         -> trang chủ của vai trò đó
 * - Đăng nhập rồi mà vào /login, /register   -> trang chủ của vai trò đó
 */
export async function proxy(request: NextRequest) {
  // Có cấu hình Supabase (.env.local) thì làm mới phiên Supabase; chưa có thì frontend chạy dữ liệu giả như cũ
  const pass = () => (isSupabaseConfigured() ? updateSession(request) : NextResponse.next())
  const { pathname, search } = request.nextUrl
  const session = decodeSession(request.cookies.get(SESSION_COOKIE)?.value)

  if (GUEST_ONLY_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/'))) {
    if (session) return NextResponse.redirect(new URL(ROLE_HOME[session.role], request.url))
    return pass()
  }

  const rule = findRouteRule(pathname)
  if (!rule) return pass()

  if (!session) {
    const url = new URL('/login', request.url)
    url.searchParams.set('next', pathname + search)
    return NextResponse.redirect(url)
  }
  if (!rule.roles.includes(session.role)) {
    return NextResponse.redirect(new URL(ROLE_HOME[session.role], request.url))
  }
  return pass()
}

export const config = {
  // Bỏ qua file tĩnh và nội bộ của Next
  matcher: ['/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|woff2?)$).*)'],
}
