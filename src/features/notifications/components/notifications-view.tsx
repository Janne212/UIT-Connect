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
import ListRowsSkeleton from '@/components/ui/skeleton/list-rows'
import { useToast } from '@/components/ui/toast/toast'
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '@/api/notifications'
import { useApi } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { formatDate, formatTime, matches, paginate, timeBucket } from '@/lib/format'
import type { NotificationCategory, Role } from '@/types'

const TABS: { key: 'all' | NotificationCategory; label: string; roles: Role[] }[] = [
  { key: 'all', label: 'Tất cả', roles: ['student', 'company', 'lecturer', 'admin'] },
  { key: 'review', label: 'Duyệt bài', roles: ['student', 'company', 'lecturer', 'admin'] },
  { key: 'connection', label: 'Kết nối', roles: ['student', 'company'] },
  { key: 'group', label: 'Nhóm', roles: ['student'] },
  { key: 'system', label: 'Hệ thống', roles: ['student', 'company', 'lecturer', 'admin'] },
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
  const toast = useToast()
  const [markingAll, setMarkingAll] = useState(false)
  // D-15: trước không bắt lỗi (lỗi văng ra, không báo gì)
  const markAll = async () => {
    setMarkingAll(true)
    try {
      await markAllNotificationsRead(session.userId)
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Chưa đánh dấu được, vui lòng thử lại', 'danger')
    } finally {
      setMarkingAll(false)
    }
  }
  // U-45: đánh dấu đã đọc lỗi thì vẫn mở trang liên quan (trước: lỗi văng ra và không chuyển trang)
  const open = async (id: string, href?: string) => {
    try {
      await markNotificationRead(id)
    } catch {
      // không chặn việc mở thông báo; lần sau vào trang Thông báo vẫn thấy chưa đọc
    }
    if (href) router.push(href)
  }

  return (
    <PageContainer width="narrow" className="flex flex-col gap-6">
      <PageSectionHeader
        title="Thông báo"
        action={
          // U-45: trước ẩn trên điện thoại (không có cách nào đánh dấu đọc tất cả); điện thoại dùng nhãn ngắn
          <Button variant="outline" size="sm" disabled={!unread || markingAll} onClick={markAll}>
            <span className="max-sm:hidden">Đánh dấu đã đọc tất cả</span>
            <span className="sm:hidden">Đọc tất cả</span>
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
          // U-39: khung chờ đúng hình dạng dòng thông báo, vệt sáng chạy qua
          <ListRowsSkeleton variant="notification" rows={5} />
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
                    onOpen={() => open(n.id, n.href)}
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
