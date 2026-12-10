import Link from 'next/link'
import type { ReactNode } from 'react'

/** Cột phải của màn xác thực: logo (màn nhỏ), tiêu đề, form */
export default function AuthFormFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex justify-center py-8 lg:pt-[9vh] lg:pb-10">
      <div className="w-full max-w-[440px]">
        <Link href="/" className="mb-8 inline-flex lg:hidden" aria-label="UIT Connect - Trang chủ">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="UIT Connect" className="h-9 w-auto dark:hidden" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-white.svg" alt="UIT Connect" className="hidden h-9 w-auto dark:block" />
        </Link>
        <h1 className="mb-5 text-[26px] leading-9">{title}</h1>
        {children}
      </div>
    </div>
  )
}
