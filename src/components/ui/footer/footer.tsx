import Link from 'next/link'
import type { ReactNode } from 'react'
import Icon, { type IconName } from '../icon/icon'

export interface FooterLink {
  label: string
  href: string
}

export interface FooterColumn {
  title: string
  links: FooterLink[]
}

export interface FooterContactItem {
  icon: IconName
  text: ReactNode
  href?: string
}

export interface FooterSocial {
  /** Tên icon. U-31: thêm globe (website) */
  name: 'facebook' | 'youtube' | 'linkedin' | 'instagram' | 'globe'
  href: string
  /** Nhãn đọc cho trình đọc màn hình / chú thích khi rê chuột */
  label?: string
}

export interface FooterProps {
  logoSrc?: string
  /** U-18: logo dùng ở giao diện tối */
  logoDarkSrc?: string
  logoAlt?: string
  brandText?: string
  /** Đoạn giới thiệu dưới logo */
  description?: ReactNode
  socials?: FooterSocial[]
  /**
   * Các cột liên kết. Mỗi phần tử là một cột; trong cột có thể xếp chồng nhiều nhóm,
   * ví dụ [[Về chúng tôi], [Truy cập nhanh, Hỗ trợ]] -> 2 cột, cột 2 có 2 nhóm.
   */
  columns?: FooterColumn[][]
  contactTitle?: string
  contacts?: FooterContactItem[]
  copyright?: ReactNode
  className?: string
}

export default function Footer({
  logoSrc,
  logoDarkSrc,
  logoAlt = 'UIT Connect',
  brandText = 'Connect UIT',
  description,
  socials = [],
  columns = [],
  contactTitle = 'Liên hệ',
  contacts = [],
  copyright,
  className = '',
}: FooterProps) {
  return (
    <footer className={`relative isolate ${className}`}>
      {/* Lớp nền mờ 25px như Figma (xanh nhạt trên -> đào dưới) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-b from-[#dce8ff] to-[#ffe9d6] blur-[25px] dark:from-[#0d1530] dark:to-[#1a1428]"
      />

      <div className="page-container flex flex-col gap-8 pt-14 pb-5">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr] lg:gap-12">
          {/* Thương hiệu */}
          <div className="flex flex-col gap-4">
            {logoSrc ? (
              <>
                <img
                  src={logoSrc}
                  alt={logoAlt}
                  className={`h-9 w-auto self-start ${logoDarkSrc ? 'dark:hidden' : ''}`}
                />
                {logoDarkSrc && (
                  <img src={logoDarkSrc} alt={logoAlt} className="hidden h-9 w-auto self-start dark:block" />
                )}
              </>
            ) : (
              <span className="font-heading text-heading font-extrabold tracking-tight text-brand">
                {brandText}
              </span>
            )}
            {description && <p className="max-w-[290px] text-body leading-5 text-ink-2">{description}</p>}
            {socials.length > 0 && (
              <ul className="flex flex-wrap items-center gap-3">
                {socials.map((s) => (
                  <li key={s.name}>
                    <a
                      href={s.href}
                      aria-label={s.label ?? s.name}
                      title={s.label ?? s.name}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex size-9 items-center justify-center rounded-[10px] border-[1.5px] border-ink text-ink transition-colors hover:border-brand hover:bg-white/60 hover:text-brand"
                    >
                      <Icon name={s.name} size={18} />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Các cột liên kết */}
          {columns.map((group, i) => (
            <div key={i} className="flex flex-col gap-6">
              {group.map((col) => (
                <div key={col.title} className="flex flex-col gap-3">
                  <h3 className="font-heading text-subtitle font-bold text-ink">{col.title}</h3>
                  <ul className="flex flex-col gap-2">
                    {col.links.map((l) => (
                      <li key={l.label}>
                        <Link
                          href={l.href}
                          className="text-body leading-5 text-ink-2 transition-colors hover:text-brand"
                        >
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}

          {/* Liên hệ */}
          {contacts.length > 0 && (
            <div className="flex flex-col gap-3">
              <h3 className="font-heading text-subtitle font-bold text-ink">{contactTitle}</h3>
              <ul className="flex flex-col gap-2.5">
                {contacts.map((c, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-body leading-5 text-ink-2">
                    <Icon name={c.icon} size={16} className="mt-0.5 text-brand" />
                    {c.href ? (
                      <a href={c.href} className="transition-colors hover:text-brand">
                        {c.text}
                      </a>
                    ) : (
                      <span>{c.text}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {copyright && (
          <p className="border-t border-line-strong/70 pt-4 text-caption text-ink-2">{copyright}</p>
        )}
      </div>
    </footer>
  )
}
