import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { decodeSession, SESSION_COOKIE } from '@/lib/session'

/** /profiles/student = hồ sơ của chính sinh viên đang đăng nhập (proxy.ts đã chặn vai trò khác) */
export default async function MyStudentProfile() {
  const session = decodeSession((await cookies()).get(SESSION_COOKIE)?.value)
  redirect(session ? `/profiles/student/${session.userId}` : '/login')
}
