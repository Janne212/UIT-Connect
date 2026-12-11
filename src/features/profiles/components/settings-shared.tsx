'use client'

import { useRef, type ReactNode } from 'react'
import ProfileMedia from '@/components/ui/pagehero/media'
import type { AvatarTone } from '@/components/ui/avatar/avatar'

/** Khung trang Thông tin tài khoản: cột trái (ảnh + thẻ phụ), cột phải (form) */
export function SettingsLayout({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="flex flex-col items-center gap-8">{aside}</div>
      {children}
    </div>
  )
}

/** Ảnh đại diện có nút bút chì để chọn ảnh mới (lưu dạng data URL, tối đa 1MB) */
export function AvatarPicker({
  name,
  initials,
  src,
  tone,
  onChange,
  onError,
}: {
  name: string
  initials?: string
  src?: string
  tone: AvatarTone
  onChange: (dataUrl: string) => void
  onError: (msg: string) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <ProfileMedia
        name={name}
        initials={initials}
        src={src}
        tone={tone}
        outlined
        onEdit={() => ref.current?.click()}
        className="scale-110"
      />
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          if (file.size > 1024 * 1024) return onError('Ảnh đại diện tối đa 1 MB.')
          const reader = new FileReader()
          reader.onload = () => onChange(String(reader.result))
          reader.readAsDataURL(file)
        }}
      />
    </>
  )
}

/** Thẻ form trắng "Thông tin sinh viên" / "Thông tin doanh nghiệp" */
export function SettingsCard({
  title,
  children,
  footer,
}: {
  title: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <section className="rounded-card border border-line bg-white p-6 shadow-card sm:p-8">
      <h2 className="text-heading">{title}</h2>
      <div className="mt-5 flex flex-col gap-4">{children}</div>
      <div className="mt-8 flex justify-end gap-3">{footer}</div>
    </section>
  )
}
