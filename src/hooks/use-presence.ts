'use client'

import { useEffect, useState } from 'react'

/**
 * U-35: giữ khung (popup, menu, danh sách thả xuống) trên trang thêm một lúc sau khi đóng để chạy hiệu ứng đóng
 * (trước đây đóng là biến mất ngay). Người dùng bật "giảm chuyển động" thì gỡ ngay.
 * - mounted: còn vẽ khung hay không (thay cho điều kiện `open &&`)
 * - closing: đang đóng: thêm class animate-pop-out / animate-fade-out và pointer-events-none
 */
export function usePresence(open: boolean, duration = 180) {
  const [mounted, setMounted] = useState(open)
  // Mở lại: cập nhật ngay trong lần vẽ này (React cho phép đặt state của chính component khi đang vẽ)
  if (open && !mounted) setMounted(true)

  useEffect(() => {
    if (open || !mounted) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = window.setTimeout(() => setMounted(false), reduce ? 0 : duration)
    return () => window.clearTimeout(id)
  }, [open, mounted, duration])

  return { mounted: open || mounted, closing: !open && mounted }
}
