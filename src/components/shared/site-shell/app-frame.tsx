import type { ReactNode } from 'react'
import PageBackground from '@/components/ui/page-background/page-background'
import SiteHeader from '../site-header/site-header'
import BackToTop from '../back-to-top/back-to-top'
import NavigationProgress from '../navigation-progress/navigation-progress'
import PageTransition from '../page-transition/page-transition'

/**
 * Khung ngoài cùng của mọi trang (đặt ở src/app/layout.tsx): nền trang + header dính trên cùng.
 * Ở layout gốc nên không bị dựng lại khi chuyển trang: nền không vẽ lại, nền tab của header trượt liền mạch (U-08, U-09).
 * Header tự ẩn ở các trang Đăng nhập / Đăng ký / Quên mật khẩu.
 * U-35: thanh tiến trình khi chuyển trang; nội dung trang hiện dần khi đổi trang (header, nền đứng yên).
 */
export default function AppFrame({ children }: { children: ReactNode }) {
  return (
    <PageBackground className="min-h-screen">
      <NavigationProgress />
      <SiteHeader />
      <PageTransition>{children}</PageTransition>
      {/* U-24: nút lên đầu trang ở góc dưới phải, mọi trang */}
      <BackToTop />
    </PageBackground>
  )
}
