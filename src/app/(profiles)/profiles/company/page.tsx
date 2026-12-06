import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { decodeSession, SESSION_COOKIE } from '@/lib/session'

/** /profiles/company = hồ sơ của chính doanh nghiệp đang đăng nhập */
export default async function MyCompanyProfile() {
  const session = decodeSession((await cookies()).get(SESSION_COOKIE)?.value)
  redirect(session ? `/profiles/company/${session.userId}` : '/login')
}
