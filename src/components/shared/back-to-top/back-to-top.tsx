'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import Icon from '@/components/ui/icon/icon'

/** Cuộn quá bấy nhiêu px thì hiện nút */
const SHOW_AFTER = 480

/**
 * U-24: nút "Lên đầu trang" ghim ở góc dưới phải, hiện khi đã cuộn xuống, bấm thì lướt lên đầu trang
 * (người dùng chọn giảm chuyển động thì nhảy thẳng lên). Vòng quanh nút cho biết đã cuộn được bao nhiêu.
 * Khi nút hiện, <html data-back-to-top> đẩy vùng thông báo nổi (toast.tsx) lên trên để không che nút.
 */
export default function BackToTop() {
  const { scrollY, scrollYProgress } = useScroll()
  const [show, setShow] = useState(false)

  useMotionValueEvent(scrollY, 'change', (y) => setShow(y > SHOW_AFTER))

  useEffect(() => {
    setShow(window.scrollY > SHOW_AFTER)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (show) root.dataset.backToTop = ''
    else delete root.dataset.backToTop
    return () => {
      delete root.dataset.backToTop
    }
  }, [show])

  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          key="back-to-top"
          type="button"
          onClick={toTop}
          aria-label="Lên đầu trang"
          title="Lên đầu trang"
          initial={{ opacity: 0, y: 16, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.9 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="group fixed right-3 bottom-3 z-40 grid size-12 place-items-center rounded-full border border-line bg-white/90 text-brand shadow-pop backdrop-blur-sm transition-colors hover:border-brand hover:bg-brand hover:text-on-brand sm:right-5 sm:bottom-5"
        >
          {/* Vòng tiến độ cuộn */}
          <svg aria-hidden viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90">
            <motion.circle
              cx="24"
              cy="24"
              r="22.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              style={{ pathLength: scrollYProgress }}
              className="opacity-50"
            />
          </svg>
          <Icon
            name="arrow-up"
            size={20}
            strokeWidth={2.2}
            className="transition-transform duration-200 group-hover:-translate-y-0.5"
          />
        </motion.button>
      )}
    </AnimatePresence>
  )
}
