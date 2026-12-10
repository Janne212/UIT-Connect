'use client'

import { useEffect, useState } from 'react'
import Button from '@/components/ui/button/button'
import Modal from '@/components/ui/modal/modal'
import RadioCard from '@/components/ui/radio-card/radio-card'
import { useToast } from '@/components/ui/toast/toast'
import { createProblemConnection } from '@/api/connections'
import { isLeader, listMyGroupsSync } from '@/api/groups'
import { useAction } from '@/hooks/use-api'
import type { Session } from '@/types'

export interface ConnectProblemModalProps {
  open: boolean
  onClose: () => void
  problemId: string
  session: Session
}

/**
 * Popup "Chọn tư cách kết nối" (Figma: Popup tạo kết nối (sinh viên)) - Luồng 4.
 * Kết nối theo nhóm: chỉ Trưởng nhóm được đại diện nhóm gửi yêu cầu.
 */
export default function ConnectProblemModal({ open, onClose, problemId, session }: ConnectProblemModalProps) {
  const toast = useToast()
  const groups = listMyGroupsSync(session.userId)
  const leaderGroups = groups.filter((g) => isLeader(g, session.userId))
  const [mode, setMode] = useState<'individual' | 'group'>(leaderGroups.length ? 'group' : 'individual')
  const [groupId, setGroupId] = useState(leaderGroups[0]?.id ?? '')
  const action = useAction(createProblemConnection)

  // U-45: mỗi lần mở popup chọn lại mặc định theo nhóm hiện có (trước chỉ tính một lần lúc trang tải, chế độ Supabase
  // danh sách nhóm có thể chưa nạp) và xóa lỗi của lần gửi trước
  useEffect(() => {
    if (!open) return
    setMode(leaderGroups.length ? 'group' : 'individual')
    setGroupId(leaderGroups[0]?.id ?? '')
    action.setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const submit = async () => {
    const id = await action.run(problemId, session, { mode, groupId: mode === 'group' ? groupId : undefined })
    if (id) {
      onClose()
      toast.show(
        <>
          <strong className="block font-semibold">Yêu cầu kết nối đã được gửi.</strong>
          Bạn sẽ nhận được thông báo khi có phản hồi.
        </>,
      )
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Chọn tư cách kết nối"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} className="min-w-[90px]">
            Hủy
          </Button>
          <Button
            variant="accent"
            onClick={submit}
            disabled={action.pending || (mode === 'group' && !groupId)}
          >
            {action.pending ? 'Đang gửi…' : 'Gửi yêu cầu kết nối'}
          </Button>
        </>
      }
    >
      <fieldset>
        <legend className="mb-2 text-body font-semibold text-text">Hình thức kết nối</legend>
        <div className="flex flex-col gap-3">
          <RadioCard
            name="mode"
            value="individual"
            checked={mode === 'individual'}
            onChange={() => setMode('individual')}
            title="Kết nối cá nhân"
            description="Sử dụng hồ sơ cá nhân của bạn để kết nối."
          />
          <RadioCard
            name="mode"
            value="group"
            checked={mode === 'group'}
            onChange={() => setMode('group')}
            title="Kết nối theo nhóm"
            description="Đại diện một nhóm của bạn để kết nối."
          />
        </div>
      </fieldset>

      {mode === 'group' && (
        <fieldset className="mt-5">
          <legend className="text-body font-semibold text-text">Chọn nhóm kết nối</legend>
          <p className="mb-2 text-small text-text-3">
            Bạn đang tham gia {groups.length} nhóm. Chọn 1 nhóm bạn là Trưởng nhóm để tiếp tục.
          </p>
          {groups.length === 0 ? (
            <p className="rounded-control bg-surface px-4 py-3 text-small text-text-2">
              Bạn chưa tham gia nhóm nào. Hãy tạo nhóm ở trang Nhóm hoặc chọn kết nối cá nhân.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {groups.map((g) => {
                const leader = isLeader(g, session.userId)
                return (
                  <div key={g.id} title={leader ? undefined : 'Chỉ Trưởng nhóm được đại diện nhóm'}>
                    <RadioCard
                      name="group"
                      value={g.id}
                      checked={groupId === g.id}
                      // U-45: trước chỉ chặn chuột (pointer-events-none), bàn phím vẫn chọn được nhóm mình không làm trưởng
                      disabled={!leader}
                      onChange={setGroupId}
                      title={g.name}
                      description={`${g.members.length} thành viên · ${leader ? 'Nhóm trưởng' : 'Thành viên'}`}
                    />
                  </div>
                )
              })}
            </div>
          )}
        </fieldset>
      )}
      {action.error && <p className="mt-4 text-caption text-danger">{action.error.message}</p>}
    </Modal>
  )
}
