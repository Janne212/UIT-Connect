'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import LinkButton from '@/components/ui/button/link-button'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LoadError from '@/components/ui/empty-state/load-error'
import ConnectionListItem from '@/components/ui/list-item/connection'
import ListPanel from '@/components/ui/list-panel/connection'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import ListRowsSkeleton from '@/components/ui/skeleton/list-rows'
import ManagementStats from '@/components/ui/stats-grp/management'
import { useToast } from '@/components/ui/toast/toast'
import {
  connectionStats,
  getConnection,
  getDirection,
  listMyConnections,
  studentPartyName,
} from '@/api/connections'
import { read } from '@/api/mock/db'
import { CONNECTION_STATUS } from '@/constants/options'
import { useApi, useDbVersion, useHydrated } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { paginate } from '@/lib/format'
import ConnectionDetailModal from './connection-detail-modal'

const PER_PAGE = 6

/**
 * U-21: 3 tab theo vòng đời kết nối (trước đây 5 tab Tất cả / Yêu cầu / Lời mời / Triển khai / Khác):
 * - Chờ phản hồi: yêu cầu chưa được trả lời, lọc thêm "Gửi tới bạn" / "Bạn đã gửi"
 * - Đang triển khai: kết nối đã được chấp nhận, đang theo dõi tiến độ
 * - Đã kết thúc: hoàn thành, hoặc dừng (từ chối, đã rút, hết hạn, đã hủy)
 */
type MainTab = 'pending' | 'active' | 'other'
type SubFilter = 'all' | 'received' | 'sent' | 'completed' | 'stopped'

const SUB_FILTERS: Record<MainTab, { key: SubFilter; label: string }[]> = {
  pending: [
    { key: 'all', label: 'Tất cả' },
    { key: 'received', label: 'Gửi tới bạn' },
    { key: 'sent', label: 'Bạn đã gửi' },
  ],
  active: [],
  other: [
    { key: 'all', label: 'Tất cả' },
    { key: 'completed', label: 'Hoàn thành' },
    { key: 'stopped', label: 'Đã dừng' },
  ],
}

function TabLabel({ children, count }: { children: ReactNode; count: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {children}
      {count > 0 && (
        <span className="rounded-full bg-brand-soft px-1.5 text-[11px] leading-[18px] font-bold text-brand tabular-nums">
          {count}
        </span>
      )}
    </span>
  )
}

/** Trang Tiến trình kết nối (Figma: 19 + empty) - dùng chung cho sinh viên và doanh nghiệp */
export default function ConnectionsView() {
  const version = useDbVersion()
  const session = useRequiredSession()
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const toast = useToast()
  // null = người dùng chưa chọn tab: tự mở tab có việc cần làm (xem defaultTab bên dưới)
  const [picked, setPicked] = useState<MainTab | null>(null)
  const [sub, setSub] = useState<SubFilter>('all')
  // U-45: chữ trong ô tìm (search) cập nhật ngay; truy vấn (query) chờ ngừng gõ 300 ms mới gọi (trước gọi mỗi phím gõ)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), 300)
    return () => clearTimeout(id)
  }, [search])
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)
  const [openTab, setOpenTab] = useState<'desc' | 'progress' | undefined>()
  const hydrated = useHydrated()
  const stats = hydrated
    ? connectionStats(session)
    : { total: 0, pending: 0, pendingReceived: 0, active: 0, avgProgress: 0, completed: 0, excellent: 0 }
  const ended = stats.total - stats.pending - stats.active
  const defaultTab: MainTab =
    stats.pendingReceived > 0 ? 'pending' : stats.active > 0 ? 'active' : stats.pending > 0 ? 'pending' : ended > 0 ? 'other' : 'pending'
  const tab = picked ?? defaultTab
  const { data, loading, error, reload } = useApi(
    () => listMyConnections(session, tab, query),
    [tab, query, session.userId],
  )
  // U-45: tab tự chọn chỉ tính một lần khi danh sách tải xong; sau đó giữ nguyên (trước: số liệu đổi, ví dụ vừa chấp nhận
  // yêu cầu cuối cùng, thì trang tự nhảy sang tab khác dù người dùng không bấm)
  useEffect(() => {
    if (picked === null && hydrated && version >= 1 && data !== undefined) setPicked(tab)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, hydrated, version])

  // U-01: bấm thông báo kết nối -> /connections?open=<id>[&tab=progress|description] -> mở luôn popup của kết nối đó.
  // Đợi danh sách tải xong (chế độ BACKEND: kết nối mới có trong bộ nhớ đệm), chạy lại mỗi khi tham số đổi (đang ở
  // sẵn trang này mà bấm thông báo khác), rồi bỏ tham số khỏi địa chỉ để tải lại trang không mở lại popup.
  const openParam = params.get('open')
  const tabParam = params.get('tab')
  const handled = useRef<string | null>(null)
  useEffect(() => {
    if (!openParam) {
      handled.current = null
      return
    }
    if (!data || handled.current === openParam) return
    handled.current = openParam
    const wanted = tabParam === 'progress' ? 'progress' : tabParam === 'description' ? 'desc' : undefined
    const show = (found: boolean) => {
      if (found) {
        setOpenTab(wanted)
        setOpenId(openParam)
      } else {
        toast.show('Không tìm thấy kết nối này hoặc bạn không còn quyền xem.', 'danger')
      }
    }
    router.replace(pathname, { scroll: false })
    if (read().connections.some((c) => c.id === openParam)) show(true)
    else void getConnection(openParam).then((c) => show(!!c), () => show(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openParam, tabParam, data])
  const isCompany = session.role === 'company'
  const all = data ?? []
  const subMatch = (c: (typeof all)[number], key: SubFilter) =>
    key === 'all' ||
    (key === 'received' && getDirection(c, session) === 'received') ||
    (key === 'sent' && getDirection(c, session) === 'sent') ||
    (key === 'completed' && c.status === 'completed') ||
    (key === 'stopped' && c.status !== 'completed')
  const subFilters = SUB_FILTERS[tab]
  const activeSub = subFilters.some((f) => f.key === sub) ? sub : 'all'
  const paged = paginate(
    all.filter((c) => subMatch(c, activeSub)),
    page,
    PER_PAGE,
  )
  const tabs = [
    { key: 'pending', label: <TabLabel count={stats.pending}>Chờ phản hồi</TabLabel> },
    { key: 'active', label: <TabLabel count={stats.active}>Đang triển khai</TabLabel> },
    { key: 'other', label: <TabLabel count={ended}>Đã kết thúc</TabLabel> },
  ]
  const empty = query
    ? { title: 'Không tìm thấy kết nối', description: 'Thử tìm bằng tiêu đề, mã kết nối hoặc tên đối tác khác.' }
    : tab === 'active'
      ? {
          title: 'Chưa có kết nối đang triển khai',
          description: 'Khi một yêu cầu được chấp nhận, kết nối chuyển sang đây để hai bên theo dõi tiến độ.',
        }
      : tab === 'other'
        ? {
            title: 'Chưa có kết nối đã kết thúc',
            description: 'Kết nối hoàn thành, bị từ chối, đã rút, hết hạn hoặc đã hủy được lưu lại ở đây.',
          }
        : {
            title: 'Không có yêu cầu đang chờ',
            description: isCompany
              ? 'Khám phá các sản phẩm sinh viên phù hợp và gửi yêu cầu để bắt đầu kết nối.'
              : 'Khám phá các bài toán phù hợp và gửi yêu cầu để bắt đầu kết nối.',
          }
  const db = read()

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader title="Tiến trình kết nối" />
      <ManagementStats
        // U-39: chưa có số liệu thì hiện khung chờ (trước hiện số 0 rồi nhảy)
        loading={!hydrated || (loading && !data)}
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
        tabs={tabs}
        activeTab={tab}
        onTabChange={(k) => {
          setPicked(k as MainTab)
          setSub('all')
          setPage(1)
        }}
        search={search}
        onSearchChange={(v) => {
          setSearch(v)
          setPage(1)
        }}
        footer={
          paged.total > 0 && (
            <Pagination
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
        {subFilters.length > 0 && all.length > 0 && (
          <div role="group" aria-label="Lọc thêm" className="flex flex-wrap gap-2 border-b border-line-2 px-4 py-2.5 sm:px-5">
            {subFilters.map((f) => {
              const count = all.filter((c) => subMatch(c, f.key)).length
              const on = f.key === activeSub
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setSub(f.key)
                    setPage(1)
                  }}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-caption font-semibold transition-colors ${
                    on
                      ? 'border-brand bg-brand-soft text-brand'
                      : 'border-line bg-white text-text-2 hover:border-brand hover:text-brand'
                  }`}
                >
                  {f.label}
                  <span className="tabular-nums opacity-70">{count}</span>
                </button>
              )
            })}
          </div>
        )}
        {error && !data ? (
          // D-02: đọc lỗi thì báo lỗi + Thử lại, không hiện như danh sách rỗng
          <LoadError variant="plain" onRetry={reload} retrying={loading} />
        ) : loading && !data ? (
          // U-39: khung chờ đúng hình dạng dòng kết nối, vệt sáng chạy qua
          <ListRowsSkeleton variant="connection" rows={4} />
        ) : paged.total === 0 ? (
          <EmptyState
            icon="link"
            title={empty.title}
            description={empty.description}
            action={
              tab === 'pending' && !query ? (
                <LinkButton href={isCompany ? '/products' : '/problems'} variant="accent">
                  {isCompany ? 'Khám phá sản phẩm' : 'Khám phá bài toán'}
                </LinkButton>
              ) : undefined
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
                onOpen={() => {
                  setOpenTab(undefined)
                  setOpenId(c.id)
                }}
              />
            )
          })
        )}
      </ListPanel>
      <ConnectionDetailModal
        connectionId={openId}
        initialTab={openTab}
        session={session}
        onClose={() => {
          setOpenId(null)
          setOpenTab(undefined)
        }}
      />
    </PageContainer>
  )
}
