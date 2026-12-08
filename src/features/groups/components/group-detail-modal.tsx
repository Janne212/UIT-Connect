'use client'

import Link from 'next/link'
import { useState } from 'react'
import Avatar from '@/components/ui/avatar/avatar'
import StatusBadge from '@/components/ui/badge/status-badge'
import Button from '@/components/ui/button/button'
import Icon from '@/components/ui/icon/icon'
import SearchInput from '@/components/ui/input/search'
import Menu from '@/components/ui/menu/menu'
import Modal from '@/components/ui/modal/modal'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import TabBar from '@/components/ui/tabbar/tabbar'
import { useToast } from '@/components/ui/toast/toast'
import {
  attachProductToGroup,
  getGroupSync,
  inviteToGroup,
  isLeader,
  leaveGroup,
  listAttachableProducts,
  revokeGroupInvite,
} from '@/api/groups'
import { searchStudents, getStudentSync } from '@/api/users'
import { read } from '@/api/mock/db'
import { PRODUCT_KIND_LABEL } from '@/constants/options'
import { useApi, useDbVersion } from '@/hooks/use-api'
import { matches, timeAgo } from '@/lib/format'
import type { Session } from '@/types'

type Tab = 'members' | 'invite' | 'products'

/** Popup chi tiết nhóm (Figma: 6, 7, 8. Cửa sổ chi tiết nhóm - Thành viên / Mời tham gia / Sản phẩm) */
export default function GroupDetailModal({
  groupId,
  session,
  onClose,
}: {
  groupId: string | null
  session: Session
  onClose: () => void
}) {
  useDbVersion()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('members')
  const [query, setQuery] = useState('')
  const [confirmLeave, setConfirmLeave] = useState(false)
  const group = groupId ? getGroupSync(groupId) : null
  const leader = group ? isLeader(group, session.userId) : false
  const candidates = useApi(
    () =>
      group && tab === 'invite'
        ? searchStudents(query, [
            ...group.members.map((m) => m.studentId),
            ...group.invites.map((i) => i.studentId),
          ])
        : Promise.resolve([]),
    [query, tab, group?.members.length, group?.invites.length],
  )
  const attachable = useApi(
    () => (group && tab === 'products' ? listAttachableProducts(group.id) : Promise.resolve([])),
    [tab, group?.id],
  )
  // S-07: khóa đúng nút đang gửi (bấm hai lần không gửi hai yêu cầu) và báo lỗi bằng toast, không để lỗi văng ra
  const [busy, setBusy] = useState<string[]>([])
  const perform = async (key: string, op: () => Promise<unknown>, success: string) => {
    setBusy((b) => [...b, key])
    try {
      await op()
      toast.show(success)
      return true
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại', 'danger')
      return false
    } finally {
      setBusy((b) => b.filter((k) => k !== key))
    }
  }

  if (!group) return null
  const groupProducts = read().products.filter((p) => p.groupId === group.id)
  // T-08: đường dẫn mời theo địa chỉ trang đang chạy (local / production)
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const inviteLink = `${origin}/groups/join?code=${group.inviteCode}`

  const changeTab = (t: string) => {
    setTab(t as Tab)
    setQuery('')
  }

  return (
    <Modal
      open={!!groupId}
      onClose={onClose}
      title="Chi tiết nhóm"
      size="lg"
      fixedHeight
      bodyClassName="!px-0 !pb-0"
    >
      <div className="flex items-start gap-3.5 px-4 pt-1 sm:px-5">
        <span className="grid size-14 shrink-0 place-items-center rounded-card border border-brand-soft bg-brand-softer text-brand">
          <Icon name="bot" size={26} strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-heading font-bold text-ink">{group.name}</p>
          <p className="text-body text-text-2">{group.type}</p>
          <p className="text-body font-medium text-brand">{group.members.length} thành viên</p>
        </div>
        <Menu
          items={[
            { key: 'profile', label: 'Xem hồ sơ nhóm', href: `/groups/${group.id}` },
            {
              key: 'leave',
              label: 'Rời nhóm',
              danger: true,
              disabled: leader && group.members.length > 1,
              onSelect: () => setConfirmLeave(true),
            },
          ]}
        />
      </div>
      <div className="mt-3 border-b border-line px-4 sm:px-5">
        <TabBar
          variant="underline"
          className="border-0"
          activeKey={tab}
          onChange={changeTab}
          items={[
            { key: 'members', label: 'Thành viên' },
            { key: 'invite', label: 'Mời tham gia' },
            { key: 'products', label: 'Sản phẩm' },
          ]}
        />
      </div>

      <div className="px-4 py-4 sm:px-5">
        <SearchInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            tab === 'products'
              ? 'Tìm kiếm sản phẩm, bài báo hoặc dự án...'
              : 'Tìm kiếm thành viên, email hoặc MSSV để mời...'
          }
        />

        {tab === 'members' && (
          <table className="mt-4 w-full text-left">
            <thead>
              <tr className="border-b border-line-2 text-small text-text-3">
                <th className="py-3 font-medium">Thành viên</th>
                <th className="py-3 font-medium">Vai trò</th>
                <th className="py-3 text-right font-medium">Tham gia</th>
              </tr>
            </thead>
            <tbody>
              {group.members
                .map((m) => ({ m, s: getStudentSync(m.studentId) }))
                .filter(({ s }) => matches(query, s?.name, s?.email))
                .map(({ m, s }) => (
                  <tr key={m.studentId} className="border-b border-line-2 last:border-0">
                    <td className="py-3">
                      <Link
                        href={`/profiles/student/${m.studentId}`}
                        className="flex items-center gap-3 hover:opacity-80"
                      >
                        <Avatar name={s?.name} size="md" />
                        <span>
                          <span className="block text-body font-medium text-text">{s?.name}</span>
                          <span className="block text-micro font-bold text-brand uppercase">Sinh viên</span>
                        </span>
                      </Link>
                    </td>
                    <td className="py-3">
                      <StatusBadge tone={m.role === 'leader' ? 'success' : 'info'} className="normal-case">
                        {m.role === 'leader' ? 'Trưởng nhóm' : 'Thành viên'}
                      </StatusBadge>
                    </td>
                    <td className="py-3 pl-2 text-right text-caption whitespace-nowrap text-text-3">
                      {timeAgo(m.joinedAt)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}

        {tab === 'invite' && (
          <div className="mt-4 flex flex-col gap-5">
            {query.trim() && (
              <ul className="flex flex-col gap-1 rounded-control border border-line p-1.5">
                {(candidates.data ?? []).length === 0 ? (
                  <li className="px-3 py-2 text-small text-text-3">Không tìm thấy sinh viên phù hợp.</li>
                ) : (
                  candidates.data!.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 rounded-lg px-3 py-2">
                      <span className="flex items-center gap-3">
                        <Avatar name={s.name} size="sm" />
                        <span className="text-body text-text">
                          {s.name} <span className="text-caption text-text-3">· {s.email}</span>
                        </span>
                      </span>
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={!leader || busy.includes(`invite:${s.id}`)}
                        onClick={async () => {
                          const ok = await perform(
                            `invite:${s.id}`,
                            () => inviteToGroup(group.id, s.id, session.userId),
                            `Đã gửi lời mời tới ${s.name}.`,
                          )
                          if (ok) setQuery('')
                        }}
                      >
                        Mời
                      </Button>
                    </li>
                  ))
                )}
              </ul>
            )}
            {!leader && (
              <p className="rounded-control bg-surface px-4 py-2.5 text-small text-text-2">
                Chỉ Trưởng nhóm được mời thành viên mới.
              </p>
            )}
            <div>
              <p className="mb-2 text-body font-semibold text-text">Liên kết</p>
              <div className="flex items-center gap-2 rounded-control border border-line bg-surface-2 py-1.5 pr-1.5 pl-4">
                <span className="min-w-0 flex-1 truncate text-small text-text-2">{inviteLink}</span>
                <Button
                  size="xs"
                  variant="ghost"
                  leftIcon={<Icon name="copy" size={14} />}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(inviteLink)
                      toast.show('Đã sao chép liên kết mời.')
                    } catch {
                      toast.show('Trình duyệt không cho phép sao chép.', 'danger')
                    }
                  }}
                >
                  Sao chép
                </Button>
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-body font-semibold text-text">
                  Lời mời đang chờ phản hồi{' '}
                  <span className="ml-1 rounded-pill bg-brand-soft px-2 py-0.5 text-caption text-brand">
                    {group.invites.length}
                  </span>
                </p>
                <span className="text-caption text-text-3">Hết hạn sau 7 ngày</span>
              </div>
              {group.invites.length === 0 ? (
                <p className="text-small text-text-3">Chưa có lời mời nào.</p>
              ) : (
                <ul className="flex flex-col">
                  {group.invites.map((inv) => {
                    const s = getStudentSync(inv.studentId)
                    return (
                      <li
                        key={inv.studentId}
                        className="flex items-center justify-between gap-3 border-b border-line-2 py-3 last:border-0"
                      >
                        <span className="flex items-center gap-3">
                          <Avatar name={s?.name} size="md" />
                          <span>
                            <span className="block text-body font-medium text-text">{s?.name}</span>
                            <span className="block text-caption text-text-3">
                              Đã gửi: {timeAgo(inv.sentAt)}
                            </span>
                          </span>
                        </span>
                        {leader && (
                          <Button
                            size="xs"
                            variant="danger-outline"
                            disabled={busy.includes(`revoke:${inv.studentId}`)}
                            onClick={() =>
                              perform(
                                `revoke:${inv.studentId}`,
                                () => revokeGroupInvite(group.id, inv.studentId),
                                `Đã thu hồi lời mời gửi tới ${s?.name ?? 'sinh viên'}.`,
                              )
                            }
                          >
                            Thu hồi
                          </Button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        )}

        {tab === 'products' && (
          <table className="mt-4 w-full text-left">
            <thead>
              <tr className="border-b border-line-2 text-small text-text-3">
                <th className="py-3 font-medium">Sản phẩm</th>
                <th className="py-3 font-medium">Loại</th>
                <th className="py-3" />
              </tr>
            </thead>
            <tbody>
              {[
                ...groupProducts.map((p) => ({ p, attached: true })),
                ...(attachable.data ?? []).map((p) => ({ p, attached: false })),
              ]
                .filter(({ p }) => matches(query, p.title))
                .map(({ p, attached }) => (
                  <tr key={p.id} className="border-b border-line-2 last:border-0">
                    <td className="py-3 pr-4">
                      <Link
                        href={`/products/${p.id}`}
                        className="text-body font-medium text-text hover:text-brand"
                      >
                        {p.title}
                      </Link>
                    </td>
                    <td className="py-3">
                      <StatusBadge tone="info">{PRODUCT_KIND_LABEL[p.kind]}</StatusBadge>
                    </td>
                    <td className="py-3 text-right">
                      {attached ? (
                        <span className="text-caption text-success">Đã thuộc nhóm</span>
                      ) : (
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={!leader || busy.includes(`attach:${p.id}`)}
                          onClick={() =>
                            perform(
                              `attach:${p.id}`,
                              () => attachProductToGroup(group.id, p.id),
                              'Đã thêm sản phẩm vào nhóm.',
                            )
                          }
                        >
                          Thêm
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        title="Rời nhóm"
        message={`Bạn có chắc muốn rời ${group.name}?`}
        confirmLabel="Rời nhóm"
        loading={busy.includes('leave')}
        onConfirm={async () => {
          // không dùng useAction: .error đọc ngay sau await là giá trị của lần vẽ trước nên lần lỗi đầu không được báo
          const ok = await perform(
            'leave',
            () => leaveGroup(group.id, session.userId),
            `Bạn đã rời ${group.name}.`,
          )
          setConfirmLeave(false)
          if (ok) onClose()
        }}
      />
    </Modal>
  )
}
