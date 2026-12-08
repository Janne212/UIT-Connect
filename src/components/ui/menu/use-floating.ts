'use client'

import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react'

export type FloatingPlacement = 'bottom-start' | 'right-start'

export interface FloatingStyle {
  top: number
  left: number
  minWidth?: number
  maxHeight: number
}

const GAP = 6
const MARGIN = 8

/**
 * Tính vị trí cho khung nổi (dropdown, menu) gắn vào một nút.
 * Khung được vẽ bằng portal ở <body> nên không bị bảng / popup cắt mất và không làm hiện thanh cuộn.
 * - bottom-start: ngay dưới nút, bằng chiều rộng nút (ô chọn). Thiếu chỗ thì lật lên trên.
 * - right-start: bên phải nút (menu ⋮). Thiếu chỗ thì sang bên trái.
 */
export function useFloating(
  open: boolean,
  triggerRef: RefObject<HTMLElement | null>,
  panelRef: RefObject<HTMLElement | null>,
  placement: FloatingPlacement,
  onClose: () => void,
  /** Chiều cao tối đa của khung (bottom-start). Lịch chọn ngày cần cao hơn danh sách */
  cap = 280,
) {
  const [style, setStyle] = useState<FloatingStyle | null>(null)

  const update = useCallback(() => {
    const t = triggerRef.current
    if (!t) return
    const r = t.getBoundingClientRect()
    const panel = panelRef.current
    const pw = panel?.offsetWidth ?? 200
    const ph = panel?.scrollHeight ?? 240
    const vw = window.innerWidth
    const vh = window.innerHeight

    if (placement === 'bottom-start') {
      const below = vh - r.bottom - MARGIN
      const above = r.top - MARGIN
      const openUp = below < Math.min(ph, cap) && above > below
      const maxHeight = Math.max(120, Math.min(cap, openUp ? above - GAP : below - GAP))
      const height = Math.min(ph, maxHeight)
      setStyle({
        top: openUp ? r.top - GAP - height : r.bottom + GAP,
        left: Math.min(r.left, vw - Math.max(pw, r.width) - MARGIN),
        minWidth: r.width,
        maxHeight,
      })
    } else {
      const fitsRight = r.right + GAP + pw <= vw - MARGIN
      const left = fitsRight ? r.right + GAP : Math.max(MARGIN, r.left - GAP - pw)
      const top = Math.max(MARGIN, Math.min(r.top, vh - MARGIN - Math.min(ph, vh - 2 * MARGIN)))
      setStyle({ top, left, maxHeight: vh - 2 * MARGIN })
    }
  }, [placement, panelRef, triggerRef, cap])

  useLayoutEffect(() => {
    // U-35: đóng thì giữ vị trí cũ để khung chạy hiệu ứng đóng tại chỗ (usePresence)
    if (!open) return
    update()
    // đo lại sau khi khung đã vẽ để biết kích thước thật
    const id = requestAnimationFrame(update)
    return () => cancelAnimationFrame(id)
  }, [open, update])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return
      onClose()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    // cuộn trang thì đặt lại vị trí, cuộn bên trong khung thì bỏ qua
    const onScroll = (e: Event) => {
      if (panelRef.current?.contains(e.target as Node)) return
      update()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', update)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', update)
    }
  }, [open, onClose, panelRef, triggerRef, update])

  return style
}

/** Khung chung của mọi danh sách thả xuống (ô chọn, menu ⋮, gợi ý thẻ). Hiệu ứng mở / đóng: dropdownMotion */
export const dropdownPanelClass =
  'fixed z-[65] overflow-y-auto rounded-control border border-line bg-white p-1 shadow-pop'

/** U-35: hiệu ứng mở / đóng của khung thả xuống (dùng cùng usePresence) */
export const dropdownMotion = (closing: boolean) => (closing ? 'pointer-events-none animate-pop-out' : 'animate-pop-in')

/** Một dòng trong danh sách thả xuống */
export const dropdownItemClass = (active: boolean, danger = false) =>
  `flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-body transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
    danger
      ? 'text-danger-strong hover:bg-danger-soft'
      : active
        ? 'bg-brand-softer text-brand'
        : 'text-text hover:bg-brand-softer hover:text-brand'
  }`
