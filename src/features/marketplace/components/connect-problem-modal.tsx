'use client'

import { useEffect, useState } from 'react'
import Button from '@/components/ui/button/button'
import FileDropzone from '@/components/ui/file-dropzone/file-dropzone'
import FormField from '@/components/ui/formfield/formfield'
import Textarea from '@/components/ui/input/textarea'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import Modal from '@/components/ui/modal/modal'
import RadioCard from '@/components/ui/radio-card/radio-card'
import { useToast } from '@/components/ui/toast/toast'
import { listBusyMembers, sendProblemConnection } from '@/api/connections'
import { isLeader, listMyGroupsSync } from '@/api/groups'
import { getCompanySync, getStudentSync } from '@/api/users'
import { BusyNotice, joinNames } from '@/features/connections/components/connection-helpers'
import MailPersonRow from '@/features/connections/components/mail-person-row'
import { fieldError, generalError, showSendResult } from '@/features/connections/components/mail-result'
import ResponseDeadlineField from '@/features/connections/components/response-deadline-field'
import { requestMailTemplate } from '@/features/connections/mail-templates'
import UcaiSummaryField from '@/features/management/components/ucai-summary-field'
import { useAction, useApi } from '@/hooks/use-api'
import { PROPOSAL_MAX_MB } from '@/lib/constants'
import type { Attachment, Problem, Session } from '@/types'

export interface ConnectProblemModalProps {
  open: boolean
  onClose: () => void
  problem: Problem
  session: Session
}

const PROPOSAL_ACCEPT = '.pdf,.docx,.pptx'
const PROPOSAL_EXT = /\.(pdf|docx|pptx)$/i
const FIELDS = ['groupId', 'proposal', 'idea', 'mailBody', 'message', 'recipients']

/**
 * Popup "Tạo kết nối bài toán" (yêu cầu 10/12/2026, UC1; Figma: Popup tạo kết nối (sinh viên)) - Luồng 4.
 * U-54 (mô tả form 10/12/2026), theo thứ tự:
 * 1. Người gửi: cá nhân / nhóm (chỉ Trưởng nhóm đại diện nhóm) + danh sách thành viên nhận thông báo trên nền tảng và
 *    email (tên + email; bỏ được người không cần báo, thêm lại được);
 * 2. Hồ sơ proposal (PDF, DOCX, PPTX ≤ 10 MB);
 * 3. Mô tả cơ bản nội dung proposal, có nút UCAI tóm tắt;
 * 4. Nội dung email (có sẵn mẫu); email luôn được gửi (trước có ô bật / tắt gửi email);
 * 5. Người nhận: doanh nghiệp sở hữu bài toán (tên + email), chỉ để kiểm tra lại.
 * Hạn phản hồi cố định 7 ngày kể từ ngày gửi. Thoát khi đã điền (Hủy, nút X, bấm ra ngoài, Esc) thì hỏi lại vì form
 * không được lưu nháp; đồng ý thoát thì xóa nội dung đã điền.
 */
export default function ConnectProblemModal({ open, onClose, problem, session }: ConnectProblemModalProps) {
  const toast = useToast()
  const groups = listMyGroupsSync(session.userId)
  const leaderGroups = groups.filter((g) => isLeader(g, session.userId))
  const [mode, setMode] = useState<'individual' | 'group'>(leaderGroups.length ? 'group' : 'individual')
  const [groupId, setGroupId] = useState(leaderGroups[0]?.id ?? '')
  const [files, setFiles] = useState<Attachment[]>([])
  const [idea, setIdea] = useState('')
  // null = chưa sửa: dùng mẫu theo tư cách / nhóm đang chọn
  const [body, setBody] = useState<string | null>(null)
  // U-54: thành viên đã bỏ khỏi danh sách nhận thông báo (mặc định báo toàn bộ thành viên nhóm; cá nhân: chính mình)
  const [removed, setRemoved] = useState<string[]>([])
  const [confirmExit, setConfirmExit] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const action = useAction(sendProblemConnection)
  // U-91: người gửi (cá nhân: chính mình; nhóm: thành viên) đang tham gia kết nối khác thì chưa gửi được (database chặn)
  const busyApi = useApi(
    () =>
      !open || (mode === 'group' && !groupId)
        ? Promise.resolve([])
        : listBusyMembers(session, mode === 'group' ? { groupId } : {}),
    [open, mode, groupId, session.userId],
    { resetOnChange: true },
  )
  const busy = busyApi.data ?? []
  const busyIds = new Set(busy.map((b) => b.id))

  const company = getCompanySync(problem.companyId)
  const companyName = company?.name ?? 'doanh nghiệp'
  const me = getStudentSync(session.userId)
  const group = mode === 'group' ? groups.find((g) => g.id === groupId) : undefined
  const members = (
    group
      ? group.members.map((m) => ({ id: m.studentId, leader: m.role === 'leader' }))
      : [{ id: session.userId, leader: false }]
  ).map((m) => ({ ...m, student: getStudentSync(m.id) }))
  const kept = members.filter((m) => !removed.includes(m.id)).map((m) => m.id)
  const mailBody =
    body ??
    requestMailTemplate({
      company: companyName,
      problem: problem.title,
      sender: me?.name ?? '',
      group: group?.name,
    })

  const err = (field: string) => errors[field] ?? fieldError(action.error, field)
  const changeParty = (next: () => void) => {
    next()
    setRemoved([])
    setErrors((e) => ({ ...e, groupId: '' }))
  }
  const dirty = files.length > 0 || idea.trim() !== '' || body !== null || removed.length > 0
  const reset = () => {
    setFiles([])
    setIdea('')
    setBody(null)
    setRemoved([])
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
    if (dirty) setConfirmExit(true)
    else exit()
  }

  // U-45: mỗi lần mở popup chọn lại mặc định theo nhóm hiện có (chế độ Supabase danh sách nhóm có thể nạp sau)
  useEffect(() => {
    if (!open) return
    setMode(leaderGroups.length ? 'group' : 'individual')
    setGroupId(leaderGroups[0]?.id ?? '')
    setRemoved([])
    setErrors({})
    setConfirmExit(false)
    action.setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const submit = async () => {
    const found: Record<string, string> = {}
    if (mode === 'group' && !groupId) found.groupId = 'Vui lòng chọn một nhóm bạn là Trưởng nhóm.'
    if (busy.length) return
    if (!files.length) found.proposal = 'Hãy đính kèm hồ sơ proposal.'
    if (idea.trim().length < 20) found.idea = 'Mô tả nội dung proposal cần tối thiểu 20 ký tự.'
    if (mailBody.trim().length < 10) found.mailBody = 'Nội dung email cần tối thiểu 10 ký tự.'
    setErrors(found)
    if (Object.keys(found).length) return
    const res = await action.run(problem.id, session, {
      mode,
      groupId: mode === 'group' ? groupId : undefined,
      idea,
      proposal: files[0],
      message: mailBody,
      // doanh nghiệp sở hữu bài toán luôn nhận email; thành viên còn trong danh sách nhận bản sao
      mail: { body: mailBody, recipientIds: [problem.companyId, ...kept] },
    })
    if (!res) return
    reset()
    onClose()
    showSendResult(
      toast,
      'Tạo kết nối thành công.',
      'Yêu cầu đã được lưu ở mục Chờ phản hồi trong Tiến trình kết nối.',
      res.mail,
      companyName,
    )
  }

  return (
    <>
      <Modal
        open={open}
        onClose={close}
        title="Tạo kết nối bài toán"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={action.pending} className="min-w-[90px]">
              Hủy
            </Button>
            <Button variant="accent" onClick={submit} disabled={action.pending || busy.length > 0}>
              {action.pending ? 'Đang gửi…' : 'Tạo yêu cầu kết nối'}
            </Button>
          </>
        }
      >
        <p className="mb-4 text-small text-text-2">
          Bài toán <strong className="font-semibold text-text">“{problem.title}”</strong> của {companyName}
        </p>

        <section aria-labelledby="connect-sender" className="rounded-control border border-line px-4 py-4">
          <h3 id="connect-sender" className="text-body font-semibold text-text">
            Người gửi
          </h3>
          <fieldset className="mt-3">
            <legend className="mb-2 text-small font-semibold text-text-2">Hình thức kết nối</legend>
            <div className="flex flex-col gap-3">
              <RadioCard
                name="mode"
                value="individual"
                checked={mode === 'individual'}
                onChange={() => changeParty(() => setMode('individual'))}
                title="Kết nối cá nhân"
                description="Sử dụng hồ sơ cá nhân của bạn để kết nối."
              />
              <RadioCard
                name="mode"
                value="group"
                checked={mode === 'group'}
                onChange={() => changeParty(() => setMode('group'))}
                title="Kết nối theo nhóm"
                description="Đại diện một nhóm của bạn để kết nối."
              />
            </div>
          </fieldset>

          {mode === 'group' && (
            <fieldset className="mt-4">
              <legend className="text-small font-semibold text-text-2">Chọn nhóm kết nối</legend>
              <p className="mb-2 text-caption text-text-3">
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
                          onChange={(v) => changeParty(() => setGroupId(v))}
                          title={g.name}
                          description={`${g.members.length} thành viên · ${leader ? 'Nhóm trưởng' : 'Thành viên'}`}
                        />
                      </div>
                    )
                  })}
                </div>
              )}
              {err('groupId') && <p className="mt-2 text-caption text-danger">{err('groupId')}</p>}
            </fieldset>
          )}

          {(mode === 'individual' || group) && (
            <div className="mt-4 border-t border-line-2 pt-3">
              <p className="text-small font-semibold text-text-2">
                {group ? 'Thành viên nhận thông báo' : 'Bản sao gửi tới'}
              </p>
              <p className="mt-0.5 text-caption text-text-3">
                {group
                  ? `Thông báo trên UIT Connect và bản sao email gửi tới các thành viên dưới đây (mặc định cả nhóm). Bỏ người không cần nhận.`
                  : 'Bản sao email gửi về email của bạn.'}
              </p>
              <ul className="mt-1 divide-y divide-line-2">
                {members.map((m) => {
                  const off = removed.includes(m.id)
                  const name = m.student?.name ?? 'Thành viên'
                  return (
                    <MailPersonRow
                      key={m.id}
                      name={name}
                      email={m.student?.email}
                      src={m.student?.avatarUrl}
                      note={[
                        m.id === session.userId ? 'Bạn' : '',
                        m.leader ? 'Trưởng nhóm' : '',
                        busyIds.has(m.id) ? 'Đang tham gia kết nối khác' : '',
                        off ? 'Không nhận' : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      muted={off}
                      action={
                        <Button
                          variant={off ? 'secondary' : 'ghost'}
                          size="sm"
                          onClick={() =>
                            setRemoved((r) => (off ? r.filter((id) => id !== m.id) : [...r, m.id]))
                          }
                          aria-label={off ? `Thêm lại ${name}` : `Bỏ ${name} khỏi danh sách nhận thông báo`}
                        >
                          {off ? 'Thêm lại' : 'Bỏ'}
                        </Button>
                      }
                    />
                  )
                })}
              </ul>
            </div>
          )}
          {busy.length > 0 && (
            <BusyNotice className="mt-3">
              {group ? (
                <>
                  <strong className="font-semibold">{joinNames(busy.map((b) => b.name))}</strong> đang tham
                  gia một kết nối khác nên nhóm chưa gửi được yêu cầu. Mỗi sinh viên chỉ tham gia 1 kết nối
                  đang triển khai; khi doanh nghiệp chấp nhận, cả nhóm cùng vào kết nối. Hãy đợi kết nối đó
                  hoàn thành, hoặc gửi bằng nhóm khác.
                </>
              ) : (
                <>
                  Bạn đang tham gia một kết nối khác nên chưa gửi được yêu cầu mới. Mỗi sinh viên chỉ tham gia
                  1 kết nối đang triển khai.
                </>
              )}
            </BusyNotice>
          )}
        </section>

        <div className="mt-5 flex flex-col gap-4">
          <FormField
            label="Hồ sơ proposal"
            required
            hint={`Tệp PDF, DOCX hoặc PPTX, tối đa ${PROPOSAL_MAX_MB} MB.`}
            error={err('proposal')}
          >
            <FileDropzone
              compact
              multiple={false}
              accept={PROPOSAL_ACCEPT}
              maxSizeMb={PROPOSAL_MAX_MB}
              value={files}
              invalid={!!err('proposal')}
              onChange={(list) => {
                const wrong = list.find((f) => !PROPOSAL_EXT.test(f.name))
                if (wrong) {
                  setErrors((e) => ({
                    ...e,
                    proposal: `Tệp “${wrong.name}” không phải PDF, DOCX hoặc PPTX.`,
                  }))
                  return
                }
                setFiles(list)
                // tệp quá lớn: FileDropzone báo onError rồi gọi onChange([]), giữ câu lỗi vừa báo
                if (list.length) setErrors((e) => ({ ...e, proposal: '' }))
              }}
              onError={(m) => setErrors((e) => ({ ...e, proposal: m }))}
            />
          </FormField>
          <UcaiSummaryField
            id="connect-idea"
            label="Mô tả cơ bản nội dung proposal"
            kind="proposal"
            value={idea}
            source={idea}
            trigger={0}
            rows={4}
            maxLength={5000}
            placeholder="Ví dụ: Nhóm đề xuất xây dựng mô hình gợi ý dựa trên lịch sử mua hàng, thử nghiệm trên dữ liệu của doanh nghiệp…"
            onChange={(v) => {
              setIdea(v)
              setErrors((x) => ({ ...x, idea: '' }))
            }}
            hint="Hướng giải quyết, công nghệ dự kiến, kế hoạch và kết quả mong đợi (tối thiểu 20 ký tự). Viết xong bấm UCAI tóm tắt để rút gọn, có thể sửa lại."
            error={err('idea')}
          />
          <FormField
            label="Nội dung email gửi doanh nghiệp"
            htmlFor="connect-mail"
            required
            hint="Có sẵn nội dung mẫu, sửa lại được. Lưu kèm yêu cầu làm thư ngỏ; hệ thống tự thêm tên bài toán và đường dẫn xem hồ sơ vào cuối email."
            error={err('mailBody') || err('message')}
          >
            <Textarea
              id="connect-mail"
              rows={8}
              maxLength={3000}
              value={mailBody}
              invalid={!!(err('mailBody') || err('message'))}
              onChange={(e) => {
                setBody(e.target.value)
                setErrors((x) => ({ ...x, mailBody: '', message: '' }))
              }}
            />
          </FormField>

          <section aria-labelledby="connect-receiver" className="rounded-control bg-surface px-4 py-3">
            <h3 id="connect-receiver" className="text-small font-semibold text-text">
              Người nhận
            </h3>
            <p className="mt-0.5 text-caption text-text-3">
              Doanh nghiệp sở hữu bài toán nhận thông báo và email. Kiểm tra lại trước khi gửi.
            </p>
            <ul className="mt-1">
              <MailPersonRow
                name={companyName}
                email={company?.email}
                src={company?.logoUrl}
                note="Doanh nghiệp"
              />
            </ul>
            {err('recipients') && <p className="mt-1 text-caption text-danger">{err('recipients')}</p>}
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
