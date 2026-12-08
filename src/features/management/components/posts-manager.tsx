'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import LinkButton from '@/components/ui/button/link-button'
import StatusBadge from '@/components/ui/badge/status-badge'
import PostTable, { type Column } from '@/components/ui/data-table/post-table'
import TableRowActions from '@/components/ui/data-table/table-row-actions'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LoadError from '@/components/ui/empty-state/load-error'
import ListPanel from '@/components/ui/list-panel/list-panel'
import type { MenuItem } from '@/components/ui/menu/menu'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import Modal from '@/components/ui/modal/modal'
import AddButton from '@/components/ui/button/add-button'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import ManagementStats from '@/components/ui/stats-grp/management'
import { useToast } from '@/components/ui/toast/toast'
import { computeStats, listMyDeletedPosts, listMyPosts, type PostRow } from '@/api/posts'
import { deleteProblem, resubmitProblem, setProblemHidden } from '@/api/problems'
import { deleteProduct, resubmitProduct, setProductHidden } from '@/api/products'
import { POST_STATUS } from '@/constants/options'
import { useApi } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { formatDate, matches, paginate } from '@/lib/format'

const PER_PAGE = 7
type Tab = 'all' | 'approved' | 'pending' | 'rejected'

/**
 * Quản lý bài đăng (Figma: 17 SV, 18 DN) - Luồng 11, 12, 13, 14, 15.
 * Hành động trong nút ⋮ thay đổi theo trạng thái bài.
 */
export default function PostsManager() {
  const session = useRequiredSession()
  const router = useRouter()
  const toast = useToast()
  const isCompany = session.role === 'company'
  const [tab, setTab] = useState<Tab>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [toDelete, setToDelete] = useState<PostRow | null>(null)
  const [reasonOf, setReasonOf] = useState<PostRow | null>(null)
  const { data, loading, error, reload } = useApi(() => listMyPosts(session), [session.userId])
  // B-10: lịch sử bài đã xóa (chỉ chủ bài xem; chế độ dữ liệu mẫu không có)
  const deleted = useApi(() => listMyDeletedPosts(), [session.userId])

  const all = data ?? []
  const stats = computeStats(all)
  const filtered = all.filter((r) => (tab === 'all' || r.status === tab) && matches(query, r.title, r.id))
  const paged = paginate(filtered, page, PER_PAGE)

  const hide = (r: PostRow, hidden: boolean) =>
    r.kind === 'problem' ? setProblemHidden(r.id, hidden) : setProductHidden(r.id, hidden)
  const resubmit = (r: PostRow) => (r.kind === 'problem' ? resubmitProblem(r.id) : resubmitProduct(r.id))

  const actions = (r: PostRow): MenuItem[] => {
    const view = { key: 'view', label: 'Xem bài đăng', href: r.viewHref }
    const del = {
      key: 'del',
      label: r.status === 'pending' ? 'Xóa yêu cầu đăng' : 'Xóa bài đăng',
      danger: true,
      onSelect: () => setToDelete(r),
    }
    switch (r.status) {
      case 'pending':
        return [view, { key: 'edit', label: 'Chỉnh sửa', href: r.editHref }, del]
      case 'approved':
        return [
          view,
          { key: 'edit', label: 'Chỉnh sửa (gửi duyệt lại)', href: r.editHref },
          {
            key: 'hide',
            label: 'Ẩn bài đăng',
            onSelect: async () => {
              await hide(r, true)
              toast.show('Đã ẩn bài đăng khỏi danh sách công khai.', 'info')
            },
          },
          del,
        ]
      case 'hidden':
        return [
          view,
          {
            key: 'show',
            label: 'Hiển thị lại',
            onSelect: async () => {
              await hide(r, false)
              toast.show('Bài đăng đã hiển thị công khai trở lại.')
            },
          },
          del,
        ]
      case 'rejected':
        return [
          { key: 'reason', label: 'Xem lý do từ chối', onSelect: () => setReasonOf(r) },
          { key: 'edit', label: 'Chỉnh sửa & gửi lại', href: r.editHref },
          ...(r.review.allowResubmit !== false
            ? [
                {
                  key: 'resubmit',
                  label: 'Gửi duyệt lại',
                  onSelect: async () => {
                    await resubmit(r)
                    toast.show('Đã gửi bài đăng để giảng viên duyệt lại.')
                  },
                },
              ]
            : []),
          del,
        ]
    }
  }

  const columns: Column<PostRow>[] = [
    {
      key: 'title',
      header: isCompany ? 'Tiêu đề bài toán' : 'Tiêu đề bài đăng',
      className: 'w-[46%]',
      render: (r) => <span className="font-semibold text-text">{r.title}</span>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (r) => (
        <StatusBadge tone={POST_STATUS[r.status].tone} className="h-6 normal-case">
          {POST_STATUS[r.status].label}
        </StatusBadge>
      ),
    },
    isCompany
      ? {
          key: 'proposals',
          header: 'Số đề xuất',
          render: (r) => (r.status === 'rejected' ? '—' : r.proposals),
        }
      : { key: 'category', header: 'Phân loại', render: (r) => r.category },
    isCompany
      ? {
          key: 'deadline',
          header: 'Hạn nhận',
          render: (r) => (r.status === 'rejected' ? '—' : formatDate(r.deadline)),
        }
      : {
          key: 'proposals',
          header: 'Số đề xuất',
          render: (r) => (r.status === 'rejected' ? '—' : r.proposals),
        },
    {
      key: 'more',
      header: 'Thêm',
      className: 'w-16 text-center',
      render: (r) => (
        <div onClick={(e) => e.stopPropagation()} className="flex justify-center">
          <TableRowActions items={actions(r)} />
        </div>
      ),
    },
  ]

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader
        title="Quản lý bài đăng"
        action={
          <AddButton
            href={isCompany ? '/forms/problem' : '/forms/product'}
            label={isCompany ? 'Thêm bài toán mới' : 'Thêm sản phẩm mới'}
          />
        }
      />
      <ManagementStats
        className="max-sm:hidden"
        items={[
          {
            value: stats.total,
            label: 'Tổng bài đăng',
            hint: `${stats.recent} bài mới trong tháng này`,
            tone: 'brand',
          },
          { value: stats.approved, label: 'Đang hiển thị', hint: 'Đã duyệt và công khai', tone: 'success' },
          {
            value: stats.pending,
            label: 'Chờ duyệt',
            hint: 'Giảng viên sẽ duyệt trong 48 giờ',
            tone: 'warning',
          },
          {
            value: stats.hidden,
            label: 'Đã ẩn',
            hint: 'Có thể hiển thị lại bất cứ lúc nào',
            tone: 'neutral',
          },
        ]}
      />
      <ListPanel
        tabs={[
          { key: 'all', label: 'Tất cả' },
          { key: 'approved', label: 'Đã duyệt' },
          { key: 'pending', label: 'Chờ duyệt' },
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
        {error && !data ? (
          // D-02: đọc lỗi thì báo lỗi + Thử lại, không hiện "Chưa có bài đăng nào"
          <LoadError variant="plain" onRetry={reload} retrying={loading} />
        ) : loading && !data ? (
          <div className="h-60 animate-pulse bg-surface-2/50" />
        ) : (
          <PostTable
            columns={columns}
            rows={paged.items}
            rowKey={(r) => `${r.kind}-${r.id}`}
            onRowClick={(r) => router.push(r.viewHref)}
            empty={
              <EmptyState
                icon="file"
                title={query ? 'Không tìm thấy bài đăng' : 'Chưa có bài đăng nào'}
                description={
                  isCompany
                    ? 'Đăng bài toán đầu tiên để kết nối với sinh viên UIT.'
                    : 'Đăng dự án, sản phẩm hoặc bài báo khoa học để doanh nghiệp tìm thấy bạn.'
                }
              />
            }
          />
        )}
      </ListPanel>

      {!!deleted.data?.length && (
        <details className="rounded-card border border-line bg-white px-5 py-4">
          <summary className="cursor-pointer text-body font-semibold text-text">
            Bài đã xóa ({deleted.data.length})
          </summary>
          <ul className="mt-3 divide-y divide-line">
            {deleted.data.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-caption">
                <span className="text-text-2">
                  <span className="font-semibold text-text-3">{d.code}</span> · {d.title}
                </span>
                <span className="text-text-3">Đã xóa {formatDate(d.deletedAt)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Xóa bài đăng"
        message="Bạn có chắc muốn xóa bài đăng không?"
        confirmLabel="Xóa"
        onConfirm={async () => {
          if (!toDelete) return
          await (toDelete.kind === 'problem' ? deleteProblem(toDelete.id) : deleteProduct(toDelete.id))
          setToDelete(null)
          toast.show('Đã xóa bài đăng.', 'info')
        }}
      />
      <Modal open={!!reasonOf} onClose={() => setReasonOf(null)} title="Lý do từ chối" size="md">
        {reasonOf && (
          <div className="flex flex-col gap-3 text-body">
            <p className="font-semibold text-text">{reasonOf.title}</p>
            <p className="rounded-control bg-danger-soft px-4 py-3 text-danger">
              {reasonOf.review.rejectReason}
            </p>
            {reasonOf.review.rejectNote && <p className="text-text-2">{reasonOf.review.rejectNote}</p>}
            <p className="text-caption text-text-3">
              Từ chối ngày {formatDate(reasonOf.review.reviewedAt)} · Lần gửi{' '}
              {String(reasonOf.review.submitCount).padStart(2, '0')}
            </p>
            <div className="mt-2 flex justify-end">
              <LinkButton href={reasonOf.editHref}>Chỉnh sửa & gửi lại</LinkButton>
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  )
}
