'use client'

import { useEffect, useRef, type RefObject } from 'react'

/**
 * U-45: lớp nổi (popup, menu ⋮, danh sách thả xuống, menu điện thoại) xếp chồng.
 * Trước: mỗi lớp tự nghe Esc trên document nên một lần Esc đóng hết các lớp đang mở (menu trong popup đóng luôn popup,
 * hộp xác nhận trên popup đóng cả hai), và mỗi popup tự lưu / trả `overflow` của body nên đóng hai popup cùng lúc
 * làm trang bị khóa cuộn tới khi tải lại.
 * Giờ: một bộ nghe Esc chung, chỉ lớp mở sau cùng nhận Esc; khóa cuộn có đếm, lớp cuối cùng đóng mới mở lại cuộn.
 */

const layers: Array<() => void> = []

function onKey(e: KeyboardEvent) {
  // ô nhập tự xử lý Esc (gọi preventDefault) thì lớp chứa nó không đóng
  if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
  const top = layers[layers.length - 1]
  if (!top) return
  e.preventDefault()
  top()
}

/** Esc đóng lớp này khi nó là lớp mở sau cùng */
export function useEscapeLayer(active: boolean, onEscape: () => void) {
  const ref = useRef(onEscape)
  useEffect(() => {
    ref.current = onEscape
  })
  useEffect(() => {
    if (!active) return
    const layer = () => ref.current()
    layers.push(layer)
    if (layers.length === 1) document.addEventListener('keydown', onKey)
    return () => {
      const i = layers.lastIndexOf(layer)
      if (i >= 0) layers.splice(i, 1)
      if (layers.length === 0) document.removeEventListener('keydown', onKey)
    }
  }, [active])
}

let scrollLocks = 0
let savedOverflow = ''

/** Khóa cuộn trang khi `active`; nhiều lớp cùng khóa thì lớp cuối cùng mở khóa mới trả lại cuộn */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    if (scrollLocks++ === 0) {
      savedOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    return () => {
      if (--scrollLocks === 0) document.body.style.overflow = savedOverflow
    }
  }, [active])
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Tab / Shift+Tab chỉ đi vòng trong khung (popup, menu điện thoại) khi đang mở */
export function useFocusTrap(active: boolean, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active) return
    const onTab = (e: KeyboardEvent) => {
      const box = ref.current
      if (e.key !== 'Tab' || !box) return
      // chỉ khung nằm trên cùng giữ focus (popup chồng popup)
      const all = [...document.querySelectorAll<HTMLElement>('[data-layer]')]
      if (all[all.length - 1] !== box) return
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
      if (items.length === 0) {
        e.preventDefault()
        box.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const inside = box.contains(document.activeElement)
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onTab)
    return () => document.removeEventListener('keydown', onTab)
  }, [active, ref])
}
