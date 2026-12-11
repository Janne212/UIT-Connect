'use client'

import { useEffect, useState, type FormEvent } from 'react'
import PageContainer from '@/components/shared/page-container/page-container'
import StatusBadge from '@/components/ui/badge/status-badge'
import Button from '@/components/ui/button/button'
import PostTable, { type Column } from '@/components/ui/data-table/post-table'
import TableRowActions from '@/components/ui/data-table/table-row-actions'
import EmptyState from '@/components/ui/empty-state/empty-state'
import FormField from '@/components/ui/formfield/formfield'
import Select from '@/components/ui/input/select'
import TextInput from '@/components/ui/input/text'
import ListPanel from '@/components/ui/list-panel/list-panel'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import Modal from '@/components/ui/modal/modal'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import { useToast } from '@/components/ui/toast/toast'
import { listAccounts, updateAccount } from '@/api/admin'
import { ROLE_LABEL } from '@/constants/roles'
import { useApi } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { formatDate } from '@/lib/format'
import type { AdminAccount, AdminAccountPatch, AdminAccountStatus, Role } from '@/types'

type Tab = '' | AdminAccountStatus

const ROLE_FILTER = [
  { value: '', label: 'Tất cả vai trò' },
  ...(['student', 'company', 'lecturer', 'admin'] as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] })),
]

/** Vai trò admin đổi được (tài khoản doanh nghiệp gắn với hồ sơ doanh nghiệp nên không đổi qua lại) */
const CHANGEABLE_ROLES = (['student', 'lecturer', 'admin'] as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }))

function statusOf(a: AdminAccount): { label: string; tone: 'success' | 'danger' | 'warning' } {
  if (!a.active) return { label: 'Đã khóa', tone: 'danger' }
  if (a.pending) return { label: 'Chưa hoàn tất đăng ký', tone: 'warning' }
  return { label: 'Đang hoạt động', tone: 'success' }
}

/**
 * L-13: trang Quản trị tài khoản của admin (Figma chưa có: dựng theo kiểu trang Duyệt bài đăng).
 * Tìm, lọc tài khoản; khóa / mở khóa; đổi vai trò sinh viên / giảng viên / admin; sửa MSSV (L-22).
 * Database là chốt chặn (RPC admin_update_account); ở đây chỉ ẩn thao tác không hợp lệ và báo lỗi từ server.
 */
export default function AdminAccountsView() {
  const session = useRequiredSession()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('')
  const [role, setRole] = useState<Role | ''>('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useApi(
    () => listAccounts({ query, role, status: tab, page }),
    [query, role, tab, page],
    { resetOnChange: true },
  )
  // Ô tìm kiếm: lọc sau khi ngừng gõ một chút (không gọi server theo từng phím)
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search)
      setPage(1)
    }, 350)
    return () => clearTimeout(t)
  }, [search])
  // Trang vượt quá số trang (vừa khóa / đổi vai trò làm danh sách ngắn lại): lùi về trang cuối
  useEffect(() => {
    if (!data) return
    const last = Math.max(1, Math.ceil(data.total / data.pageSize))
    if (page > last) setPage(last)
  }, [data, page])

  // D-15: tài khoản đang được xử lý (khóa thao tác, chỉ báo thành công khi server nhận)
  const [busy, setBusy] = useState<string[]>([])
  const perform = async (a: AdminAccount, patch: AdminAccountPatch, success: string) => {
    setBusy((b) => [...b, a.id])
    try {
      await updateAccount(session, a.id, patch)
      toast.show(success)
      return true
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại', 'danger')
      return false
    } finally {
      setBusy((b) => b.filter((k) => k !== a.id))
    }
  }

  const [locking, setLocking] = useState<AdminAccount | null>(null)
  const [editing, setEditing] = useState<AdminAccount | null>(null)
  const [draft, setDraft] = useState<{ role: Role; studentCode: string }>({ role: 'student', studentCode: '' })
  const [draftError, setDraftError] = useState('')

  const openEdit = (a: AdminAccount) => {
    setEditing(a)
    setDraft({ role: a.role, studentCode: a.studentCode })
    setDraftError('')
  }

  const saveEdit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    const code = draft.studentCode.trim()
    if (draft.role === 'student' && code && !/^[0-9]{6,12}$/.test(code)) return setDraftError('MSSV gồm 6-12 chữ số.')
    const patch: AdminAccountPatch = {}
    if (draft.role !== editing.role) patch.role = draft.role
    if (draft.role === 'student' && code !== editing.studentCode) patch.studentCode = code
    if (!Object.keys(patch).length) return setEditing(null)
    if (await perform(editing, patch, `Đã cập nhật tài khoản ${editing.email}.`)) setEditing(null)
  }

  const isMe = (a: AdminAccount) => a.id === session.userId

  const columns: Column<AdminAccount>[] = [
    {
      key: 'name',
      header: 'Tài khoản',
      className: 'w-[34%]',
      render: (a) => (
        <div>
          <p className="font-semibold text-text">
            {a.name}
            {isMe(a) && <span className="ml-1 text-caption font-normal text-text-3">(bạn)</span>}
          </p>
          <p className="mt-0.5 text-caption break-all text-text-3">{a.email}</p>
        </div>
      ),
    },
    { key: 'role', header: 'Vai trò', render: (a) => ROLE_LABEL[a.role] },
    {
      key: 'detail',
      header: 'Thông tin',
      render: (a) => (
        <div>
          <p>{a.detail || '-'}</p>
          {a.role === 'student' && (
            <p className="mt-0.5 text-caption text-text-3">MSSV: {a.studentCode || 'chưa có'}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (a) => (
        <StatusBadge tone={statusOf(a).tone} className="normal-case">
          {statusOf(a).label}
        </StatusBadge>
      ),
    },
    { key: 'created', header: 'Ngày tạo', render: (a) => formatDate(a.createdAt) },
    {
      key: 'more',
      header: 'Thêm',
      className: 'w-16 text-center',
      render: (a) =>
        isMe(a) ? (
          <span className="text-caption text-text-3">-</span>
        ) : (
          <div className="flex justify-center">
            <TableRowActions
              items={[
                ...(a.role !== 'company' && !a.pending
                  ? [
                      {
                        key: 'edit',
                        label: a.role === 'student' ? 'Đổi vai trò / sửa MSSV' : 'Đổi vai trò',
                        disabled: busy.includes(a.id),
                        onSelect: () => openEdit(a),
                      },
                    ]
                  : []),
                a.active
                  ? {
                      key: 'lock',
                      label: 'Khóa tài khoản',
                      danger: true,
                      disabled: busy.includes(a.id),
                      onSelect: () => setLocking(a),
                    }
                  : {
                      key: 'unlock',
                      label: 'Mở khóa',
                      disabled: busy.includes(a.id),
                      onSelect: () => void perform(a, { active: true }, `Đã mở khóa ${a.email}.`),
                    },
              ]}
            />
          </div>
        ),
    },
  ]

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader title="Quản trị tài khoản" />
      <ListPanel
        tabs={[
          { key: '', label: 'Tất cả' },
          { key: 'active', label: 'Đang hoạt động' },
          { key: 'locked', label: 'Đã khóa' },
          { key: 'pending', label: 'Chưa hoàn tất đăng ký' },
        ]}
        activeTab={tab}
        onTabChange={(k) => {
          setTab(k as Tab)
          setPage(1)
        }}
        toolbar={
          <Select
            aria-label="Lọc theo vai trò"
            inputSize="sm"
            className="w-44"
            options={ROLE_FILTER}
            value={role}
            onChange={(e) => {
              setRole(e.target.value as Role | '')
              setPage(1)
            }}
          />
        }
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm tên, email, MSSV hoặc doanh nghiệp..."
        footer={
          data && data.total > 0 && (
            <Pagination
              page={page}
              totalPages={Math.max(1, Math.ceil(data.total / data.pageSize))}
              onPageChange={setPage}
              totalItems={data.total}
              pageSize={data.pageSize}
              itemLabel="tài khoản"
            />
          )
        }
      >
        {loading && !data ? (
          <div className="h-60 animate-pulse bg-surface-2/50" />
        ) : error ? (
          <EmptyState
            icon="alert-circle"
            title="Không tải được danh sách tài khoản"
            description={error.message}
            action={
              <Button variant="outline" disabled={loading} onClick={reload}>
                {loading ? 'Đang tải…' : 'Thử lại'}
              </Button>
            }
          />
        ) : (
          <PostTable
            columns={columns}
            rows={data?.items ?? []}
            rowKey={(a) => a.id}
            empty={<EmptyState icon="users" title="Không có tài khoản nào" description="Thử đổi bộ lọc hoặc từ khóa tìm kiếm." />}
          />
        )}
      </ListPanel>

      <ConfirmDialog
        open={!!locking}
        onClose={() => setLocking(null)}
        title="Khóa tài khoản"
        message={
          locking
            ? `Khóa ${locking.email}? Người dùng sẽ không đăng nhập và thao tác được nữa cho tới khi được mở khóa.`
            : ''
        }
        confirmLabel="Khóa"
        loading={!!locking && busy.includes(locking.id)}
        onConfirm={async () => {
          if (!locking) return
          if (await perform(locking, { active: false }, `Đã khóa ${locking.email}.`)) setLocking(null)
        }}
      />

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        size="md"
        title={editing ? `Tài khoản ${editing.email}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Hủy
            </Button>
            <Button type="submit" form="admin-account-form" disabled={!!editing && busy.includes(editing.id)}>
              {editing && busy.includes(editing.id) ? 'Đang lưu…' : 'Lưu'}
            </Button>
          </>
        }
      >
        <form id="admin-account-form" onSubmit={saveEdit} noValidate className="flex flex-col gap-4">
          <FormField
            label="Vai trò"
            htmlFor="admin-role"
            hint="Sinh viên còn ở trong nhóm hoặc còn kết nối đang mở thì chưa đổi được vai trò."
          >
            <Select
              id="admin-role"
              options={CHANGEABLE_ROLES}
              value={draft.role}
              onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value as Role }))}
            />
          </FormField>
          {draft.role === 'student' && (
            <FormField
              label="MSSV"
              htmlFor="admin-code"
              hint="6-12 chữ số; để trống nếu chưa có."
              error={draftError || undefined}
            >
              <TextInput
                id="admin-code"
                inputMode="numeric"
                value={draft.studentCode}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, studentCode: e.target.value }))
                  setDraftError('')
                }}
                invalid={!!draftError}
                placeholder="24521981"
              />
            </FormField>
          )}
        </form>
      </Modal>
    </PageContainer>
  )
}
