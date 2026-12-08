'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LoadError from '@/components/ui/empty-state/load-error'
import NotificationListItem from '@/components/ui/list-item/notification'
import ListPanel, { NotificationGroupLabel } from '@/components/ui/list-panel/notification'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '@/api/notifications'
import { useApi } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { formatDate, formatTime, matches, paginate, timeBucket } from '@/lib/format'
import type { NotificationCategory, Role } from '@/types'

const TABS: { key: 'all' | NotificationCategory; label: string; roles: Role[] }[] = [
  { key: 'all', label: 'Tất cả', roles: ['student', 'company', 'lecturer'] },
  { key: 'review', label: 'Duyệt bài', roles: ['student', 'company', 'lecturer'] },
  { key: 'connection', label: 'Kết nối', roles: ['student', 'company'] },
  { key: 'group', label: 'Nhóm', roles: ['student'] },
  { key: 'system', label: 'Hệ thống', roles: ['student', 'company', 'lecturer'] },
]

const PER_PAGE = 8

const BUCKETS = [
  { key: 'today', label: 'Hôm nay' },
  { key: 'week', label: 'Tuần này' },
  { key: 'older', label: 'Trước đó' },
] as const

/** Trang Thông báo (Figma: 20) - tab lọc theo loại, nhóm theo thời gian, bấm để đọc và mở */
export default function NotificationsView() {
  const session = useRequiredSession()
  const router = useRouter()
  const [tab, setTab] = useState<'all' | NotificationCategory>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useApi(() => listNotifications(session.userId), [session.userId])

  const items = (data ?? []).filter(
    (n) => (tab === 'all' || n.category === tab) && matches(query, n.title, n.body),
  )
  const unread = (data ?? []).filter((n) => !n.read).length
  const paged = paginate(items, page, PER_PAGE)

  return (
    <PageContainer width="narrow" className="flex flex-col gap-6">
      <PageSectionHeader
        title="Thông báo"
        action={
          <Button
            variant="outline"
            size="sm"
            className="max-sm:hidden"
            disabled={!unread}
            onClick={() => markAllNotificationsRead(session.userId)}
          >
            Đánh dấu đã đọc tất cả
          </Button>
        }
      />
      <ListPanel
        tabs={TABS.filter((t) => t.roles.includes(session.role)).map((t) => ({ key: t.key, label: t.label }))}
        activeTab={tab}
        onTabChange={(k) => {
          setTab(k as typeof tab)
          setPage(1)
        }}
        search={query}
        onSearchChange={(v) => {
          setQuery(v)
          setPage(1)
        }}
        searchPlaceholder="Tìm thông báo"
        footer={
          paged.total > 0 && (
            <Pagination
              page={paged.page}
              totalPages={paged.totalPages}
              onPageChange={setPage}
              totalItems={paged.total}
              pageSize={PER_PAGE}
              itemLabel="thông báo"
            />
          )
        }
      >
        {error && !data ? (
          // D-02: đọc lỗi thì báo lỗi + Thử lại, không hiện "Không có thông báo"
          <LoadError variant="plain" onRetry={reload} retrying={loading} />
        ) : loading && !data ? (
          <div className="h-60 animate-pulse bg-surface-2/50" />
        ) : items.length === 0 ? (
          <EmptyState
            icon="bell"
            title="Không có thông báo"
            description="Thông báo về duyệt bài, kết nối và nhóm sẽ hiện ở đây."
          />
        ) : (
          BUCKETS.map((b) => {
            const group = paged.items.filter((n) => timeBucket(n.createdAt) === b.key)
            if (group.length === 0) return null
            return (
              <div key={b.key}>
                <NotificationGroupLabel>{b.label}</NotificationGroupLabel>
                {group.map((n) => (
                  <NotificationListItem
                    key={n.id}
                    badge={n.badge}
                    tone={n.tone}
                    title={n.title}
                    body={n.body}
                    time={b.key === 'today' ? formatTime(n.createdAt) : formatDate(n.createdAt)}
                    unread={!n.read}
                    onOpen={async () => {
                      await markNotificationRead(n.id)
                      if (n.href) router.push(n.href)
                    }}
                  />
                ))}
              </div>
            )
          })
        )}
      </ListPanel>
    </PageContainer>
  )
}
