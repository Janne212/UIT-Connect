import type { ReactNode } from 'react'
import ThemeToggle from '@/components/shared/theme-toggle/theme-toggle'

/**
 * Layout chung Đăng nhập / Đăng ký / Quên mật khẩu: không có header, footer.
 * Nền trang nằm ở layout gốc (AppFrame); công tắc sáng / tối đặt ở góc phải trên (U-18).
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle />
      </div>
      <main
        id="noi-dung"
        className="mx-auto grid min-h-screen max-w-[1440px] gap-6 p-6 lg:grid-cols-[minmax(0,500px)_1fr] lg:gap-12 lg:pb-0"
      >
        {children}
      </main>
    </>
  )
}
