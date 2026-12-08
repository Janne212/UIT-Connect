'use client'

import Icon from '@/components/ui/icon/icon'
import { useTheme } from '@/hooks/use-theme'

/**
 * Công tắc chế độ sáng / tối (U-18), đặt cạnh avatar ở header.
 * Vị trí nút gạt và biểu tượng đổi bằng CSS theo <html data-theme> nên lần vẽ đầu đã đúng, không nhảy khi tải trang.
 */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()
  const dark = theme === 'dark'
  const label = dark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={label}
      title={label}
      onClick={toggleTheme}
      className={`group relative inline-flex h-8 w-[58px] shrink-0 items-center rounded-pill border border-line bg-white/70 p-[2px] shadow-card backdrop-blur-sm transition-colors hover:border-brand/40 ${className}`}
    >
      {/* Biểu tượng mờ trên rãnh */}
      <Icon name="sun" size={13} className="absolute left-[9px] text-warning/60" />
      <Icon name="moon" size={13} className="absolute right-[9px] text-ink-2/50" />
      {/* Nút gạt (theme-anim: giữ hiệu ứng trượt khi đổi chế độ, xem globals.css) */}
      <span
        aria-hidden
        className="theme-anim relative z-[1] grid size-[26px] place-items-center rounded-full bg-[#fff4db] shadow-[0_1px_3px_rgba(15,41,114,0.25)] transition-[translate,scale,background-color] duration-300 ease-[cubic-bezier(0.3,1.35,0.6,1)] group-active:scale-95 dark:translate-x-[26px] dark:bg-[#24325f]"
      >
        <Icon name="sun" size={15} strokeWidth={2.2} className="text-[#f59e0b] dark:hidden" />
        <Icon name="moon" size={14} strokeWidth={2.2} className="hidden text-[#dbe4ff] dark:block" />
      </span>
    </button>
  )
}
