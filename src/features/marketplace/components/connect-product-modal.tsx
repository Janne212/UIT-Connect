'use client'

import Link from 'next/link'
import { useState } from 'react'
import Button from '@/components/ui/button/button'
import FormField from '@/components/ui/formfield/formfield'
import Select from '@/components/ui/input/select'
import Textarea from '@/components/ui/input/textarea'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import Modal from '@/components/ui/modal/modal'
import { useToast } from '@/components/ui/toast/toast'
import { inviteProductToProblem } from '@/api/connections'
import { getGroupSync } from '@/api/groups'
import { getProblemState, listProblemsByCompany } from '@/api/problems'
import { getCompanySync, getStudentSync } from '@/api/users'
import { read } from '@/api/mock/db'
import MailPersonRow from '@/features/connections/components/mail-person-row'
import { fieldError, generalError, showSendResult } from '@/features/connections/components/mail-result'
import ResponseDeadlineField from '@/features/connections/components/response-deadline-field'
import { companyContactLines, inviteMailTemplate } from '@/features/connections/mail-templates'
import { useAction, useApi } from '@/hooks/use-api'
import type { Product, Session } from '@/types'

export interface ConnectProductModalProps {
  open: boolean
  onClose: () => void
  product: Product
  session: Session
}

const FIELDS = ['problemId', 'mailBody', 'message', 'recipients']

/**
 * Popup "Tạo kết nối sản phẩm" của doanh nghiệp (yêu cầu 10/12/2026, UC2; C-05): chọn một bài toán đang mở của doanh
 * nghiệp, kiểm tra lại người nhận (cả nhóm hoặc sinh viên đăng sản phẩm cá nhân), nội dung email (có sẵn mẫu) và
 * thông tin liên hệ của doanh nghiệp gửi kèm cuối email. Gửi xong: yêu cầu nằm ở mục Chờ phản hồi; email mở thẳng trang
 * bài toán, nơi sinh viên đồng ý / từ chối (UC3).
 * U-54 (mô tả form 10/12/2026): 1. Người nhận: sinh viên / thành viên nhóm (tên + email), không chỉnh được, chỉ để kiểm
 * tra lại (trước bỏ chọn được từng thành viên); 2. Nội dung email (mẫu: nhu cầu kết nối của doanh nghiệp); 3. Người gửi:
 * tên + email của doanh nghiệp (bản sao email luôn gửi về đây; trước có ô bật / tắt) kèm thông tin liên hệ cuối email.
 * Hạn phản hồi cố định 7 ngày kể từ ngày gửi. Thoát khi đã điền thì hỏi lại vì form không được lưu nháp.
 */
export default function ConnectProductModal({ open, onClose, product, session }: ConnectProductModalProps) {
  const toast = useToast()
  const [problemId, setProblemId] = useState('')
  // null = chưa sửa: dùng mẫu theo bài toán đang chọn
  const [body, setBody] = useState<string | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const action = useAction(inviteProductToProblem)
  const problems = useApi(
    () => (open ? listProblemsByCompany(session.userId, false) : Promise.resolve([])),
    [open, session.userId],
  )

  const company = getCompanySync(session.userId)
  const companyName = company?.name ?? 'Doanh nghiệp'
  const contact = companyContactLines(company)
  // U-03: sản phẩm cá nhân (không thuộc nhóm) -> người nhận là chính sinh viên đăng sản phẩm
  const group = product.groupId ? getGroupSync(product.groupId) : null
  const members = group
    ? group.members.map((m) => ({ id: m.studentId, leader: m.role === 'leader' }))
    : product.authorIds.slice(0, 1).map((id) => ({ id, leader: false }))
  const people = members.map((m) => ({ ...m, student: getStudentSync(m.id) }))
  const ownerName = group?.name ?? people[0]?.student?.name ?? 'sinh viên'

  // Bài toán mời được: đã duyệt, còn hạn, chưa có kết nối đang thực hiện; đã mời chủ sản phẩm này thì khóa
  const invited = new Set(
    read()
      .connections.filter(
        (c) =>
          c.productId === product.id && c.problemId && (c.status === 'pending' || c.status === 'in_progress'),
      )
      .map((c) => c.problemId as string),
  )
  const openProblems = (problems.data ?? []).filter(
    (p) => p.status === 'approved' && getProblemState(p) === 'open',
  )
  const problem = openProblems.find((p) => p.id === problemId)
  const signer = company?.representative?.name
    ? `${company.representative.name}\n${companyName}`
    : companyName
  const mailBody =
    body ??
    inviteMailTemplate({
      company: companyName,
      signer,
      product: product.title,
      problem: problem?.title ?? '…',
      group: group?.name,
      student: group ? undefined : people[0]?.student?.name,
    })

  const err = (field: string) => errors[field] ?? fieldError(action.error, field)
  const reset = () => {
    setProblemId('')
    setBody(null)
    setErrors({})
    action.setError(null)
  }
  const exit = () => {
    setConfirmExit(false)
    reset()
    onClose()
  }
  const close = () => {
    if (action.pending) return
    if (problemId || body !== null) setConfirmExit(true)
    else exit()
  }

  const submit = async () => {
    const found: Record<string, string> = {}
    if (!problem) found.problemId = 'Hãy chọn bài toán muốn mời kết nối.'
    if (!people.length) found.recipients = 'Không tìm thấy sinh viên nhận lời mời.'
    if (mailBody.trim().length < 10) found.mailBody = 'Nội dung email cần tối thiểu 10 ký tự.'
    else if (body === null && !problem) found.mailBody = 'Hãy chọn bài toán để hoàn thiện nội dung email.'
    setErrors(found)
    if (Object.keys(found).length || !problem) return
    const res = await action.run(product.id, session, {
      problemId: problem.id,
      // người nhận: toàn bộ thành viên nhóm (sản phẩm cá nhân: sinh viên đăng); bản sao về email của doanh nghiệp
      mail: { body: mailBody, recipientIds: [...people.map((m) => m.id), session.userId] },
    })
    if (!res) return
    reset()
    onClose()
    showSendResult(
      toast,
      'Tạo kết nối thành công.',
      'Lời mời đã được lưu ở mục Chờ phản hồi trong Tiến trình kết nối.',
      res.mail,
      group ? `${people.length} thành viên nhóm ${group.name}` : ownerName,
    )
  }

  return (
    <>
      <Modal
        open={open}
        onClose={close}
        title="Tạo kết nối sản phẩm"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={action.pending} className="min-w-[90px]">
              Hủy
            </Button>
            <Button variant="accent" onClick={submit} disabled={action.pending || !openProblems.length}>
              {action.pending ? 'Đang gửi…' : 'Gửi lời mời kết nối'}
            </Button>
          </>
        }
      >
        <p className="mb-4 text-small text-text-2">
          Mời {group ? `nhóm ${group.name}` : ownerName} (sản phẩm{' '}
          <strong className="font-semibold text-text">“{product.title}”</strong>) cùng giải quyết một bài toán
          của doanh nghiệp.
        </p>
        <div className="flex flex-col gap-5">
          <FormField label="Bài toán mời kết nối" htmlFor="invite-problem" required error={err('problemId')}>
            {problems.loading && !problems.data ? (
              <p className="text-small text-text-3">Đang tải bài toán của doanh nghiệp…</p>
            ) : problems.error ? (
              <p className="text-small text-danger">
                Chưa tải được danh sách bài toán.{' '}
                <button type="button" className="font-semibold underline" onClick={problems.reload}>
                  Thử lại
                </button>
              </p>
            ) : openProblems.length === 0 ? (
              <p className="rounded-control bg-surface px-4 py-3 text-small text-text-2">
                Doanh nghiệp chưa có bài toán nào đang mở nhận kết nối (đã duyệt, còn hạn, chưa có nhóm thực
                hiện).{' '}
                <Link href="/forms/problem" className="font-semibold text-brand">
                  Đăng bài toán
                </Link>
              </p>
            ) : (
              <Select
                id="invite-problem"
                placeholder="Chọn một bài toán đang mở"
                value={problemId}
                invalid={!!err('problemId')}
                options={openProblems.map((p) => ({
                  value: p.id,
                  label: invited.has(p.id) ? `${p.title} (đã mời)` : p.title,
                  disabled: invited.has(p.id),
                }))}
                onChange={(e) => {
                  setProblemId(e.target.value)
                  setErrors((x) => ({ ...x, problemId: '', mailBody: '' }))
                }}
              />
            )}
          </FormField>

          <section aria-labelledby="invite-receiver" className="rounded-control bg-surface px-4 py-3">
            <h3 id="invite-receiver" className="text-small font-semibold text-text">
              Người nhận
            </h3>
            <p className="mt-0.5 text-caption text-text-3">
              {group
                ? `Toàn bộ thành viên nhóm ${group.name} nhận thông báo và email. Kiểm tra lại trước khi gửi.`
                : 'Sinh viên đăng sản phẩm cá nhân nhận thông báo và email. Kiểm tra lại trước khi gửi.'}
            </p>
            <ul className="mt-1 divide-y divide-line-2">
              {people.map((m) => (
                <MailPersonRow
                  key={m.id}
                  name={m.student?.name ?? 'Sinh viên'}
                  email={m.student?.email}
                  src={m.student?.avatarUrl}
                  note={[m.leader ? 'Trưởng nhóm' : '', m.student?.faculty ?? ''].filter(Boolean).join(' · ')}
                />
              ))}
            </ul>
            {err('recipients') && <p className="mt-1.5 text-caption text-danger">{err('recipients')}</p>}
          </section>

          <FormField
            label="Nội dung email gửi sinh viên"
            htmlFor="invite-mail"
            required
            hint="Có sẵn nội dung mẫu về nhu cầu kết nối của doanh nghiệp, sửa lại được. Hệ thống tự thêm tên bài toán, thông tin liên hệ bên dưới và đường dẫn mở bài toán vào cuối email."
            error={err('mailBody') || err('message')}
          >
            <Textarea
              id="invite-mail"
              rows={9}
              maxLength={3000}
              value={mailBody}
              invalid={!!(err('mailBody') || err('message'))}
              onChange={(e) => {
                setBody(e.target.value)
                setErrors((x) => ({ ...x, mailBody: '', message: '' }))
              }}
            />
          </FormField>

          <section aria-labelledby="invite-sender" className="rounded-control bg-surface px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <h3 id="invite-sender" className="text-small font-semibold text-text">
                Người gửi
              </h3>
              <Link href="/settings/company" className="text-caption font-semibold text-brand">
                Sửa hồ sơ
              </Link>
            </div>
            <p className="mt-0.5 text-caption text-text-3">
              Sinh viên trả lời email là gửi về email này; bản sao email cũng gửi về đây.
            </p>
            <ul className="mt-1">
              <MailPersonRow
                name={companyName}
                email={company?.email}
                src={company?.logoUrl}
                note="Doanh nghiệp"
              />
            </ul>
            {contact.length ? (
              <>
                <p className="mt-2 text-caption font-semibold text-text-2">
                  Thông tin liên hệ gửi kèm cuối email
                </p>
                <ul className="mt-0.5 flex flex-col gap-0.5 text-small text-text-2">
                  {contact.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-1.5 text-small text-warning">
                Doanh nghiệp chưa có email / số điện thoại liên hệ. Hãy cập nhật hồ sơ để sinh viên liên hệ
                được.
              </p>
            )}
          </section>

          <ResponseDeadlineField />
        </div>
        {generalError(action.error, FIELDS) && (
          <p className="mt-4 text-caption text-danger">{generalError(action.error, FIELDS)}</p>
        )}
      </Modal>
      <ConfirmDialog
        open={confirmExit}
        onClose={() => setConfirmExit(false)}
        onConfirm={exit}
        title="Thoát khỏi form?"
        message="Thông tin bạn đã điền không được hệ thống lưu nháp. Thoát bây giờ sẽ mất toàn bộ nội dung này."
        cancelLabel="Tiếp tục điền"
        confirmLabel="Đồng ý"
      />
    </>
  )
}
