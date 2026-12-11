'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { applyTheme, readDomTheme, THEME_STORAGE_KEY, type Theme } from '@/lib/theme'

interface ThemeContextValue {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/** Chế độ sáng / tối của toàn trang (U-18). Giá trị thật nằm ở <html data-theme>, đặt sẵn bởi THEME_INIT_SCRIPT. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  // Server luôn vẽ chế độ sáng; sau khi gắn vào trình duyệt thì đọc chế độ thật từ <html>
  const [theme, setThemeState] = useState<Theme>('light')

  useEffect(() => {
    setThemeState(readDomTheme())
    // Đổi chế độ ở tab khác thì tab này đổi theo
    const onStorage = (e: StorageEvent) => {
      if (e.key !== THEME_STORAGE_KEY) return
      const next: Theme = e.newValue === 'dark' ? 'dark' : 'light'
      applyTheme(next)
      setThemeState(next)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setTheme = useCallback((next: Theme) => {
    applyTheme(next)
    setThemeState(next)
  }, [])

  const toggleTheme = useCallback(() => setTheme(readDomTheme() === 'dark' ? 'light' : 'dark'), [setTheme])

  const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme, setTheme, toggleTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme phải nằm trong <ThemeProvider>')
  return ctx
}
