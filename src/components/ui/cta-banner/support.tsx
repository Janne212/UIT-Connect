import Icon from '../icon/icon'

export interface SupportBannerProps {
  title?: string
  description?: string
  linkLabel?: string
  href?: string
  className?: string
}

/**
 * U-29: khối kêu gọi (hỗ trợ / đăng ký) nền xanh đậm chữ trắng cho nổi trên nền trang xanh nhạt.
 * Nút luôn nền trắng chữ xanh vì khối luôn nền xanh đậm (cả chế độ tối). Dùng chung với JoinBanner (home-cta.tsx).
 */
export const BANNER_CLASS =
  'relative isolate flex flex-col gap-4 overflow-hidden rounded-card bg-gradient-to-br from-brand via-[#2563eb] to-[#0ea5e9] px-6 py-7 shadow-[0_18px_40px_-18px_rgb(29_78_216/0.6)] sm:flex-row sm:items-center sm:justify-between sm:px-10 dark:from-[#1e3a8a] dark:via-[#1d4ed8] dark:to-[#0369a1]'

export const BANNER_LINK_CLASS =
  'inline-flex h-10 shrink-0 items-center gap-2 rounded-control bg-[#ffffff] px-4 text-body font-semibold text-[#1d4ed8] shadow-[0_6px_16px_-8px_rgb(15_23_42/0.5)] transition-[background-color,translate] hover:-translate-y-0.5 hover:bg-[#eaf1ff]'

/** Vòng tròn trang trí mờ ở góc khối */
export function BannerDecor() {
  return (
    <>
      <span aria-hidden className="absolute -top-20 -right-10 -z-10 size-56 rounded-full border-[32px] border-on-brand/10" />
      <span aria-hidden className="absolute -bottom-16 left-1/3 -z-10 size-40 rounded-full bg-on-brand/10" />
    </>
  )
}

/** Banner "Bạn vẫn cần hỗ trợ?" cuối trang Hướng dẫn */
export default function SupportBanner({
  title = 'Bạn vẫn cần hỗ trợ?',
  description = 'Gửi câu hỏi đến đội ngũ UIT Connect qua connect@uit.edu.vn',
  linkLabel = 'Liên hệ hỗ trợ',
  href = 'mailto:connect@uit.edu.vn',
  className = '',
}: SupportBannerProps) {
  return (
    <section className={`${BANNER_CLASS} ${className}`}>
      <BannerDecor />
      <div>
        <h2 className="text-[22px] leading-8 text-on-brand">{title}</h2>
        <p className="mt-1 text-body text-on-brand/85">{description}</p>
      </div>
      <a href={href} className={`${BANNER_LINK_CLASS} self-start sm:self-center`}>
        {linkLabel}
        <Icon name="arrow-right" size={14} />
      </a>
    </section>
  )
}
