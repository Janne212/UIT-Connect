'use client'

import { useState } from 'react'
import PartnerLogoItem from '@/components/ui/partner-logo-item/partner-logo-item'
import { PARTNERS } from '@/constants/home'

const PER_PAGE = 8

/** Dải logo doanh nghiệp đối tác + chấm chuyển trang */
export default function PartnerStrip() {
  const pages = Math.max(1, Math.ceil(PARTNERS.length / PER_PAGE))
  const [page, setPage] = useState(0)
  return (
    <div>
      <div className="flex gap-6 overflow-x-auto pb-2 lg:justify-between">
        {PARTNERS.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE).map((p) => (
          <PartnerLogoItem key={p.name} {...p} />
        ))}
      </div>
      <div className="mt-6 flex justify-center gap-1.5" role="tablist" aria-label="Trang đối tác">
        {Array.from({ length: Math.max(pages, 3) }, (_, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === page}
            aria-label={`Trang ${i + 1}`}
            disabled={i >= pages}
            onClick={() => setPage(i)}
            className={`h-1.5 rounded-pill transition-all ${i === page ? 'w-5 bg-brand' : 'w-1.5 bg-brand-soft'}`}
          />
        ))}
      </div>
    </div>
  )
}
