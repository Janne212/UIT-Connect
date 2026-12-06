'use client'

import { useState } from 'react'

export interface PartnerLogoItemProps {
  name: string
  since: string
  initials: string
  logoUrl?: string
}

/** Logo doanh nghiệp đối tác trên trang chủ. Không tải được ảnh thì hiện chữ viết tắt. */
export default function PartnerLogoItem({ name, since, initials, logoUrl }: PartnerLogoItemProps) {
  const [broken, setBroken] = useState(!logoUrl)
  return (
    <figure className="flex w-[112px] shrink-0 flex-col items-center text-center">
      <span className="grid size-[76px] place-items-center overflow-hidden rounded-full bg-white shadow-card">
        {broken ? (
          <span className="grid size-[60px] place-items-center rounded-full bg-accent-soft text-small font-bold text-accent-text">
            {initials}
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt={name}
            className="size-[56px] object-contain"
            onError={() => setBroken(true)}
          />
        )}
      </span>
      <figcaption className="mt-2.5">
        <span className="block text-body font-medium text-text">{name}</span>
        <span className="block text-caption text-text-3">Từ năm {since}</span>
      </figcaption>
    </figure>
  )
}
