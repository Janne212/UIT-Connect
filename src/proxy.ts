import { NextResponse, type NextRequest } from 'next/server'
import type { Session } from '@/types'
import { decodeSession, SESSION_COOKIE } from '@/lib/session'
import { COMPLETE_SIGNUP_PATH, findRouteRule, GUEST_ONLY_ROUTES, PENDING_ALLOWED, ROLE_HOME } from '@/constants/roles'
import { isSupabaseConfigured, updateSession } from '@/lib/supabase/proxy'

/**
 * Chặn route theo vai trò (Next.js 16: proxy.ts thay cho middleware.ts).
 * Quy tắc lấy từ src/constants/roles.ts.
 *
 * - Chưa đăng nhập vào trang cần đăng nhập  -> /login?next=<trang đang mở>
 * - Đăng nhập rồi mà vào sai vai trò         -> trang chủ của vai trò đó
 * - Đăng nhập rồi mà vào /login, /register   -> trang chủ của vai trò đó
 *
 * Có cấu hình Supabase (.env.local): phiên = JWT Supabase (làm mới mỗi request, vai trò từ claim user_role; L-13: admin
 * có vai trò riêng). Chưa có: cookie phiên giả của chế độ dữ liệu mẫu. Đây chỉ là điều hướng; quyền thật do RLS.
 * L-14: tài khoản vừa tạo bằng Google / Apple chưa chọn vai trò (claim signup_pending) chỉ được vào trang hoàn tất đăng ký.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next()
  let session: Session | null
  if (isSupabaseConfigured()) {
    const res = await updateSession(request)
    response = res.response
    if (res.user?.pending) {
      const { pathname } = request.nextUrl
      if (PENDING_ALLOWED.some((r) => pathname === r || pathname.startsWith(r + '/'))) return response
      const r = NextResponse.redirect(new URL(COMPLETE_SIGNUP_PATH, request.url))
      response.cookies.getAll().forEach((c) => r.cookies.set(c))
      return r
    }
    const role = res.user?.role
    session =
      res.user && (role === 'student' || role === 'company' || role === 'lecturer' || role === 'admin')
        ? { userId: res.user.id, role }
        : null
  } else {
    session = decodeSession(request.cookies.get(SESSION_COOKIE)?.value)
  }

  // Chuyển hướng nhưng giữ cookie phiên Supabase vừa làm mới
  const redirect = (url: URL) => {
    const r = NextResponse.redirect(url)
    response.cookies.getAll().forEach((c) => r.cookies.set(c))
    return r
  }
  const { pathname, search } = request.nextUrl

  if (GUEST_ONLY_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/'))) {
    if (session) return redirect(new URL(ROLE_HOME[session.role], request.url))
    return response
  }

  const rule = findRouteRule(pathname)
  if (!rule) return response

  if (!session) {
    const url = new URL('/login', request.url)
    url.searchParams.set('next', pathname + search)
    return redirect(url)
  }
  if (!rule.roles.includes(session.role)) {
    return redirect(new URL(ROLE_HOME[session.role], request.url))
  }
  return response
}

export const config = {
  // Bỏ qua file tĩnh và nội bộ của Next
  matcher: ['/((?!_next/|favicon.ico|.*\.(?:svg|png|jpg|jpeg|webp|ico|woff2?)$).*)'],
}
