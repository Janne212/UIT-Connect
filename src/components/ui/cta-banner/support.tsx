import Icon from '../icon/icon'

export interface SupportBannerProps {
  title?: string
  description?: string
  linkLabel?: string
  href?: string
  className?: string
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
    <section
      className={`flex flex-col gap-4 rounded-card bg-brand-soft/70 px-6 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-10 ${className}`}
    >
      <div>
        <h2 className="text-[22px] leading-8">{title}</h2>
        <p className="mt-1 text-body text-text-2">{description}</p>
      </div>
      <a
        href={href}
        className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-control border border-brand bg-white px-4 text-body font-semibold text-brand transition-colors hover:bg-brand-softer sm:self-center"
      >
        {linkLabel}
        <Icon name="arrow-right" size={14} />
      </a>
    </section>
  )
}
