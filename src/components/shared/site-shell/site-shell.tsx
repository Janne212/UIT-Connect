import type { ReactNode } from 'react'
import SiteFooter from '../site-footer/site-footer'

/**
 * Khung chung của các trang có header + footer (mọi trang trừ Đăng nhập / Đăng ký / Quên mật khẩu).
 * Dùng trong layout.tsx của từng nhóm route.
 * U-09: nền trang (PageBackground) và header nằm ở layout gốc (src/app/layout.tsx, AppFrame) để không bị dựng lại
 * mỗi lần đổi trang; khung này chỉ còn phần nội dung + footer.
 */
export default function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100svh-var(--header-h))] flex-col">
      <main id="noi-dung" className="flex-1 pt-6 pb-20">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}
