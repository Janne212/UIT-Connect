import type { ReactNode } from 'react'
import PageBackground from '@/components/ui/page-background/page-background'
import SiteFooter from '../site-footer/site-footer'
import SiteHeader from '../site-header/site-header'

/**
 * Khung chung của các trang có header + footer (mọi trang trừ Đăng nhập / Đăng ký / Quên mật khẩu).
 * Dùng trong layout.tsx của từng nhóm route.
 */
export default function SiteShell({ children }: { children: ReactNode }) {
  return (
    <PageBackground className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="noi-dung" className="flex-1 pt-6 pb-20">
        {children}
      </main>
      <SiteFooter />
    </PageBackground>
  )
}
