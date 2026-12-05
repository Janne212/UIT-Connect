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

/** Panel màu bên trái màn Đăng nhập / Đăng ký / Quên mật khẩu (Figma: aside · UC) */
export default function AuthPromoPanel({
  title,
  description,
  bullets,
  steps,
  note = 'Tài khoản giảng viên và quản trị viên do nhà trường cấp, không đăng ký tại đây.',
}: AuthPromoPanelProps) {
  return (
    <aside className="bg-auth-panel relative hidden min-h-[calc(100vh-48px)] flex-col overflow-hidden rounded-[20px] border border-brand/40 p-10 shadow-pop lg:flex">
      <Link href="/" aria-label="UIT Connect - Trang chủ" className="self-start">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="UIT Connect" className="h-9 w-auto" />
      </Link>
      <div className="my-auto max-w-[480px] py-10">
        <h1 className="text-[34px] leading-[44px]">{title}</h1>
        {description && <p className="mt-5 text-subtitle leading-7 font-normal text-ink-2">{description}</p>}
        {bullets && (
          <ul className="mt-8 flex flex-col gap-5">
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
          <ol className="mt-8 flex flex-col gap-5">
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
        <div>
          <p className="text-micro font-bold tracking-wider text-[#2aa7d6] uppercase">Lưu ý</p>
          <p className="mt-2 text-caption text-ink-2">{note}</p>
        </div>
      )}
    </aside>
  )
}
