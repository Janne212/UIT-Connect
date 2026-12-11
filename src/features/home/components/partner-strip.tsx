'use client'

import { useRef, useState, type CSSProperties } from 'react'
import Icon from '@/components/ui/icon/icon'
import PartnerLogoItem from '@/components/ui/partner-logo-item/partner-logo-item'
import type { PartnerLogoItemProps } from '@/components/ui/partner-logo-item/partner-logo-item'
import { defaultBanner } from '@/lib/default-images'
import { usePresence } from '@/hooks/use-presence'

export interface PartnerInfo extends PartnerLogoItemProps {
  /** Lĩnh vực hợp tác chính (chọn ảnh minh họa) */
  field: string
  connections: number
  completed: number
  /** Thành tựu tiêu biểu với UIT */
  highlight: string
}

/**
 * U-89: dải logo chạy với tốc độ cố định (px / giây), không phụ thuộc số doanh nghiệp. Trước: một vòng luôn 32 giây nên
 * càng nhiều doanh nghiệp chạy càng nhanh (24 doanh nghiệp của bộ dữ liệu large: khoảng 108 px / giây).
 */
const PARTNER_SPEED = 40
/** Bề rộng một ô logo trong dải chạy: logo 112 px (partner-logo-item.tsx) + khoảng cách pr-8 (32 px) */
const PARTNER_ITEM_W = 144

/** U-41: từ số doanh nghiệp này dải logo mới tự chạy; ít hơn thì logo đứng yên, căn giữa (dải chạy cần đủ logo lấp khung) */
export const PARTNER_SCROLL_MIN = 6

const CARD_W = 400
/** Khoảng cách từ mép nút logo tới khung */
const GAP = 10
/** Tâm vòng logo tính từ mép trên nút (vòng 76 px ở partner-logo-item.tsx) */
const LOGO_CENTER = 38
/** Dải rộng từ mức này thì khung nằm ngang cạnh logo; hẹp hơn (điện thoại, máy tính bảng) thì thả xuống dưới logo */
const SIDE_MIN_WIDTH = 940

type Placement = 'left' | 'right' | 'below'

interface OpenState {
  index: number
  place: Placement
  left: number
  top: number
  width: number
  /** Vị trí mũi nhọn chỉ vào logo (tọa độ trong dải) */
  arrowX: number
  arrowY: number
}

/** Mũi nhọn: hình vuông xoay 45°, chỉ hiện hai cạnh quay ra ngoài khung */
const ARROW_BORDER: Record<Placement, string> = {
  below: 'border-t border-l',
  right: 'border-b border-l',
  left: 'border-t border-r',
}

/**
 * Dải logo doanh nghiệp đối tác tự chạy liên tục (dừng khi rê chuột).
 * Danh sách được nhân đôi để chạy vòng không bị đứt.
 * U-26: rê chuột / Tab tới một logo thì dải dừng hẳn và hiện khung thông tin của doanh nghiệp đó (ảnh minh họa, số
 * kết nối, số dự án hoàn thành, thành tựu tiêu biểu). Khung vẽ ngoài vùng cắt của dải nên không bị che; rê chuột từ
 * logo sang khung thì khung vẫn mở. Rời khỏi dải và khung thì dải chạy tiếp.
 * U-32: khung nằm ngang cạnh logo thay vì thả xuống: logo đang ở nửa trái của dải thì khung hiện bên phải, ở nửa phải
 * thì hiện bên trái; khung dàn ngang (ảnh ở đầu xa logo), thấp gần bằng dải logo nên không che tiêu đề phía trên.
 * Dải hẹp vẫn thả xuống.
 * U-41: dưới PARTNER_SCROLL_MIN doanh nghiệp thì không chạy, không nhân đôi: logo đứng yên, căn giữa, khung thông tin
 * vẫn hiện khi rê chuột / Tab tới.
 */
export default function PartnerStrip({ partners }: { partners: PartnerInfo[] }) {
  const scrolling = partners.length >= PARTNER_SCROLL_MIN
  const wrap = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<OpenState | null>(null)

  const show = (i: number, el: HTMLElement) => {
    const box = wrap.current?.getBoundingClientRect()
    if (!box) return
    const r = el.getBoundingClientRect()
    const center = r.left + r.width / 2 - box.left
    const width = Math.min(CARD_W, box.width)
    const index = i % partners.length
    if (box.width >= SIDE_MIN_WIDTH) {
      const place: Placement = center < box.width / 2 ? 'right' : 'left'
      const left = place === 'right' ? r.right - box.left + GAP : r.left - box.left - width - GAP
      setOpen({
        index,
        place,
        left,
        // giữa khung ngang giữa nút logo; mũi nhọn ngang tâm vòng logo
        top: r.top - box.top + r.height / 2,
        width,
        arrowX: place === 'right' ? left : left + width,
        arrowY: r.top - box.top + LOGO_CENTER,
      })
      return
    }
    const left = Math.min(Math.max(center - width / 2, 0), box.width - width)
    const top = r.bottom - box.top + 6
    setOpen({ index, place: 'below', left, top, width, arrowX: center, arrowY: top })
  }

  // U-35: đóng thì khung mờ đi tại chỗ (giữ vị trí, nội dung cũ); rê từ logo này sang logo khác thì khung trượt êm
  // sang vị trí mới thay vì nhảy
  const presence = usePresence(!!open, 160)
  const last = useRef<OpenState | null>(null)
  if (open) last.current = open
  const view = open ?? last.current
  const p = view ? partners[view.index] : null

  return (
    <div ref={wrap} className="relative" onMouseLeave={() => setOpen(null)}>
      <div
        className={
          scrolling
            ? 'group relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]'
            : 'relative'
        }
        aria-label="Doanh nghiệp đối tác"
      >
        <div
          className={
            scrolling
              ? `flex w-max animate-[marquee_var(--marquee-duration)_linear_infinite] py-2 group-hover:[animation-play-state:paused] motion-reduce:animate-none ${
                  open ? '[animation-play-state:paused]' : ''
                }`
              : 'flex flex-wrap justify-center gap-y-4 py-2'
          }
          style={
            scrolling
              ? ({
                  '--marquee-duration': `${(partners.length * PARTNER_ITEM_W) / PARTNER_SPEED}s`,
                } as CSSProperties)
              : undefined
          }
        >
          {(scrolling ? [...partners, ...partners] : partners).map((item, i) => {
            const copy = i >= partners.length
            const active = open?.index === i % partners.length
            return (
              <div key={i} className={scrolling ? 'pr-8' : 'px-4'} aria-hidden={copy || undefined}>
                <button
                  type="button"
                  tabIndex={copy ? -1 : 0}
                  onMouseEnter={(e) => show(i, e.currentTarget)}
                  onFocus={(e) => show(i, e.currentTarget)}
                  onBlur={() => setOpen(null)}
                  onClick={(e) => show(i, e.currentTarget)}
                  aria-describedby={active && !copy ? 'partner-info' : undefined}
                  aria-label={`${item.name}, đối tác từ năm ${item.since}`}
                  className="cursor-default rounded-card focus-visible:outline-offset-4"
                >
                  <PartnerLogoItem {...item} active={active} />
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {presence.mounted && view && p && (
        <>
          <div
            id="partner-info"
            role="tooltip"
            className={`absolute z-30 transition-[left,top] duration-300 ease-smooth ${view.place === 'below' ? '' : '-translate-y-1/2'} ${
              presence.closing ? 'pointer-events-none' : ''
            }`}
            style={{ left: view.left, top: view.top, width: view.width }}
          >
            <div
              className={`flex overflow-hidden rounded-card border border-line bg-white shadow-pop ${
                presence.closing ? 'animate-pop-out' : 'animate-pop-in'
              } ${view.place === 'right' ? 'flex-row-reverse' : ''}`}
            >
              <div className="relative w-[88px] shrink-0 sm:w-[104px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={defaultBanner(p.field)} alt="" className="absolute inset-0 h-full w-full object-cover" />
              </div>
              <div className="min-w-0 flex-1 px-4 py-3.5">
                <p className="text-micro font-bold tracking-[0.4px] text-brand uppercase">
                  {p.field} · từ năm {p.since}
                </p>
                <p className="mt-1 font-heading text-subtitle font-bold text-ink">{p.name}</p>
                <dl className="mt-2.5 flex flex-wrap gap-2">
                  <div className="flex items-baseline gap-1 rounded-control bg-brand-softer px-2.5 py-1">
                    <dt className="text-caption text-text-2">lượt kết nối</dt>
                    <dd className="order-first font-heading text-body font-bold text-brand">{p.connections}</dd>
                  </div>
                  <div className="flex items-baseline gap-1 rounded-control bg-success-soft px-2.5 py-1">
                    <dt className="text-caption text-text-2">dự án hoàn thành</dt>
                    <dd className="order-first font-heading text-body font-bold text-success">{p.completed}</dd>
                  </div>
                </dl>
                <p className="mt-2.5 flex gap-2 text-caption text-text-strong">
                  <Icon name="award" size={14} className="mt-0.5 shrink-0 text-accent" />
                  {p.highlight}
                </p>
              </div>
            </div>
          </div>
          {/* mũi nhọn chỉ vào logo, vẽ đè lên viền khung */}
          <span
            aria-hidden
            className={`pointer-events-none absolute z-[31] size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 border-line bg-white transition-[left,top] duration-300 ease-smooth ${
              presence.closing ? 'animate-pop-out' : 'animate-pop-in'
            } ${ARROW_BORDER[view.place]}`}
            style={{ left: view.arrowX, top: view.arrowY }}
          />
        </>
      )}
    </div>
  )
}
