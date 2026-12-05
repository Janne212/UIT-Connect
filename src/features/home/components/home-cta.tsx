'use client'

import LinkButton from '@/components/ui/button/link-button'
import { useSession } from '@/hooks/use-session'
import { ROLE_HOME } from '@/constants/roles'

/** Nút ở hero và khối "Sẵn sàng bắt đầu?" - đổi theo trạng thái đăng nhập */
export function HeroActions() {
  const { session } = useSession()
  return (
    <div className="mt-8 flex flex-wrap gap-3">
      <LinkButton href={session ? ROLE_HOME[session.role] : '/register/student'} variant="accent" size="sm">
        {session ? 'Vào trang làm việc' : 'Tham gia ngay'}
      </LinkButton>
      <LinkButton href="#cach-hoat-dong" variant="outline" size="sm">
        Tìm hiểu thêm
      </LinkButton>
    </div>
  )
}

export function JoinBanner() {
  const { session } = useSession()
  if (session) return null
  return (
    <section className="flex flex-col gap-5 rounded-card border border-line bg-brand-softer px-8 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-12">
      <div>
        <h2 className="text-section">Sẵn sàng bắt đầu?</h2>
        <p className="mt-1 text-body text-text-2">
          Tạo tài khoản sinh viên hoặc doanh nghiệp chỉ trong vài phút.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <LinkButton href="/register/company" variant="outline" size="sm">
          Tôi là doanh nghiệp
        </LinkButton>
        <LinkButton href="/register/student" size="sm">
          Tôi là sinh viên
        </LinkButton>
      </div>
    </section>
  )
}
