import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth/session'

/** /guides: doanh nghiệp mở hướng dẫn doanh nghiệp, còn lại hướng dẫn sinh viên (trước luôn mở hướng dẫn sinh viên) */
export default async function GuidesIndex() {
  const session = await getServerSession()
  redirect(session?.role === 'company' ? '/guides/company' : '/guides/student')
}
