'use client'

import { useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LoadError from '@/components/ui/empty-state/load-error'
import GroupInviteItem from '@/components/ui/list-item/grp-invite'
import GroupListItem from '@/components/ui/list-item/grp'
import ListPanel from '@/components/ui/list-panel/grp'
import AddButton from '@/components/ui/button/add-button'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import ListRowsSkeleton from '@/components/ui/skeleton/list-rows'
import { useToast } from '@/components/ui/toast/toast'
import {
  acceptGroupInvite,
  createGroup,
  declineGroupInvite,
  isLeader,
  listGroupInvites,
  listMyGroups,
  isGroupNameTaken,
} from '@/api/groups'
import { getStudentSync } from '@/api/users'
import { useAction, useApi, useHydrated } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { matches, paginate, timeAgo } from '@/lib/format'
import GroupDetailModal from './group-detail-modal'

const PER_PAGE = 6

/** Trang Nhóm của sinh viên (Figma: 15. Nhóm - tab nhóm / tab lời mời / empty) */
export default function GroupsView() {
  const session = useRequiredSession()
  const hydrated = useHydrated()
  const router = useRouter()
  const params = useSearchParams()
  const toast = useToast()
  const tab = params.get('tab') === 'invites' ? 'invites' : 'mine'
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState({ name: '', description: '' })
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const mine = useApi(() => listMyGroups(session.userId), [session.userId])
  const invites = useApi(() => listGroupInvites(session.userId), [session.userId])
  const create = useAction(createGroup)
  // S-07: khóa lời mời đang xử lý (bấm hai lần không gửi hai yêu cầu) và báo lỗi bằng toast, không để lỗi văng ra
  const [busy, setBusy] = useState<string[]>([])
  const respond = async (groupId: string, groupName: string, accept: boolean) => {
    setBusy((b) => [...b, groupId])
    try {
      if (accept) await acceptGroupInvite(groupId, session.userId)
      else await declineGroupInvite(groupId, session.userId)
      toast.show(accept ? `Bạn đã tham gia ${groupName}.` : `Đã từ chối lời mời vào ${groupName}.`)
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại', 'danger')
    } finally {
      setBusy((b) => b.filter((id) => id !== groupId))
    }
  }

  const list = (tab === 'mine' ? mine.data : invites.data) ?? []
  const filtered = list.filter((g) => matches(query, g.name, g.description))
  const paged = paginate(filtered, page, PER_PAGE)

  const setTab = (t: string) => {
    router.replace(t === 'invites' ? '/groups?tab=invites' : '/groups', { scroll: false })
    setPage(1)
  }

  const submitCreate = async (e: FormEvent) => {
    e.preventDefault()
    const id = await create.run(session.userId, draft.name, draft.description)
    if (id) {
      toast.show(`Đã tạo nhóm “${draft.name.trim()}”. Bạn là Trưởng nhóm.`)
      setDraft({ name: '', description: '' })
      setCreating(false)
    }
  }

  const startCreate = () => {
    setTab('mine')
    setCreating(true)
  }

  const createRow = creating && tab === 'mine' && (
    <form
      onSubmit={submitCreate}
      className="flex flex-col gap-2 border-t border-line-2 px-5 py-4 sm:flex-row sm:items-center"
    >
      <div className="flex flex-1 flex-col gap-1">
        <input
          autoFocus
          value={draft.name}
          onChange={(e) => {
            create.setError(null) // U-45: sửa tên thì bỏ lỗi của lần gửi trước
            setDraft((d) => ({ ...d, name: e.target.value }))
          }}
          placeholder="Nhập tên nhóm"
          aria-label="Tên nhóm"
          className="bg-transparent font-heading text-subtitle font-bold text-ink outline-none placeholder:text-text-3"
        />
        <input
          value={draft.description}
          onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
          placeholder="Nhập mô tả"
          aria-label="Mô tả nhóm"
          className="bg-transparent text-body text-text outline-none placeholder:text-muted"
        />
        {isGroupNameTaken(draft.name) ? (
          <p className="text-caption text-danger">Tên nhóm đã tồn tại, vui lòng chọn tên khác.</p>
        ) : (
          create.error && <p className="text-caption text-danger">{create.error.message}</p>
        )}
      </div>
      <div className="flex gap-2">
        <Button
          size="xs"
          variant="ghost"
          onClick={() => {
            setCreating(false)
            create.setError(null)
          }}
        >
          Hủy
        </Button>
        {/* U-45: chưa nhập tên hoặc tên đã có thì không cho bấm (trước bấm được rồi mới báo lỗi) */}
        <Button
          size="xs"
          variant="outline"
          type="submit"
          disabled={create.pending || !draft.name.trim() || isGroupNameTaken(draft.name)}
        >
          Tạo nhóm
        </Button>
      </div>
    </form>
  )

  const current = tab === 'mine' ? mine : invites
  const loading = current.loading && list.length === 0

  if (!hydrated) return null

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader
        title="Nhóm"
        action={<AddButton onClick={startCreate} label="Tạo nhóm mới" variant="primary" />}
      />
      <ListPanel
        tabs={[
          { key: 'mine', label: 'Nhóm của tôi' },
          { key: 'invites', label: `Lời mời${invites.data?.length ? ` (${invites.data.length})` : ''}` },
        ]}
        activeTab={tab}
        onTabChange={setTab}
        search={query}
        onSearchChange={(v) => {
          setQuery(v)
          setPage(1)
        }}
        footer={
          filtered.length > 0 && (
            <Pagination
              page={paged.page}
              totalPages={paged.totalPages}
              onPageChange={setPage}
              totalItems={paged.total}
              pageSize={PER_PAGE}
              itemLabel="nhóm"
            />
          )
        }
      >
        {current.error && !current.data ? (
          // D-02: đọc lỗi thì báo lỗi + Thử lại, không hiện "Chưa có nhóm nào"
          <LoadError variant="plain" onRetry={current.reload} retrying={current.loading} />
        ) : loading ? (
          // U-39: khung chờ đúng hình dạng dòng nhóm, vệt sáng chạy qua
          <ListRowsSkeleton variant="group" rows={4} />
        ) : filtered.length === 0 && !creating ? (
          tab === 'mine' ? (
            <EmptyState
              icon="users"
              title={query ? 'Không tìm thấy nhóm' : 'Chưa có nhóm nào'}
              description="Bạn chưa tham gia hoặc tạo nhóm nghiên cứu nào. Hãy tạo nhóm mới hoặc tìm kiếm và tham gia nhóm hiện có để bắt đầu cộng tác."
              action={<AddButton onClick={startCreate} label="Tạo nhóm mới" variant="primary" />}
            />
          ) : (
            <EmptyState
              icon="inbox"
              title="Chưa có lời mời nào"
              description="Khi có trưởng nhóm mời bạn tham gia, lời mời sẽ hiện ở đây."
            />
          )
        ) : (
          <>
            {paged.items.map((g) =>
              tab === 'mine' ? (
                <GroupListItem
                  key={g.id}
                  name={g.name}
                  description={g.description}
                  isLeader={isLeader(g, session.userId)}
                  onOpen={() => setOpenGroup(g.id)}
                />
              ) : (
                <GroupInviteItem
                  key={g.id}
                  name={g.name}
                  description={g.description}
                  meta={(() => {
                    const inv = g.invites.find((i) => i.studentId === session.userId)
                    return inv
                      ? `${getStudentSync(inv.invitedBy)?.name ?? 'Trưởng nhóm'} mời bạn · ${timeAgo(inv.sentAt)}`
                      : undefined
                  })()}
                  actions={
                    <>
                      <Button
                        size="xs"
                        variant="danger-outline"
                        disabled={busy.includes(g.id)}
                        onClick={() => respond(g.id, g.name, false)}
                      >
                        Từ chối
                      </Button>
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={busy.includes(g.id)}
                        onClick={() => respond(g.id, g.name, true)}
                      >
                        Đồng ý
                      </Button>
                    </>
                  }
                />
              ),
            )}
          </>
        )}
        {createRow}
      </ListPanel>
      <GroupDetailModal groupId={openGroup} session={session} onClose={() => setOpenGroup(null)} />
    </PageContainer>
  )
}
