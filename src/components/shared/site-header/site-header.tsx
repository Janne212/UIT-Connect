'use client'

import { usePathname } from 'next/navigation'
import { motion, useMotionTemplate, useScroll, useTransform } from 'framer-motion'
import Header from '@/components/ui/header/header'
import LinkButton from '@/components/ui/button/link-button'
import AccountMenu from '@/features/auth/components/account-menu'
import ThemeToggle from '../theme-toggle/theme-toggle'
import { AUTH_SCREEN_ROUTES, GUEST_NAV, ROLE_NAV, getActiveNavKey } from '@/constants/roles'
import { useSession } from '@/hooks/use-session'

/** Cuộn được bấy nhiêu px thì nền header mờ hẳn */
const FULL_GLASS_AT = 96

/**
 * Header theo vai trò: khách / sinh viên / doanh nghiệp / giảng viên.
 * Danh sách mục lấy từ src/constants/roles.ts.
 *
 * U-09: header nằm ở layout gốc (không bị dựng lại khi đổi trang, nên nền tab trượt được giữa các trang) và dính trên
 * cùng. Ở đầu trang nền trong suốt; cuộn xuống thì nền kính mờ (màu, độ mờ) đậm dần theo vị trí cuộn, cuộn về đầu
 * trang thì trong suốt dần trở lại. Trang Đăng nhập / Đăng ký / Quên mật khẩu / Đặt mật khẩu mới không có header.
 * U-47: bỏ đường viền và bóng ở mép dưới (trước: cuộn xuống thì có lằn ranh rõ giữa header và trang). Thay bằng một dải
 * kính mờ nhạt dần ngay dưới header, nên nội dung cuộn lên mờ dần vào header. Nền kính và dải mờ là hai lớp anh em
 * (không lồng nhau): backdrop-filter lồng trong một phần tử có backdrop-filter khác thì không nhìn thấy trang bên dưới.
 */
export default function SiteHeader() {
  const { session } = useSession()
  const pathname = usePathname()
  const { scrollY } = useScroll()
  const glass = useTransform(scrollY, [0, FULL_GLASS_AT], [0, 1], { clamp: true })
  const bgAlpha = useTransform(glass, [0, 1], [0, 0.74])
  const blur = useTransform(glass, [0, 1], [0, 14])
  const saturate = useTransform(glass, [0, 1], [100, 160])
  const backgroundColor = useMotionTemplate`rgb(var(--header-glass) / ${bgAlpha})`
  const backdropFilter = useMotionTemplate`blur(${blur}px) saturate(${saturate}%)`

  if (AUTH_SCREEN_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/'))) return null

  const nav = session ? ROLE_NAV[session.role] : GUEST_NAV
  const navItems = nav.map((n) => ({ key: n.key, label: n.label, href: n.href }))

  return (
    <div className="sticky top-0 z-30">
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ backgroundColor, backdropFilter, WebkitBackdropFilter: backdropFilter }}
      />
      {/* U-47: dải mờ dần dưới header (cùng màu và độ nhòe với nền kính, nhạt dần về 0 theo mask) */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-full h-6 [mask-image:linear-gradient(to_bottom,#000,transparent)]"
        style={{ backgroundColor, backdropFilter, WebkitBackdropFilter: backdropFilter }}
      />
      <Header
        className="relative"
        logoSrc="/logo.svg"
        logoDarkSrc="/logo-white.svg"
        navItems={navItems}
        activeKey={getActiveNavKey(pathname, nav)}
        drawerLinks={[
          { label: 'Hướng dẫn sinh viên', href: '/guides/student' },
          { label: 'Hướng dẫn doanh nghiệp', href: '/guides/company' },
          { label: 'Chính sách quyền riêng tư', href: '/privacy' },
          { label: 'Điều khoản dịch vụ', href: '/terms' },
        ]}
        drawerFooter={
          <div className="flex items-center justify-between gap-3 text-body font-semibold text-text">
            Giao diện sáng / tối
            <ThemeToggle />
          </div>
        }
        rightSlot={
          session ? (
            <>
              <ThemeToggle />
              <AccountMenu session={session} />
            </>
          ) : (
            <>
              <ThemeToggle className="max-[420px]:hidden" />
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
