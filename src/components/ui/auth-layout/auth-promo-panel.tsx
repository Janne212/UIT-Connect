import Link from 'next/link'
import type { ReactNode } from 'react'
import Icon from '../icon/icon'

export interface AuthPromoPanelProps {
  title: ReactNode
  description?: ReactNode
  /** Danh sách có dấu tick (màn đăng ký) */
  bullets?: string[]
  /** Danh sách bước đánh số (màn quên mật khẩu) */
  steps?: string[]
  note?: ReactNode
}

/**
 * Panel màu bên trái màn Đăng nhập / Đăng ký / Quên mật khẩu (Figma: aside · UC).
 * Máy tính: đứng yên khi cuộn, cao từ mép trên tới hết màn hình (chỉ bo 2 góc trên),
 * nội dung chính nằm giữa khung; chỉ cột form bên phải cuộn khi form dài.
 */
export default function AuthPromoPanel({
  title,
  description,
  bullets,
  steps,
  note = 'Tài khoản giảng viên và quản trị viên do nhà trường cấp, không đăng ký tại đây.',
}: AuthPromoPanelProps) {
  return (
    <aside className="bg-auth-panel sticky top-6 hidden self-start h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-t-[20px] border border-b-0 border-brand/40 px-10 pt-8 pb-7 shadow-pop lg:flex">
      <Link href="/" aria-label="UIT Connect - Trang chủ" className="self-start">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="UIT Connect" className="h-9 w-auto dark:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-white.svg" alt="UIT Connect" className="hidden h-9 w-auto dark:block" />
      </Link>
      <div className="my-auto max-w-[440px] py-6">
        {/* h2: tiêu đề chính (h1) của trang là tên form ("Đăng nhập", "Đăng ký tài khoản") */}
        <h2 className="text-[30px] leading-[40px]">{title}</h2>
        {description && <p className="mt-4 text-subtitle leading-6 font-normal text-ink-2">{description}</p>}
        {bullets && (
          <ul className="mt-6 flex flex-col gap-4">
            {bullets.map((b) => (
              <li key={b} className="flex gap-3 text-body leading-6 text-ink-2">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-white/60 text-brand">
                  <Icon name="check" size={14} strokeWidth={2.5} />
                </span>
                {b}
              </li>
            ))}
          </ul>
        )}
        {steps && (
          <ol className="mt-6 flex flex-col gap-4">
            {steps.map((s, i) => (
              <li key={s} className="flex gap-3 text-body leading-6 text-ink-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/70 text-body font-semibold text-brand">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
        )}
      </div>
      {note && (
        <div className="shrink-0">
          <p className="text-micro font-bold tracking-wider text-[#2aa7d6] uppercase">Lưu ý</p>
          <p className="mt-2 text-caption text-ink-2">{note}</p>
        </div>
      )}
    </aside>
  )
}
