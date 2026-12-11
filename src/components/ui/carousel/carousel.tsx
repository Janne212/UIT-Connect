'use client'

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Icon from '../icon/icon'
import { useDragScroll } from '@/hooks/use-drag'

export interface CarouselProps {
  /** Tiêu đề hiện bên trái, nút mũi tên nằm bên phải cùng hàng */
  title?: ReactNode
  children: ReactNode
  /** Độ rộng mỗi thẻ (mặc định: 1 thẻ trên điện thoại, 2 trên tablet, 3 trên máy tính) */
  itemClassName?: string
  className?: string
  /** Nhãn cho trình đọc màn hình */
  label?: string
}

/**
 * Carousel - hàng thẻ cuộn ngang, bấm mũi tên để qua trang.
 * Vuốt ngang cũng được (scroll-snap). Mũi tên mờ đi khi đã tới đầu hoặc cuối.
 * U-48: giữ chuột kéo ngang để cuộn (trước chỉ vuốt cảm ứng / bàn di chuột được); thả chuột sau khi kéo không mở thẻ.
 */
export default function Carousel({
  title,
  children,
  itemClassName = 'w-[85%] sm:w-[calc((100%-20px)/2)] lg:w-[calc((100%-40px)/3)]',
  className = '',
  label = 'Danh sách trình chiếu',
}: CarouselProps) {
  const track = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ start: true, end: false })
  useDragScroll(track)

  const update = useCallback(() => {
    const el = track.current
    if (!el) return
    setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 })
  }, [])

  useEffect(() => {
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [update])

  const go = (dir: 1 | -1) => {
    const el = track.current
    if (!el) return
    el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' })
  }

  const arrow = (dir: 1 | -1, disabled: boolean) => (
    <button
      type="button"
      onClick={() => go(dir)}
      disabled={disabled}
      aria-label={dir === 1 ? 'Xem tiếp' : 'Xem trước'}
      className="grid size-9 place-items-center rounded-full border border-line bg-white text-ink shadow-card transition hover:border-brand hover:text-brand disabled:cursor-default disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink"
    >
      <Icon name={dir === 1 ? 'chevron-right' : 'chevron-left'} size={18} />
    </button>
  )

  return (
    <section className={className} aria-roledescription="carousel" aria-label={label}>
      <div className="mb-5 flex items-end justify-between gap-4">
        {title}
        <div className="flex shrink-0 gap-2">
          {arrow(-1, edge.start)}
          {arrow(1, edge.end)}
        </div>
      </div>
      {/* py/-my để bóng đổ & hiệu ứng nhấc thẻ khi hover không bị cắt */}
      <div
        ref={track}
        onScroll={update}
        className="-mx-2 -my-3 flex cursor-grab snap-x snap-mandatory scroll-px-2 gap-5 overflow-x-auto scroll-smooth px-2 py-3 [scrollbar-width:none] data-dragging:cursor-grabbing data-dragging:snap-none data-dragging:scroll-auto data-dragging:select-none [&::-webkit-scrollbar]:hidden"
      >
        {Children.map(children, (child) => (
          <div className={`shrink-0 snap-start ${itemClassName}`}>{child}</div>
        ))}
      </div>
    </section>
  )
}
