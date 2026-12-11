'use client'

import { useState } from 'react'
import Button from '@/components/ui/button/button'
import FormField from '@/components/ui/formfield/formfield'
import Select from '@/components/ui/input/select'
import Textarea from '@/components/ui/input/textarea'
import Modal from '@/components/ui/modal/modal'
import { useToast } from '@/components/ui/toast/toast'
import { listBusyMembers, respondToConnection, studentPartyName } from '@/api/connections'
import { getGroupSync } from '@/api/groups'
import { getCompanySync, getStudentSync } from '@/api/users'
import { read } from '@/api/mock/db'
import { CONNECTION_REJECT_REASONS } from '@/constants/options'
import { useAction, useApi } from '@/hooks/use-api'
import type { Connection, Session } from '@/types'
import { acceptMailTemplate, rejectMailTemplate, teamInfoTemplate } from '../mail-templates'
import { BusyNotice, joinNames } from './connection-helpers'
import { fieldError, generalError, showSendResult } from './mail-result'

export interface RespondInvitationProps {
  open: boolean
  onClose: () => void
  connection: Connection
  session: Session
  /** Gọi sau khi phản hồi thành công (đã báo toast) */
  onDone?: () => void
}

/** Thông tin chung của lời mời: doanh nghiệp, nhóm / sinh viên được mời, người nhận email phản hồi */
function useInvitation(c: Connection, session: Session) {
  const company = getCompanySync(c.companyId)
  const group = c.student.groupId ? getGroupSync(c.student.groupId) : null
  const me = getStudentSync(session.userId)
  // Email phản hồi gửi doanh nghiệp; bản sao tới cả nhóm (cá nhân: chính mình) để mọi người cùng biết kết quả
  const copies = group ? group.members.map((m) => m.studentId) : [session.userId]
  return {
    company,
    companyName: company?.name ?? 'Doanh nghiệp',
    group,
    me,
    party: studentPartyName(c),
    recipientIds: [c.companyId, ...copies],
  }
}

function Invitation({ c, companyName, party }: { c: Connection; companyName: string; party: string }) {
  return (
    <div className="mb-4 flex flex-col gap-2">
      <p className="text-small text-text-2">
        {companyName} mời {party} kết nối bài toán <strong className="font-semibold text-text">“{c.title}”</strong>.
      </p>
      {c.message && (
        <blockquote className="max-h-36 overflow-auto rounded-control border-l-4 border-brand bg-surface px-4 py-2.5 text-small whitespace-pre-line text-text-2">
          {c.message}
        </blockquote>
      )}
    </div>
  )
}

const ACCEPT_FIELDS = ['teamInfo', 'mailBody', 'recipients']

/**
 * UC3 (yêu cầu 10/12/2026): sinh viên / trưởng nhóm đồng ý lời mời kết nối của doanh nghiệp: thông tin nhóm (có sẵn
 * mẫu) + email đồng ý (mẫu kèm liên hệ của trưởng nhóm và cam kết liên hệ). Thành công -> kết nối Đang triển khai.
 */
export function AcceptInvitationModal({ open, onClose, connection: c, session, onDone }: RespondInvitationProps) {
  const toast = useToast()
  const info = useInvitation(c, session)
  const [teamInfo, setTeamInfo] = useState<string | null>(null)
  const [body, setBody] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const action = useAction(respondToConnection)
  // U-91: có người phía mình đang tham gia kết nối khác thì chưa đồng ý được (mở từ trang bài toán hay chi tiết kết nối)
  const busyApi = useApi(
    () => (open ? listBusyMembers(session, { connectionId: c.id }) : Promise.resolve([])),
    [open, c.id, session.userId],
    { resetOnChange: true },
  )
  const busy = busyApi.data ?? []

  const members = info.group
    ? info.group.members.map((m) => ({ student: getStudentSync(m.studentId), leader: m.role === 'leader' }))
    : [{ student: info.me, leader: false }]
  // sản phẩm doanh nghiệp đã xem khi mời (UC2); chưa có trong bộ nhớ đệm thì bỏ dòng này khỏi mẫu
  const product = c.productId ? read().products.find((p) => p.id === c.productId)?.title : undefined
  const teamText = teamInfo ?? teamInfoTemplate({ group: info.group, members, product })
  const mailBody =
    body ?? acceptMailTemplate({ company: info.companyName, problem: c.title, me: info.me, group: info.group?.name })
  const err = (field: string) => errors[field] ?? fieldError(action.error, field)
  const close = () => {
    if (!action.pending) onClose()
  }

  const submit = async () => {
    if (busy.length) return
    const found: Record<string, string> = {}
    if (teamText.trim().length < 10) found.teamInfo = 'Hãy điền thông tin nhóm (tối thiểu 10 ký tự).'
    if (mailBody.trim().length < 10) found.mailBody = 'Nội dung email cần tối thiểu 10 ký tự.'
    setErrors(found)
    if (Object.keys(found).length) return
    const res = await action.run(c.id, session, {
      decision: 'accept',
      teamInfo: teamText,
      mail: { body: mailBody, recipientIds: info.recipientIds },
    })
    if (!res) return
    setTeamInfo(null)
    setBody(null)
    onClose()
    showSendResult(
      toast,
      'Đã đồng ý kết nối.',
      'Kết nối chuyển sang Đang triển khai trong Tiến trình kết nối.',
      res.mail,
      info.companyName,
    )
    onDone?.()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Đồng ý lời mời kết nối"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={action.pending} className="min-w-[90px]">
            Hủy
          </Button>
          <Button variant="accent" onClick={submit} disabled={action.pending || busy.length > 0}>
            {action.pending ? 'Đang gửi…' : 'Đồng ý kết nối'}
          </Button>
        </>
      }
    >
      <Invitation c={c} companyName={info.companyName} party={info.party} />
      {busy.length > 0 && (
        <BusyNotice className="mb-4">
          <strong className="font-semibold">{joinNames(busy.map((b) => b.name))}</strong> đang tham gia một
          kết nối khác nên chưa đồng ý được lời mời này. Mỗi sinh viên chỉ tham gia 1 kết nối đang triển khai;
          đồng ý thì {info.group ? 'cả nhóm cùng vào kết nối' : 'bạn vào kết nối'}. Hãy chờ kết nối kia kết
          thúc trong hạn phản hồi, hoặc từ chối lời mời.
        </BusyNotice>
      )}
      <div className="flex flex-col gap-4">
        <FormField
          label={info.group ? 'Thông tin nhóm' : 'Thông tin của bạn'}
          htmlFor="accept-team-info"
          required
          hint="Gửi kèm email đồng ý và lưu trong chi tiết kết nối để doanh nghiệp nắm năng lực của nhóm."
          error={err('teamInfo')}
        >
          <Textarea
            id="accept-team-info"
            rows={7}
            maxLength={5000}
            value={teamText}
            invalid={!!err('teamInfo')}
            onChange={(e) => {
              setTeamInfo(e.target.value)
              setErrors((x) => ({ ...x, teamInfo: '' }))
            }}
          />
        </FormField>
        <FormField
          label="Nội dung email đồng ý"
          htmlFor="accept-mail"
          required
          hint={`Gửi tới ${info.companyName}; bản sao gửi ${info.group ? 'các thành viên nhóm' : 'cho bạn'}.`}
          error={err('mailBody') || err('recipients')}
        >
          <Textarea
            id="accept-mail"
            rows={10}
            maxLength={3000}
            value={mailBody}
            invalid={!!err('mailBody')}
            onChange={(e) => {
              setBody(e.target.value)
              setErrors((x) => ({ ...x, mailBody: '' }))
            }}
          />
        </FormField>
      </div>
      {generalError(action.error, ACCEPT_FIELDS) && (
        <p className="mt-4 text-caption text-danger">{generalError(action.error, ACCEPT_FIELDS)}</p>
      )}
    </Modal>
  )
}

const REJECT_FIELDS = ['reason', 'mailBody', 'recipients']

/**
 * UC3: từ chối lời mời: hỏi lại cho chắc, kèm lý do (bắt buộc ở database) và email từ chối (có sẵn mẫu; lưu làm ghi
 * chú lý do nên tối đa 2000 ký tự). Thành công -> kết nối Bị từ chối.
 */
export function RejectInvitationModal({ open, onClose, connection: c, session, onDone }: RespondInvitationProps) {
  const toast = useToast()
  const info = useInvitation(c, session)
  const [reason, setReason] = useState('')
  const [body, setBody] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const action = useAction(respondToConnection)

  const mailBody =
    body ?? rejectMailTemplate({ company: info.companyName, problem: c.title, me: info.me, group: info.group?.name })
  const err = (field: string) => errors[field] ?? fieldError(action.error, field)
  const close = () => {
    if (!action.pending) onClose()
  }

  const submit = async () => {
    const found: Record<string, string> = {}
    if (!reason) found.reason = 'Hãy chọn lý do từ chối.'
    if (mailBody.trim().length < 10) found.mailBody = 'Nội dung email cần tối thiểu 10 ký tự.'
    setErrors(found)
    if (Object.keys(found).length) return
    const res = await action.run(c.id, session, {
      decision: 'reject',
      reason,
      mail: { body: mailBody, recipientIds: info.recipientIds },
    })
    if (!res) return
    setReason('')
    setBody(null)
    onClose()
    showSendResult(
      toast,
      'Đã từ chối lời mời kết nối.',
      'Kết nối chuyển sang trạng thái Bị từ chối.',
      res.mail,
      info.companyName,
    )
    onDone?.()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Từ chối lời mời kết nối"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={action.pending} className="min-w-[90px]">
            Không
          </Button>
          <Button variant="danger" onClick={submit} disabled={action.pending}>
            {action.pending ? 'Đang gửi…' : 'Xác nhận từ chối'}
          </Button>
        </>
      }
    >
      <p className="mb-3 rounded-control border border-danger/30 bg-danger-soft px-4 py-3 text-small text-danger">
        Bạn có chắc chắn muốn từ chối lời mời kết nối bài toán “{c.title}” của {info.companyName}? Sau khi từ chối, lời
        mời không thể khôi phục.
      </p>
      <Invitation c={c} companyName={info.companyName} party={info.party} />
      <div className="flex flex-col gap-4">
        <FormField label="Lý do từ chối" htmlFor="reject-reason" required error={err('reason')}>
          <Select
            id="reject-reason"
            placeholder="Chọn lý do"
            value={reason}
            invalid={!!err('reason')}
            options={CONNECTION_REJECT_REASONS.map((r) => ({ value: r, label: r }))}
            onChange={(e) => {
              setReason(e.target.value)
              setErrors((x) => ({ ...x, reason: '' }))
            }}
          />
        </FormField>
        <FormField
          label="Nội dung email từ chối"
          htmlFor="reject-mail"
          required
          hint={`Gửi tới ${info.companyName} và lưu làm ghi chú lý do từ chối (tối đa 2000 ký tự).`}
          error={err('mailBody') || err('recipients')}
        >
          <Textarea
            id="reject-mail"
            rows={8}
            maxLength={2000}
            value={mailBody}
            invalid={!!err('mailBody')}
            onChange={(e) => {
              setBody(e.target.value)
              setErrors((x) => ({ ...x, mailBody: '' }))
            }}
          />
        </FormField>
      </div>
      {generalError(action.error, REJECT_FIELDS) && (
        <p className="mt-4 text-caption text-danger">{generalError(action.error, REJECT_FIELDS)}</p>
      )}
    </Modal>
  )
}
