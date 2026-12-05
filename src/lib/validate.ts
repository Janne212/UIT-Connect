/** Kiểm tra dữ liệu form dùng chung */

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())

export const isPhone = (v: string) => !v.trim() || /^[+\d\s().-]{8,20}$/.test(v.trim())

export const isUrl = (v: string) => !v.trim() || /^(https?:\/\/)?[\w-]+(\.[\w-]+)+\S*$/.test(v.trim())

export type Errors<K extends string> = Partial<Record<K, string>>

export function hasErrors(errors: Record<string, string | undefined>) {
  return Object.values(errors).some(Boolean)
}
