'use client'

import { useEffect, useRef, type RefObject } from 'react'

/** Kéo quá bấy nhiêu px thì tính là kéo (nhỏ hơn: vẫn là một cú bấm) */
const DRAG_START = 6
/** Kéo quá bấy nhiêu px thì sang thẻ / trang / ảnh kế tiếp */
const SWIPE_MIN = 40

/**
 * Sau một lần kéo, trình duyệt vẫn bắn sự kiện click khi thả chuột trên một thẻ (link). Chặn đúng cú click đó để thả
 * chuột không mở thẻ; lần bấm sau không bị ảnh hưởng.
 */
function blockNextClick(el: HTMLElement) {
  const block = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }
  el.addEventListener('click', block, { capture: true, once: true })
  // Thả chuột ra ngoài khung thì không có click: gỡ bộ chặn để không nuốt cú bấm sau
  window.setTimeout(() => el.removeEventListener('click', block, { capture: true }), 0)
}

/** Vị trí cuộn mà từng thẻ con bám vào (scroll-snap-align: start, có tính scroll-padding) */
function snapPositions(el: HTMLElement) {
  const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0
  const box = el.getBoundingClientRect()
  const max = el.scrollWidth - el.clientWidth
  return Array.from(el.children, (c) =>
    Math.min(max, Math.max(0, el.scrollLeft + c.getBoundingClientRect().left - box.left - pad)),
  )
}

/**
 * U-48: giữ chuột và kéo để cuộn ngang một hàng thẻ có nút ‹ › (Carousel). Cảm ứng và bàn di chuột vốn cuộn được nên
 * chỉ xử lý chuột. Trong lúc kéo tắt scroll-snap và cuộn mượt (thuộc tính data-dragging, xem class của hàng thẻ) để
 * hàng thẻ đi theo tay; thả ra thì trượt tới thẻ kế tiếp theo hướng kéo (kéo ngắn: thẻ gần nhất) rồi bật lại snap.
 */
export function useDragScroll(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let pointer: number | null = null
    let startX = 0
    let startLeft = 0
    let dragging = false
    let settle = 0

    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      pointer = e.pointerId
      startX = e.clientX
      startLeft = el.scrollLeft
      dragging = false
    }
    const move = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return
      const dx = e.clientX - startX
      if (!dragging) {
        if (Math.abs(dx) < DRAG_START) return
        dragging = true
        window.clearTimeout(settle)
        el.setPointerCapture(e.pointerId)
        el.dataset.dragging = ''
        window.getSelection()?.removeAllRanges()
      }
      el.scrollLeft = startLeft - dx
    }
    const up = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return
      pointer = null
      if (!dragging) return
      dragging = false
      blockNextClick(el)
      const dx = e.clientX - startX
      const cur = el.scrollLeft
      const stops = snapPositions(el)
      const target =
        dx <= -SWIPE_MIN
          ? (stops.find((p) => p > cur + 1) ?? Math.max(...stops))
          : dx >= SWIPE_MIN
            ? ([...stops].reverse().find((p) => p < cur - 1) ?? 0)
            : stops.reduce((a, b) => (Math.abs(b - cur) < Math.abs(a - cur) ? b : a), cur)
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollTo({ left: target, behavior: reduce ? 'auto' : 'smooth' })
      // Bật lại snap khi đã trượt xong (bật sớm thì snap giật về chỗ cũ)
      settle = window.setTimeout(() => delete el.dataset.dragging, reduce ? 0 : 450)
    }
    // Không cho trình duyệt kéo ảnh / link ra ngoài (thay vì cuộn hàng thẻ)
    const noNativeDrag = (e: DragEvent) => e.preventDefault()

    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('dragstart', noNativeDrag)
    return () => {
      window.clearTimeout(settle)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('dragstart', noNativeDrag)
    }
  }, [ref])
}

/**
 * U-48: vuốt / giữ chuột kéo ngang trên một khung chia trang có nút ‹ › (ảnh ở trang chủ, thẻ thành viên ở hồ sơ nhóm):
 * kéo sang trái quá 40 px thì sang trang sau, sang phải thì về trang trước. Nhận cả chuột lẫn cảm ứng; khung cần
 * `touch-action: pan-y` (class `touch-pan-y`) để vuốt dọc vẫn cuộn trang. Kéo xong thì cú click ngay sau bị chặn.
 */
export function useSwipe(ref: RefObject<HTMLElement | null>, onSwipe: (dir: 1 | -1) => void, enabled = true) {
  const handler = useRef(onSwipe)
  useEffect(() => {
    handler.current = onSwipe
  })

  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    let pointer: number | null = null
    let startX = 0
    let startY = 0
    let dragging = false

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      pointer = e.pointerId
      startX = e.clientX
      startY = e.clientY
      dragging = false
    }
    const move = (e: PointerEvent) => {
      if (pointer !== e.pointerId || dragging) return
      const dx = e.clientX - startX
      // Vuốt dọc (cuộn trang) thì bỏ qua
      if (Math.abs(dx) < DRAG_START || Math.abs(dx) < Math.abs(e.clientY - startY)) return
      dragging = true
      el.setPointerCapture(e.pointerId)
      el.dataset.dragging = ''
      window.getSelection()?.removeAllRanges()
    }
    const up = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return
      pointer = null
      if (!dragging) return
      dragging = false
      delete el.dataset.dragging
      blockNextClick(el)
      const dx = e.clientX - startX
      if (Math.abs(dx) >= SWIPE_MIN) handler.current(dx < 0 ? 1 : -1)
    }
    const noNativeDrag = (e: DragEvent) => e.preventDefault()

    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('dragstart', noNativeDrag)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('dragstart', noNativeDrag)
    }
  }, [ref, enabled])
}
