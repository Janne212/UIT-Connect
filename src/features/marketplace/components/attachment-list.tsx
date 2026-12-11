'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Icon from '@/components/ui/icon/icon'
import { useToast } from '@/components/ui/toast/toast'
import { attachmentHref, downloadAttachment } from '@/api/attachments'
import type { Attachment } from '@/types'

const isImage = (name: string) => /\.(png|jpe?g|webp|gif)$/i.test(name)

const actionClass =
  'relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control border border-line bg-white px-3 text-caption font-semibold text-text-2 transition-colors hover:border-brand hover:text-brand disabled:opacity-60'

/**
 * U-22 (B-04 giao diện): khối "Tệp đính kèm" ở trang chi tiết bài toán / sản phẩm, ai xem được bài đều thấy.
 * Tệp không công khai: khách thấy tên tệp + biểu tượng khóa, bấm thì sang đăng nhập rồi quay lại.
 */
export default function AttachmentList({ items, signedIn }: { items: Attachment[]; signedIn: boolean }) {
  const toast = useToast()
  const pathname = usePathname()
  const [busy, setBusy] = useState<string | null>(null)

  const downloadMock = async (a: Attachment, key: string) => {
    setBusy(key)
    try {
      const ok = await downloadAttachment(a)
      if (!ok) toast.show('Tệp này thuộc dữ liệu mẫu nên không có nội dung để tải.', 'info')
    } finally {
      setBusy(null)
    }
  }

  return (
    <ul className="!my-0 flex list-none flex-col gap-2 !pl-0 [&>li+li]:!mt-0">
      {items.map((a, i) => {
        const key = a.id ?? `${a.name}-${i}`
        const locked = !signedIn && a.isPublic === false
        const href = attachmentHref(a)
        return (
          <li
            key={key}
            className="flex items-center gap-3 rounded-control border border-line-2 bg-surface-2/60 px-3 py-2.5"
          >
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <Icon name={isImage(a.name) ? 'image' : 'file'} size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body font-medium text-text" title={a.name}>
                {a.name}
              </span>
              <span className="flex items-center gap-1.5 text-caption text-text-3">
                {a.size}
                {a.isPublic === false && (
                  <>
                    <span aria-hidden="true">·</span>
                    <Icon name="lock" size={12} />
                    Chỉ người đã đăng nhập
                  </>
                )}
              </span>
            </span>
            {locked ? (
              <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={actionClass}>
                <Icon name="lock" size={14} />
                <span className="hidden sm:inline">Đăng nhập để xem</span>
              </Link>
            ) : href ? (
              <a href={href} className={actionClass} aria-label={`Tải ${a.name}`}>
                <Icon name="download" size={14} />
                <span className="hidden sm:inline">Tải xuống</span>
              </a>
            ) : (
              <button
                type="button"
                className={actionClass}
                disabled={busy === key}
                onClick={() => downloadMock(a, key)}
                aria-label={`Tải ${a.name}`}
              >
                <Icon name="download" size={14} />
                <span className="hidden sm:inline">{busy === key ? 'Đang tải…' : 'Tải xuống'}</span>
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
