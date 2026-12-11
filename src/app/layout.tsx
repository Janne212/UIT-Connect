import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import './globals.css'
import Providers from '@/components/shared/providers/providers'
import AppFrame from '@/components/shared/site-shell/app-frame'
import { getServerSession } from '@/lib/auth/session'
import { THEME_INIT_SCRIPT } from '@/lib/theme'
import { SITE } from '@/constants/site'

export const metadata: Metadata = {
  // U-66: tab trình duyệt chỉ hiện tên trang (vd "Thông báo"), không kèm " · UIT Connect"; trang chủ vẫn là "UIT Connect"
  title: { default: SITE.name, template: '%s' },
  description: SITE.description,
  icons: { icon: '/logo-icon.svg' },
}

/** Layout gốc: font, CSS chung, phiên đăng nhập (đọc ở server để header không nhấp nháy) */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession()
  return (
    // data-theme do THEME_INIT_SCRIPT đặt trước khi React gắn vào trang (U-18) nên khác HTML của server: bỏ cảnh báo
    // <body>: tiện ích trình duyệt (đổi con trỏ chuột, dịch trang, chặn quảng cáo…) hay gắn thuộc tính vào body trước
    // khi React gắn vào trang (vd `data-cc-prev-cursor`, `style="cursor: url(…)"`): chỉ bỏ cảnh báo cho thuộc tính của body
    <html lang="vi" suppressHydrationWarning>
      <body suppressHydrationWarning>
        {/* Chạy ngay, trước khi vẽ nội dung: người đã chọn chế độ tối không thấy nền sáng nhấp nháy */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <a
          href="#noi-dung"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:rounded-control focus:bg-white focus:px-4 focus:py-2 focus:shadow-pop"
        >
          Bỏ qua tới nội dung chính
        </a>
        <Providers initialSession={session}>
          <AppFrame>{children}</AppFrame>
        </Providers>
      </body>
    </html>
  )
}
