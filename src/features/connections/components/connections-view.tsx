'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import LinkButton from '@/components/ui/button/link-button'
import EmptyState from '@/components/ui/empty-state/empty-state'
import ConnectionListItem from '@/components/ui/list-item/connection'
import ListPanel from '@/components/ui/list-panel/connection'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import ManagementStats from '@/components/ui/stats-grp/management'
import {
  connectionStats,
  getDirection,
  listMyConnections,
  studentPartyName,
  type ConnectionTab,
} from '@/api/connections'
import { read } from '@/api/mock/db'
import { CONNECTION_STATUS } from '@/constants/options'
import { useApi, useDbVersion, useHydrated } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { paginate } from '@/lib/format'
import ConnectionDetailModal from './connection-detail-modal'

const PER_PAGE = 6

const TABS: { key: ConnectionTab; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'sent', label: 'Yêu cầu' },
  { key: 'received', label: 'Lời mời' },
  { key: 'active', label: 'Triển khai' },
  { key: 'other', label: 'Khác' },
]

/** Trang Tiến trình kết nối (Figma: 19 + empty) - dùng chung cho sinh viên và doanh nghiệp */
export default function ConnectionsView() {
  useDbVersion()
  const session = useRequiredSession()
  const params = useSearchParams()
  const [tab, setTab] = useState<ConnectionTab>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<string | null>(params.get('open'))
  const { data, loading } = useApi(() => listMyConnections(session, tab, query), [tab, query, session.userId])
  const hydrated = useHydrated()
  const stats = hydrated
    ? connectionStats(session)
    : { total: 0, pending: 0, pendingReceived: 0, active: 0, avgProgress: 0, completed: 0, excellent: 0 }
  const paged = paginate(data ?? [], page, PER_PAGE)
  const isCompany = session.role === 'company'
  const db = read()

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader title="Tiến trình kết nối" />
      <ManagementStats
        items={[
          {
            value: stats.total,
            label: 'Tổng kết nối',
            hint: `${stats.completed} kết nối đã hoàn thành`,
            tone: 'brand',
          },
          {
            value: stats.pending,
            label: 'Yêu cầu kết nối',
            hint: stats.pendingReceived
              ? `${stats.pendingReceived} yêu cầu đang chờ bạn phản hồi`
              : 'Không có yêu cầu chờ bạn',
            tone: 'success',
          },
          {
            value: stats.active,
            label: 'Kết nối đang triển khai',
            hint: `Tiến độ trung bình: ${stats.avgProgress}%`,
            tone: 'warning',
          },
          {
            value: stats.completed,
            label: 'Kết nối hoàn thành',
            hint: stats.completed
              ? `${Math.round((stats.excellent / stats.completed) * 100)}% đạt đánh giá xuất sắc`
              : 'Chưa có kết nối hoàn thành',
            tone: 'success',
          },
        ]}
      />
      <ListPanel
        tabs={TABS}
        activeTab={tab}
        onTabChange={(k) => {
          setTab(k as ConnectionTab)
          setPage(1)
        }}
        search={query}
        onSearchChange={(v) => {
          setQuery(v)
          setPage(1)
        }}
        footer={
          paged.total > 0 && (
            <Pagination
              className="!p-0"
              page={paged.page}
              totalPages={paged.totalPages}
              onPageChange={setPage}
              totalItems={paged.total}
              pageSize={PER_PAGE}
              itemLabel="kết nối"
            />
          )
        }
      >
        {loading && !data ? (
          <div className="h-48 animate-pulse bg-surface-2/50" />
        ) : paged.total === 0 ? (
          <EmptyState
            icon="link"
            title={query ? 'Không tìm thấy kết nối' : 'Chưa có yêu cầu kết nối'}
            description={
              isCompany
                ? 'Khám phá các sản phẩm sinh viên phù hợp và gửi yêu cầu để bắt đầu kết nối.'
                : 'Khám phá các bài toán phù hợp và gửi yêu cầu để bắt đầu kết nối.'
            }
            action={
              <LinkButton href={isCompany ? '/products' : '/problems'}>
                {isCompany ? 'Khám phá sản phẩm' : 'Khám phá bài toán'}
              </LinkButton>
            }
          />
        ) : (
          paged.items.map((c) => {
            const other = isCompany
              ? studentPartyName(c, db)
              : (db.companies.find((x) => x.id === c.companyId)?.name ?? '')
            const group = c.student.groupId ? db.groups.find((g) => g.id === c.student.groupId) : null
            const status = CONNECTION_STATUS[c.status]
            return (
              <ConnectionListItem
                key={c.id}
                title={c.title}
                partyName={other}
                directionLabel={
                  c.status === 'pending'
                    ? getDirection(c, session) === 'sent'
                      ? 'Bạn đã gửi'
                      : 'Gửi tới bạn'
                    : undefined
                }
                description={isCompany && group ? group.description : c.context}
                statusLabel={status.label}
                statusTone={status.tone}
                onOpen={() => setOpenId(c.id)}
              />
            )
          })
        )}
      </ListPanel>
      <ConnectionDetailModal connectionId={openId} session={session} onClose={() => setOpenId(null)} />
    </PageContainer>
  )
}
