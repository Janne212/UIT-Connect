'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import Avatar from '@/components/ui/avatar/avatar'
import Icon from '@/components/ui/icon/icon'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import { ACCOUNT_MENU, type AccountMenuBadge } from '@/constants/roles'
import { useSession } from '@/hooks/use-session'
import { useDbVersion } from '@/hooks/use-api'
import { getUserSummarySync } from '@/api/users'
import { countUnreadSync } from '@/api/notifications'
import { countPendingReviewsSync, listMyPostsSync } from '@/api/posts'
import { listMyGroupsSync } from '@/api/groups'
import type { Session } from '@/types'

function badgeText(
  badge: AccountMenuBadge,
  session: Session,
): { text: string; tone: 'danger' | 'info' } | null {
  switch (badge) {
    case 'unreadNotifications': {
      const n = countUnreadSync(session.userId)
      return n ? { text: `${n} mới`, tone: 'danger' } : null
    }
    case 'myPosts': {
      const n = listMyPostsSync(session).length
      return { text: `${n} ${session.role === 'company' ? 'bài toán' : 'đề tài'}`, tone: 'info' }
    }
    case 'myGroups':
      return { text: `${listMyGroupsSync(session.userId).length} nhóm`, tone: 'info' }
    case 'pendingReviews': {
      const n = countPendingReviewsSync()
      return n ? { text: `${n} chờ duyệt`, tone: 'danger' } : null
    }
  }
}

/** Nút tài khoản trên header + popup (Figma: "1. Cửa sổ tài khoản", "2. Cửa sổ đăng xuất") */
export default function AccountMenu({ session }: { session: Session }) {
  useDbVersion() // vẽ lại khi số thông báo / bài đăng thay đổi
  const { signOut } = useSession()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const user = getUserSummarySync(session)

  // Đóng popup khi chuyển trang / bấm ra ngoài / Esc
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!user) return null
  const tone = session.role === 'company' ? 'accent' : 'brand'
  const unread = countUnreadSync(session.userId)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative inline-flex items-center gap-2.5 rounded-pill p-1 pr-3 transition-colors hover:bg-white/70"
      >
        <span className="relative">
          <Avatar name={user.name} initials={user.initials} tone={tone} />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-danger-strong ring-2 ring-white" />
          )}
        </span>
        <span className="hidden max-w-[160px] truncate text-body font-semibold text-text sm:inline">
          {user.name}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Tài khoản"
          className="absolute top-full right-0 z-40 mt-2 w-[248px] animate-pop-in rounded-card border border-line bg-white py-1.5 shadow-pop"
        >
          <div className="flex items-center gap-2.5 border-b border-surface-2 px-3 pt-1.5 pb-2.5">
            <Avatar name={user.name} initials={user.initials} tone={tone} size="md" />
            <span className="min-w-0 flex-1 truncate text-body font-semibold text-text">{user.name}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng"
              className="inline-flex size-7 items-center justify-center rounded-full text-text-2 hover:bg-surface"
            >
              <Icon name="x" size={16} />
            </button>
          </div>
          <ul className="py-1">
            {ACCOUNT_MENU[session.role].map((item) => {
              const href = item.key === 'profile' && user.profileHref ? user.profileHref : item.href
              const badge = item.badge ? badgeText(item.badge, session) : null
              return (
                <li key={item.key}>
                  <Link
                    href={href}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-body font-medium text-text transition-colors hover:bg-brand-softer"
                  >
                    {item.label}
                    {badge && (
                      <span
                        className={`rounded-pill px-2 py-0.5 text-micro font-semibold ${
                          badge.tone === 'danger' ? 'bg-[#f87171] text-text' : 'bg-brand-soft text-brand'
                        }`}
                      >
                        {badge.text}
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
          <div className="mx-3 border-t border-surface-2" />
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              setConfirmLogout(true)
            }}
            className="mt-1 flex w-full items-center gap-2.5 px-3 py-2 text-body font-medium text-danger-strong transition-colors hover:bg-danger-soft"
          >
            <span className="grid size-7 place-items-center rounded-lg bg-danger-soft">
              <Icon name="log-out" size={14} />
            </span>
            Đăng xuất
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false)
          signOut()
        }}
        title="Đăng xuất"
        message="Bạn có chắc muốn đăng xuất không?"
        confirmLabel="Đăng xuất"
      />
    </div>
  )
}
