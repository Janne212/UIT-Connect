import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import './globals.css'
import Providers from '@/components/shared/providers/providers'
import { decodeSession, SESSION_COOKIE } from '@/lib/session'
import { SITE } from '@/constants/site'

export const metadata: Metadata = {
  title: { default: SITE.name, template: `%s · ${SITE.name}` },
  description: SITE.description,
  icons: { icon: '/logo-icon.svg' },
}

/** Layout gốc: font, CSS chung, phiên đăng nhập (đọc từ cookie để header không nhấp nháy) */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const session = decodeSession((await cookies()).get(SESSION_COOKIE)?.value)
  return (
    <html lang="vi">
      <body>
        <a
          href="#noi-dung"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:rounded-control focus:bg-white focus:px-4 focus:py-2 focus:shadow-pop"
        >
          Bỏ qua tới nội dung chính
        </a>
        <Providers initialSession={session}>{children}</Providers>
      </body>
    </html>
  )
}
