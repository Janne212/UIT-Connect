'use client'

import { useEffect, useState } from 'react'
import Avatar from '@/components/ui/avatar/avatar'
import Button from '@/components/ui/button/button'
import Checkbox from '@/components/ui/checkbox/checkbox'
import SearchInput from '@/components/ui/input/search'
import Modal from '@/components/ui/modal/modal'
import { getGroupSync } from '@/api/groups'
import { getStudentSync, searchStudents } from '@/api/users'
import { useApi } from '@/hooks/use-api'
import type { Student } from '@/types'

/**
 * Popup "Thêm thành viên nhóm" của form sản phẩm (Luồng 9).
 * Chọn thành viên đứng tên sản phẩm: thành viên sẵn có của nhóm + tìm sinh viên khác
 * (sinh viên ngoài nhóm sẽ được gửi lời mời vào nhóm khi đăng tải).
 */
export default function ProductMembersModal({
  open,
  onClose,
  groupId,
  ownerId,
  value,
  onChange,
}: {
  open: boolean
  onClose: () => void
  groupId: string
  ownerId: string
  value: string[]
  onChange: (ids: string[]) => void
}) {
  const [selected, setSelected] = useState<string[]>(value)
  const [query, setQuery] = useState('')
  useEffect(() => {
    if (open) {
      setSelected(value)
      setQuery('')
    }
  }, [open, value])

  const group = groupId ? getGroupSync(groupId) : null
  const memberIds = group ? group.members.map((m) => m.studentId) : [ownerId]
  const results = useApi(() => searchStudents(query, [...memberIds, ...selected]), [query, open])
  const extra = selected.filter((id) => !memberIds.includes(id))

  const toggle = (id: string) => {
    if (id === ownerId) return
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }

  const row = (s: Student | null, id: string, note?: string) => (
    <li
      key={id}
      className="flex items-center justify-between gap-3 border-b border-line-2 py-2.5 last:border-0"
    >
      <span className="flex items-center gap-3">
        <Avatar name={s?.name} size="md" />
        <span>
          <span className="block text-body font-medium text-text">{s?.name}</span>
          <span className="block text-caption text-text-3">{note ?? s?.email}</span>
        </span>
      </span>
      <Checkbox
        checked={selected.includes(id)}
        disabled={id === ownerId}
        onChange={() => toggle(id)}
        aria-label={`Chọn ${s?.name}`}
      />
    </li>
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Thêm thành viên nhóm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button
            onClick={() => {
              onChange(selected)
              onClose()
            }}
          >
            Xác nhận ({selected.length})
          </Button>
        </>
      }
    >
      <p className="mb-3 text-small text-text-2">
        Người tạo tự động là Trưởng nhóm. Chọn các thành viên cùng đứng tên sản phẩm.
      </p>
      <ul>
        {memberIds.map((id) =>
          row(getStudentSync(id), id, id === ownerId ? 'Trưởng nhóm (bạn)' : 'Thành viên nhóm'),
        )}
        {extra.map((id) => row(getStudentSync(id), id, 'Sẽ được mời vào nhóm'))}
      </ul>
      <div className="mt-4">
        <SearchInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm sinh viên khác theo tên hoặc email…"
        />
        {query.trim() && (
          <ul className="mt-2 rounded-control border border-line p-1.5">
            {(results.data ?? []).length === 0 ? (
              <li className="px-3 py-2 text-small text-text-3">Không tìm thấy sinh viên phù hợp.</li>
            ) : (
              results.data!.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      toggle(s.id)
                      setQuery('')
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-surface-2"
                  >
                    <Avatar name={s.name} size="sm" />
                    <span className="text-body text-text">
                      {s.name} <span className="text-caption text-text-3">· {s.email}</span>
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </Modal>
  )
}
