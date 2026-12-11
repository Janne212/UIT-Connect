'use client'

import Link from 'next/link'
import { useState } from 'react'
import PageContainer from '@/components/shared/page-container/page-container'
import StatusBadge from '@/components/ui/badge/status-badge'
import Button from '@/components/ui/button/button'
import Checkbox from '@/components/ui/checkbox/checkbox'
import PostTable, { type Column } from '@/components/ui/data-table/post-table'
import TableRowActions from '@/components/ui/data-table/table-row-actions'
import EmptyState from '@/components/ui/empty-state/empty-state'
import ListPanel from '@/components/ui/list-panel/list-panel'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import ManagementStats from '@/components/ui/stats-grp/management'
import { useToast } from '@/components/ui/toast/toast'
import ReasonModal from '@/components/shared/reason-modal/reason-modal'
import SpamReports from './spam-reports'
import { approvePost, computeStats, getReviewStats, listReviewQueue, rejectPost, type PostRow } from '@/api/posts'
import { todayVN, addDaysISO } from '@/lib/time'
import { POST_REJECT_REASONS, POST_STATUS } from '@/constants/options'
import { useApi } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { formatDate, paginate } from '@/lib/format'

const PER_PAGE = 7
type Tab = 'all' | 'approved' | 'pending' | 'rejected'

/** Duyệt bài đăng của giảng viên (Figma: 16. Duyệt bài (GV) + 16. Cửa sổ từ chối bài đăng) - Luồng 16 */
export default function ReviewView() {
  const session = useRequiredSession()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('pending')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [rejecting, setRejecting] = useState<PostRow | null>(null)
  const [allowResubmit, setAllowResubmit] = useState(true)
  // S-08: đọc lỗi thì báo lỗi + Thử lại (trước đây hiện như "Không có bài đăng nào")
  const [attempt, setAttempt] = useState(0)
  const { data, loading, error } = useApi(() => listReviewQueue(query), [query, attempt])
  // D-15: bài đang được duyệt / từ chối (khóa thao tác, chỉ báo thành công khi server nhận)
  const [busy, setBusy] = useState<string[]>([])
  const perform = async (id: string, op: () => Promise<unknown>, success: string, tone?: 'info') => {
    setBusy((b) => [...b, id])
    try {
      await op()
      toast.show(success, tone)
      return true
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại', 'danger')
      return false
    } finally {
      setBusy((b) => b.filter((k) => k !== id))
    }
  }

  // T-03: số liệu đếm ở server (danh sách chỉ tải các bài chờ duyệt + một phần bài đã chốt gần đây)
  const server = useApi(() => getReviewStats(), [])
  const all = data ?? []
  const local = computeStats(all)
  const weekAgo = addDaysISO(todayVN(), -7)
  const stats = {
    ...local,
    pending: server.data?.pending ?? local.pending,
    rejected: server.data?.rejected ?? local.rejected,
    resubmitted: server.data?.resubmitted ?? local.resubmitted,
  }
  const approvedThisWeek =
    server.data?.approvedThisWeek ??
    all.filter((r) => r.status === 'approved' && (r.review.reviewedAt ?? '') >= weekAgo).length
  const filtered = all.filter((r) => tab === 'all' || r.status === tab)
  const paged = paginate(filtered, page, PER_PAGE)

  const approve = (r: PostRow) =>
    perform(r.id, () => approvePost(r.kind, r.id, session.userId), `Đã duyệt “${r.title}”.`)

  const columns: Column<PostRow>[] = [
    {
      key: 'title',
      header: 'Tiêu đề bài đăng',
      className: 'w-[44%]',
      render: (r) => (
        <div>
          <Link href={r.viewHref} className="font-semibold text-text hover:text-brand">
            {r.title}
          </Link>
          <p className="mt-0.5 text-caption text-text-3">
            {r.author} · gửi {formatDate(r.review.submittedAt)}
            {r.review.submitCount > 1 && (
              <span className="ml-1 font-semibold text-warning">· lần {r.review.submitCount}</span>
            )}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (r) => (
        <StatusBadge tone={POST_STATUS[r.status].tone} className="normal-case">
          {POST_STATUS[r.status].label}
        </StatusBadge>
      ),
    },
    { key: 'category', header: 'Phân loại', render: (r) => r.category },
    {
      key: 'deadline',
      header: 'Hạn nhận',
      render: (r) => (r.deadline && r.status !== 'rejected' ? formatDate(r.deadline) : '-'),
    },
    {
      key: 'more',
      header: 'Thêm',
      className: 'w-16 text-center',
      render: (r) => (
        <div className="flex justify-center">
          <TableRowActions
            items={[
              { key: 'view', label: 'Xem chi tiết', href: r.viewHref },
              ...(r.status !== 'approved'
                ? [
                    {
                      key: 'approve',
                      label: r.status === 'rejected' ? 'Duyệt lại' : 'Duyệt',
                      disabled: busy.includes(r.id),
                      onSelect: () => void approve(r),
                    },
                  ]
                : []),
              ...(r.status !== 'rejected'
                ? [
                    {
                      key: 'reject',
                      label: r.status === 'approved' ? 'Gỡ duyệt (từ chối)' : 'Từ chối',
                      danger: true,
                      disabled: busy.includes(r.id),
                      onSelect: () => {
                        setAllowResubmit(true)
                        setRejecting(r)
                      },
                    },
                  ]
                : []),
            ]}
          />
        </div>
      ),
    },
  ]

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader title="Duyệt bài đăng" />
      <SpamReports />
      <ManagementStats
        className="max-sm:hidden"
        // U-39: chưa có số liệu thì hiện khung chờ (trước hiện số 0 rồi nhảy)
        loading={(loading && !data) || (server.loading && !server.data)}
        items={[
          {
            value: stats.pending,
            label: 'Bài chờ duyệt',
            hint: `${stats.recent} bài mới trong tháng này`,
            tone: 'brand',
          },
          {
            value: approvedThisWeek,
            label: 'Đã duyệt tuần này',
            hint: 'Tính từ 7 ngày gần nhất',
            tone: 'success',
          },
          {
            value: stats.rejected,
            label: 'Đã từ chối',
            hint: 'Tác giả có thể sửa và gửi lại',
            tone: 'warning',
          },
          {
            value: stats.resubmitted,
            label: 'Yêu cầu duyệt lại',
            hint: 'Bài gửi lại sau khi chỉnh sửa',
            tone: 'neutral',
          },
        ]}
      />
      <ListPanel
        tabs={[
          { key: 'all', label: 'Tất cả' },
          { key: 'approved', label: 'Đã duyệt' },
          { key: 'pending', label: `Chờ duyệt${stats.pending ? ` (${stats.pending})` : ''}` },
          { key: 'rejected', label: 'Từ chối' },
        ]}
        activeTab={tab}
        onTabChange={(k) => {
          setTab(k as Tab)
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
              page={paged.page}
              totalPages={paged.totalPages}
              onPageChange={setPage}
              totalItems={paged.total}
              pageSize={PER_PAGE}
              itemLabel="bài đăng"
            />
          )
        }
      >
        {loading && !data ? (
          // U-39: giữ tiêu đề cột, các dòng là khung chờ có vệt sáng chạy qua
          <PostTable columns={columns} rows={[]} rowKey={(r) => r.id} loadingRows={5} />
        ) : error ? (
          <EmptyState
            icon="alert-circle"
            title="Chưa tải được danh sách bài đăng"
            description={error.message}
            action={
              <Button variant="outline" disabled={loading} onClick={() => setAttempt((n) => n + 1)}>
                {loading ? 'Đang tải…' : 'Thử lại'}
              </Button>
            }
          />
        ) : (
          <PostTable
            columns={columns}
            rows={paged.items}
            rowKey={(r) => `${r.kind}-${r.id}`}
            empty={
              <EmptyState
                icon="check-circle"
                title="Không có bài đăng nào"
                description="Mọi bài đăng trong mục này đã được xử lý."
              />
            }
          />
        )}
      </ListPanel>

      <ReasonModal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Từ chối bài đăng"
        infoRows={
          rejecting
            ? [
                { label: rejecting.kind === 'problem' ? 'Bài toán' : 'Sản phẩm', value: rejecting.title },
                { label: 'Người đề xuất', value: rejecting.author },
                { label: 'Ngày gửi', value: formatDate(rejecting.review.submittedAt) },
                { label: 'Lần gửi', value: String(rejecting.review.submitCount).padStart(2, '0') },
              ]
            : []
        }
        reasonLabel="Lý do từ chối"
        reasons={POST_REJECT_REASONS}
        noteLabel="Nhận xét và yêu cầu chỉnh sửa"
        requiredMessage="Phải nhập lý do thì mới từ chối được bài đăng"
        confirmLabel="Xác nhận từ chối"
        pending={!!rejecting && busy.includes(rejecting.id)}
        extra={
          <Checkbox
            checked={allowResubmit}
            onChange={(e) => setAllowResubmit(e.target.checked)}
            label="Cho phép tác giả chỉnh sửa và gửi duyệt lại."
          />
        }
        onSubmit={async (reason, note) => {
          if (!rejecting) return
          const r = rejecting
          const ok = await perform(
            r.id,
            () => rejectPost(r.kind, r.id, session.userId, reason, note, allowResubmit),
            'Đã từ chối bài đăng và gửi thông báo cho tác giả.',
            'info',
          )
          if (ok) setRejecting(null)
        }}
      />
    </PageContainer>
  )
}
