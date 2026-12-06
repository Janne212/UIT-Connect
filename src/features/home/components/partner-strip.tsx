'use client'

import PartnerLogoItem from '@/components/ui/partner-logo-item/partner-logo-item'
import type { PartnerLogoItemProps } from '@/components/ui/partner-logo-item/partner-logo-item'

/**
 * Dải logo doanh nghiệp đối tác tự chạy liên tục (dừng khi rê chuột).
 * Danh sách được nhân đôi để chạy vòng không bị đứt.
 */
export default function PartnerStrip({ partners }: { partners: PartnerLogoItemProps[] }) {
  return (
    <div
      className="group relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]"
      aria-label="Doanh nghiệp đối tác"
    >
      <div className="flex w-max animate-[marquee_32s_linear_infinite] py-2 group-hover:[animation-play-state:paused] motion-reduce:animate-none">
        {[...partners, ...partners].map((p, i) => (
          <div key={i} className="pr-8" aria-hidden={i >= partners.length || undefined}>
            <PartnerLogoItem {...p} />
          </div>
        ))}
      </div>
    </div>
  )
}
