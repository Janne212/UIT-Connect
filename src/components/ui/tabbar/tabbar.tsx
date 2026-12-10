'use client'

import Link from 'next/link'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

export interface TabItem {
  key: string
  label: ReactNode
  /** Có href thì tab là liên kết (dùng cho thanh điều hướng header) */
  href?: string
  disabled?: boolean
}

export type TabBarVariant = 'pill' | 'underline'

export interface TabBarProps {
  items: TabItem[]
  /** key của tab đang chọn */
  activeKey: string
  onChange?: (key: string) => void
  /** pill: viên thuốc trên nền trắng (header) | underline: gạch chân (tab trong trang hồ sơ) */
  variant?: TabBarVariant
  /** Nhãn đọc cho cả thanh tab */
  ariaLabel?: string
  /**
   * U-77 (underline): thanh tab cao bằng khung chứa (vd thanh trên cùng của khung hồ sơ), chữ căn giữa theo chiều dọc,
   * gạch chân nằm sát mép dưới khung (trước: chữ đệm trên 4 px / dưới 10 px nên lệch xuống dưới)
   */
  stretch?: boolean
  className?: string
}

/**
 * Thanh tab.
 * U-08: nền của tab (pill) / gạch chân (underline) là MỘT phần tử dùng chung nên trượt liên tục từ tab cũ sang tab mới
 * thay vì tắt ở tab cũ rồi bật ở tab mới. Với pill, nền đi theo tab đang rê chuột / focus bàn phím và trượt về tab đang
 * chọn khi rời chuột. Chữ của mọi tab chiếm sẵn chỗ của chữ đậm nên đổi tab không làm xê dịch.
 * U-60: trước dùng layoutId của Framer Motion, đo vị trí theo cả trang: header dính trên đầu nên khi chuyển trang (trang
 * cuộn về đầu, chiều cao trang đổi) Framer tưởng tab đã dời chỗ và cho nền "bay" từ chỗ cũ tới, giật giật. Nay đo vị trí
 * tab trong chính thanh tab (offsetLeft / offsetWidth, không phụ thuộc cuộn trang) và trượt bằng transition CSS; lần
 * đặt đầu tiên (mới gắn vào trang) không có hiệu ứng.
 */
export default function TabBar({
  items,
  activeKey,
  onChange,
  variant = 'pill',
  ariaLabel,
  stretch = false,
  className = '',
}: TabBarProps) {
  const [hovered, setHovered] = useState<string | null>(null)
  const isPill = variant === 'pill'
  const hasLinks = items.some((i) => i.href)
  // Tab đang có nền: pill theo chuột (nếu có), không thì theo tab đang chọn
  // U-77: gạch chân cũng đi theo tab đang rê chuột (trước chỉ viên thuốc)
  const highlighted = hovered && items.some((i) => i.key === hovered) ? hovered : activeKey

  const barRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef(new Map<string, HTMLElement>())
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  // false cho tới khi nền đã đứng đúng chỗ lần đầu: tránh nền trượt từ góc trái vào lúc mới tải trang
  const [placed, setPlaced] = useState(false)

  useLayoutEffect(() => {
    const measure = () => {
      const el = tabRefs.current.get(highlighted)
      setBox((prev) => {
        if (!el) return null
        const next = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }
        return prev && prev.x === next.x && prev.y === next.y && prev.w === next.w && prev.h === next.h
          ? prev
          : next
      })
    }
    measure()
    // đổi cỡ chữ / font tải xong / đổi độ rộng cửa sổ: đo lại
    const ro = new ResizeObserver(measure)
    if (barRef.current) ro.observe(barRef.current)
    tabRefs.current.forEach((el) => ro.observe(el))
    return () => ro.disconnect()
  }, [highlighted, items])

  useEffect(() => {
    if (!box || placed) return
    const id = requestAnimationFrame(() => setPlaced(true))
    return () => cancelAnimationFrame(id)
  }, [box, placed])

  const setTabRef = (key: string) => (el: HTMLElement | null) => {
    if (el) tabRefs.current.set(key, el)
    else tabRefs.current.delete(key)
  }

  const itemClass = (active: boolean, lit: boolean, disabled?: boolean) =>
    [
      'relative inline-flex items-center justify-center whitespace-nowrap outline-offset-2 transition-colors duration-200',
      isPill
        ? 'text-body rounded-pill px-5 py-2.5'
        : stretch
          ? 'text-body min-h-12 border-b-2 border-transparent px-0.5'
          : 'text-body border-b-2 border-transparent px-0.5 pt-1 pb-2.5',
      active || lit ? 'text-brand' : 'text-text-strong hover:text-brand',
      disabled ? 'pointer-events-none opacity-50' : 'cursor-pointer',
    ].join(' ')

  const containerClass = isPill
    ? 'relative inline-flex items-center gap-2 rounded-pill bg-white p-1'
    : stretch
      ? 'relative flex items-stretch gap-4 sm:gap-7'
      : 'relative flex items-center gap-4 border-b border-line sm:gap-7'

  const litActive = highlighted === activeKey
  const indicator = box && (
    <span
      aria-hidden
      className={`pointer-events-none absolute top-0 left-0 ${
        // U-73: nền đi theo chuột chậm lại cho êm (300 -> 500 ms). U-77: gạch chân 500 ms như viên thuốc
        placed
          ? 'transition-[transform,width,height,background-color,box-shadow,opacity] duration-500 ease-smooth motion-reduce:transition-none'
          : ''
      } ${
        isPill
          ? `rounded-pill ${
              litActive
                ? 'bg-brand-soft shadow-[0_0_5px_rgba(29,78,216,0.15)]'
                : 'bg-brand-soft/60 shadow-[0_0_4px_rgba(29,78,216,0.08)]'
            }`
          : `rounded-full bg-brand ${litActive ? '' : 'opacity-50'}`
      }`}
      style={
        isPill
          ? { width: box.w, height: box.h, transform: `translate(${box.x}px, ${box.y}px)` }
          : { width: box.w, height: 2, transform: `translate(${box.x}px, ${box.y + box.h - 2}px)` }
      }
    />
  )

  const body = (item: TabItem, active: boolean) => (
    // Chữ đậm vô hình giữ chỗ: chữ thường / chữ đậm cùng một độ rộng -> tab không đổi kích thước
    <span className="relative z-[1] grid">
      <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">
        {item.label}
      </span>
      <span className={`col-start-1 row-start-1 text-center ${active ? 'font-semibold' : 'font-medium'}`}>
        {item.label}
      </span>
    </span>
  )

  const hoverProps = (key: string, disabled?: boolean) =>
    !disabled
      ? {
          onMouseEnter: () => setHovered(key),
          onFocus: () => setHovered(key),
          onBlur: () => setHovered(null),
        }
      : {}

  return (
    <div
      className={`${containerClass} ${className}`}
      role={hasLinks ? undefined : 'tablist'}
      aria-label={ariaLabel}
      ref={barRef}
      onMouseLeave={() => setHovered(null)}
    >
      {indicator}
      {items.map((item) => {
        const active = item.key === activeKey
        const lit = item.key === highlighted
        if (item.href) {
          return (
            <Link
              key={item.key}
              ref={setTabRef(item.key)}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              onClick={() => onChange?.(item.key)}
              className={itemClass(active, lit, item.disabled)}
              {...hoverProps(item.key, item.disabled)}
            >
              {body(item, active)}
            </Link>
          )
        }
        return (
          <button
            key={item.key}
            ref={setTabRef(item.key)}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange?.(item.key)}
            className={itemClass(active, lit, item.disabled)}
            {...hoverProps(item.key, item.disabled)}
          >
            {body(item, active)}
          </button>
        )
      })}
    </div>
  )
}
