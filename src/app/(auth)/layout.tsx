import type { ReactNode } from 'react'
import PageBackground from '@/components/ui/page-background/page-background'

/** Layout chung Đăng nhập / Đăng ký / Quên mật khẩu: không có header, footer */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <PageBackground className="min-h-screen">
      <main
        id="noi-dung"
        className="mx-auto grid min-h-screen max-w-[1440px] gap-6 p-6 lg:grid-cols-[minmax(0,500px)_1fr] lg:gap-12 lg:pb-0"
      >
        {children}
      </main>
    </PageBackground>
  )
}
