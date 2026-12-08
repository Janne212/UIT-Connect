import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth/session'

/** /profiles/student = hồ sơ của chính sinh viên đang đăng nhập (proxy.ts đã chặn vai trò khác) */
export default async function MyStudentProfile() {
  const session = await getServerSession()
  redirect(session ? `/profiles/student/${session.userId}` : '/login')
}
