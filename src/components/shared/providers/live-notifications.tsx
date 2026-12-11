'use client'

import { useEffect, useRef } from 'react'
import Avatar from '@/components/ui/avatar/avatar'
import { useToast } from '@/components/ui/toast/toast'
import { getUserSummarySync } from '@/api/users'
import { read } from '@/api/mock/db'
import { useDbVersion, useHydrated } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import { consumeWelcome } from '@/lib/session'
import { BACKEND } from '@/api/backend/config'
import { meta } from '@/api/backend/client'
import type { AppNotification } from '@/types'

const badgeTone: Record<AppNotification['tone'], string> = {
  success: 'bg-success-soft text-success',
  info: 'bg-brand-soft text-brand',
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  neutral: 'bg-surface text-text-3',
}

/**
 * Hiện thông báo nổi:
 * - Lời chào ngay sau khi đăng nhập / đăng ký, kèm số thông báo chưa đọc.
 * - Mỗi khi có thông báo mới cho người đang đăng nhập.
 */
export default function LiveNotifications() {
  const { session } = useSession()
  const toast = useToast()
  const hydrated = useHydrated()
  const version = useDbVersion()
  const seen = useRef<Set<string> | null>(null)
  // Chế độ BACKEND: chỉ báo nổi thông báo phát sinh sau khi mở trang (trang Thông báo tải cả danh sách cũ vào bộ nhớ)
  const openedAt = useRef(Date.now())

  // Lời chào: chờ dữ liệu đã lưu trong trình duyệt được nạp (version >= 1)
  useEffect(() => {
    if (!hydrated || !session || version < 1) return
    const kind = consumeWelcome()
    if (!kind) return
    const user = getUserSummarySync(session)
    if (!user) return
    const tone = session.role === 'company' ? 'accent' : 'brand'
    toast.show(
      kind === 'new' ? (
        <>
          Chào mừng <strong className="font-semibold whitespace-nowrap text-brand">{user.name}</strong> đến
          với UIT Connect 🎉
        </>
      ) : (
        <>
          Rất vui gặp lại <strong className="font-semibold whitespace-nowrap text-brand">{user.name}</strong>{' '}
          hôm nay 🔥
        </>
      ),
      'info',
      { leading: <Avatar name={user.name} initials={user.initials} src={undefined} tone={tone} size="md" /> },
    )
    const unread = read().notifications.filter((n) => n.userId === session.userId && !n.read)
    const unreadCount = BACKEND ? meta.unread : unread.length
    if (unreadCount > 0) {
      const latest = unread.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
      setTimeout(
        () =>
          toast.show(
            <>
              Bạn có <strong className="font-semibold">{unreadCount} thông báo mới</strong>
              {latest && <span className="block truncate text-caption text-text-3">{latest.title}</span>}
            </>,
            'info',
            { href: '/notifications' },
          ),
        500,
      )
    }
  }, [hydrated, session, version, toast])

  // Vừa đăng ký xong mà chưa có phiên -> trang chủ hiện hướng dẫn bước tiếp theo. C-04: đăng ký thường đã tự đăng nhập,
  // chỉ còn ?registered=confirm (project bật xác nhận email); ?registered=1 giữ cho link cũ của C-03
  useEffect(() => {
    if (!hydrated) return
    const url = new URL(window.location.href)
    const registered = url.searchParams.get('registered')
    if (!registered) return
    toast.show(
      registered === 'confirm'
        ? 'Đăng ký thành công. Hãy mở email xác nhận tài khoản rồi đăng nhập.'
        : 'Đăng ký thành công. Hãy đăng nhập để bắt đầu.',
      'success',
      { href: '/login' },
    )
    url.searchParams.delete('registered')
    window.history.replaceState(null, '', url.pathname + url.search + url.hash)
  }, [hydrated, toast])

  // Thông báo mới phát sinh trong lúc dùng
  useEffect(() => {
    if (!hydrated || !session || version < 1) return
    const mine = read().notifications.filter((n) => n.userId === session.userId)
    if (!seen.current) {
      seen.current = new Set(mine.map((n) => n.id))
      return
    }
    for (const n of mine) {
      if (seen.current.has(n.id)) continue
      seen.current.add(n.id)
      if (n.read || (BACKEND && Date.parse(n.createdAt) < openedAt.current - 60_000)) continue
      toast.show(
        <>
          <strong className="block truncate font-semibold">{n.title}</strong>
          <span className="block truncate text-caption text-text-3">{n.body}</span>
        </>,
        n.tone === 'danger' ? 'danger' : 'info',
        {
          href: n.href,
          leading: (
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-lg text-micro font-bold ${badgeTone[n.tone]}`}
            >
              {n.badge}
            </span>
          ),
        },
      )
    }
  }, [hydrated, session, version, toast])

  return null
}
