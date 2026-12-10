'use client'

import { useEffect, useRef, useState } from 'react'
import { checkImage } from '@/lib/image'

export interface PartnerLogoItemProps {
  name: string
  since: string
  initials: string
  logoUrl?: string
  /** U-26: đang được rê chuột / chọn (khung thông tin đang mở) */
  active?: boolean
}

/** Logo doanh nghiệp đối tác trên trang chủ. Không tải được ảnh thì hiện chữ viết tắt. */
export default function PartnerLogoItem({ name, since, initials, logoUrl, active = false }: PartnerLogoItemProps) {
  const [broken, setBroken] = useState(!logoUrl)
  const ref = useRef<HTMLImageElement>(null)
  // U-39: logo lỗi lúc tải trang (trước khi React gắn onError) vẫn hiện chữ viết tắt, xem checkImage
  useEffect(() => {
    if (ref.current) return checkImage(ref.current, undefined, () => setBroken(true))
  }, [logoUrl])
  return (
    <figure className="flex w-[112px] shrink-0 flex-col items-center text-center">
      <span
        className={`grid size-[76px] place-items-center overflow-hidden rounded-full bg-white shadow-card ring-2 transition-[box-shadow,scale] duration-200 ${
          active ? 'scale-105 shadow-pop ring-brand/50' : 'ring-transparent'
        }`}
      >
        {broken ? (
          <span className="grid size-[60px] place-items-center rounded-full bg-accent-soft text-small font-bold text-accent-text">
            {initials}
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={ref}
            src={logoUrl}
            alt={name}
            className="size-[56px] object-contain"
            onError={() => setBroken(true)}
          />
        )}
      </span>
      <figcaption className="mt-2.5">
        <span className={`block text-body font-medium transition-colors ${active ? 'text-brand' : 'text-text'}`}>
          {name}
        </span>
        {/* U-29: chữ phụ đậm hơn (text-3 → text-2) để đọc được trên nền xanh */}
        <span className="block text-caption text-text-2">Từ năm {since}</span>
      </figcaption>
    </figure>
  )
}
