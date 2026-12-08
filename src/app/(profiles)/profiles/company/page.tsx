import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth/session'

/** /profiles/company = hồ sơ của chính doanh nghiệp đang đăng nhập */
export default async function MyCompanyProfile() {
  const session = await getServerSession()
  redirect(session ? `/profiles/company/${session.userId}` : '/login')
}
