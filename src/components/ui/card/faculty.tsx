'use client'

import { useEffect, useRef, useState } from 'react'
import Icon from '../icon/icon'
import { checkImage } from '@/lib/image'

export interface FacultyCardProps {
  code: string
  name: string
  description: string
  /** U-41: số sản phẩm đã duyệt; 0 = "Chưa có sản phẩm"; null = không hiện (nền tảng vừa lập) */
  productCount: number | null
  /** U-28: logo của khoa (public/images/faculties) */
  logo: string
  /** U-28: website chính thức của khoa (mở ở tab mới) */
  website: string
  /** Logo màu trắng: đặt trên nền xanh đậm thay vì nền trắng */
  darkLogo?: boolean
}

/**
 * Thẻ "Năng lực theo từng khoa" ở trang chủ.
 * U-28: thay chữ viết tắt bằng logo khoa; cả thẻ là link tới website khoa. Rê chuột: logo phóng nhẹ, có vệt sáng quét
 * qua và dòng địa chỉ website đổi màu. Ô logo luôn nền trắng (logo khoa thiết kế cho nền sáng), cả ở chế độ tối.
 */
export default function FacultyCard({
  code,
  name,
  description,
  productCount,
  logo,
  website,
  darkLogo = false,
}: FacultyCardProps) {
  // U-39: logo không tải được (mạng yếu) thì hiện mã khoa thay cho biểu tượng ảnh vỡ
  const [broken, setBroken] = useState(false)
  const ref = useRef<HTMLImageElement>(null)
  // logo lỗi ngay lúc tải trang (trước khi React gắn onError) thì onError không chạy: xem checkImage
  useEffect(() => {
    if (ref.current) return checkImage(ref.current, undefined, () => setBroken(true))
  }, [logo])
  const host = website.replace(/^https?:\/\//, '').replace(/\/$/, '')
  return (
    <a
      href={website}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Khoa ${name}: mở website ${host} ở tab mới`}
      className="group card-hover flex h-full flex-col overflow-hidden rounded-card border border-line bg-white shadow-card"
    >
      <span
        className={`relative grid h-[96px] place-items-center overflow-hidden border-b border-line px-6 ${
          darkLogo ? 'bg-gradient-to-br from-[#0b2a6f] to-[#1d4ed8]' : 'bg-[#ffffff]'
        }`}
      >
        {broken ? (
          // ô logo luôn nền trắng (U-28) nên chữ dùng màu cố định, không đổi theo chế độ tối
          <span
            role="img"
            aria-label={`Logo Khoa ${name}`}
            className={`font-heading text-[26px] font-extrabold tracking-tight ${darkLogo ? 'text-on-brand' : 'text-[#1d4ed8]'}`}
          >
            {code}
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={ref}
            src={logo}
            alt={`Logo Khoa ${name}`}
            loading="lazy"
            onError={() => setBroken(true)}
            className="max-h-[60px] max-w-full object-contain transition-transform duration-500 ease-out group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        )}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/4 -skew-x-12 bg-gradient-to-r from-transparent via-white/80 to-transparent opacity-0 group-hover:animate-logo-shine motion-reduce:hidden"
        />
      </span>
      <span className="flex flex-1 flex-col p-5">
        <h3 className="text-subtitle">{name}</h3>
        <span className="mt-1 flex-1 text-body text-text-2">{description}</span>
        <span className="mt-4 flex items-center justify-between gap-2">
          {productCount !== null &&
            (productCount > 0 ? (
              <span className="text-caption font-bold text-brand uppercase">{productCount} sản phẩm</span>
            ) : (
              <span className="text-caption font-semibold text-text-3">Chưa có sản phẩm</span>
            ))}
          <span className="ml-auto inline-flex min-w-0 items-center gap-1 text-caption font-semibold text-text-3 transition-colors group-hover:text-brand">
            <span className="truncate">{host}</span>
            <Icon name="external-link" size={12} className="shrink-0" />
          </span>
        </span>
      </span>
    </a>
  )
}
