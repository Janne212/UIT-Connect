'use client'

import { usePathname } from 'next/navigation'
import Header from '@/components/ui/header/header'
import LinkButton from '@/components/ui/button/link-button'
import AccountMenu from '@/features/auth/components/account-menu'
import { GUEST_NAV, ROLE_NAV, getActiveNavKey } from '@/constants/roles'
import { useSession } from '@/hooks/use-session'

/**
 * Header theo vai trò: khách / sinh viên / doanh nghiệp / giảng viên.
 * Danh sách mục lấy từ src/constants/roles.ts.
 */
export default function SiteHeader() {
  const { session } = useSession()
  const pathname = usePathname()
  const nav = session ? ROLE_NAV[session.role] : GUEST_NAV
  const navItems = nav.map((n) => ({ key: n.key, label: n.label, href: n.href }))

  return (
    <div className="relative z-30">
      <Header
        logoSrc="/logo.svg"
        navItems={navItems}
        activeKey={getActiveNavKey(pathname, nav)}
        drawerLinks={[
          { label: 'Hướng dẫn sinh viên', href: '/guides/student' },
          { label: 'Hướng dẫn doanh nghiệp', href: '/guides/company' },
          { label: 'Chính sách quyền riêng tư', href: '/privacy' },
          { label: 'Điều khoản dịch vụ', href: '/terms' },
        ]}
        rightSlot={
          session ? (
            <AccountMenu session={session} />
          ) : (
            <>
              <LinkButton
                href={`/login${pathname !== '/' ? `?next=${encodeURIComponent(pathname)}` : ''}`}
                variant="outline"
                size="sm"
              >
                Đăng nhập
              </LinkButton>
              <LinkButton href="/register/student" size="sm">
                Đăng ký
              </LinkButton>
            </>
          )
        }
      />
    </div>
  )
}
