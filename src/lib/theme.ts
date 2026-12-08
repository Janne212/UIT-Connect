// Chế độ sáng / tối (U-18). Lưu lựa chọn trong localStorage của trình duyệt; mặc định là chế độ sáng (giao diện Figma).
// <html data-theme="dark"> đổi bảng màu (src/app/globals.css). Script THEME_INIT_SCRIPT chạy trước khi trang hiện ra
// để không nhấp nháy nền sáng khi người dùng đã chọn chế độ tối.

export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'uit-connect:theme'

// U-35: cùng lúc đặt html[data-motion] khi người dùng không bật "giảm chuyển động": chỉ khi đó các khối mới ẩn chờ
// hiện dần lúc cuộn tới (Reveal) và ảnh mới ẩn chờ tải xong (FadeImage), xem globals.css.
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement;try{if(localStorage.getItem('${THEME_STORAGE_KEY}')==='dark'){d.dataset.theme='dark'}}catch(e){}try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches){d.dataset.motion='1'}}catch(e){}})()`

export function readDomTheme(): Theme {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

/**
 * Đổi chế độ, ghi nhớ lựa chọn.
 * U-35: trình duyệt có View Transition thì cả trang hòa dần sang chế độ mới (~0,5 giây, globals.css); không có thì
 * màu nền / chữ / viền chuyển mượt trong ~300 ms (class theme-switching) như trước. Giảm chuyển động: đổi ngay.
 */
export function applyTheme(theme: Theme) {
  const root = document.documentElement
  const swap = () => {
    if (theme === 'dark') root.dataset.theme = 'dark'
    else delete root.dataset.theme
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // trình duyệt chặn localStorage (chế độ riêng tư): vẫn đổi được trong phiên này
  }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!reduce && typeof document.startViewTransition === 'function') {
    document.startViewTransition(swap)
    return
  }
  root.classList.add('theme-switching')
  swap()
  window.setTimeout(() => root.classList.remove('theme-switching'), 350)
}
