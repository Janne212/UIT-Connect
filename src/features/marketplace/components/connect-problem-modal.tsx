'use client'

import { useEffect, useState } from 'react'
import Button from '@/components/ui/button/button'
import Checkbox from '@/components/ui/checkbox/checkbox'
import FileDropzone from '@/components/ui/file-dropzone/file-dropzone'
import FormField from '@/components/ui/formfield/formfield'
import Textarea from '@/components/ui/input/textarea'
import Modal from '@/components/ui/modal/modal'
import RadioCard from '@/components/ui/radio-card/radio-card'
import { useToast } from '@/components/ui/toast/toast'
import { connectionTtlOptions, sendProblemConnection } from '@/api/connections'
import { isLeader, listMyGroupsSync } from '@/api/groups'
import { getCompanySync, getStudentSync } from '@/api/users'
import { fieldError, generalError, showSendResult } from '@/features/connections/components/mail-result'
import ResponseDeadlineField from '@/features/connections/components/response-deadline-field'
import { requestMailTemplate } from '@/features/connections/mail-templates'
import { useAction } from '@/hooks/use-api'
import type { Attachment, Problem, Session } from '@/types'

export interface ConnectProblemModalProps {
  open: boolean
  onClose: () => void
  problem: Problem
  session: Session
}

const PROPOSAL_ACCEPT = '.pdf,.docx,.pptx'
const PROPOSAL_EXT = /\.(pdf|docx|pptx)$/i
const FIELDS = ['groupId', 'proposal', 'idea', 'ttlDays', 'mailBody', 'message', 'recipients']

/**
 * Popup "Tạo kết nối bài toán" (yêu cầu 10/12/2026, UC1; Figma: Popup tạo kết nối (sinh viên)) - Luồng 4:
 * tư cách cá nhân / nhóm (chỉ Trưởng nhóm đại diện nhóm), hồ sơ proposal (bắt buộc), mô tả ý tưởng triển khai, nội dung
 * email (có sẵn mẫu), tùy chọn gửi email cho doanh nghiệp + chọn thành viên nhận bản sao (mặc định cả nhóm).
 * Đóng bằng nút Hủy, nút X hoặc bấm ra ngoài popup.
 */
export default function ConnectProblemModal({ open, onClose, problem, session }: ConnectProblemModalProps) {
  const toast = useToast()
  const groups = listMyGroupsSync(session.userId)
  const leaderGroups = groups.filter((g) => isLeader(g, session.userId))
  const [mode, setMode] = useState<'individual' | 'group'>(leaderGroups.length ? 'group' : 'individual')
  const [groupId, setGroupId] = useState(leaderGroups[0]?.id ?? '')
  const [files, setFiles] = useState<Attachment[]>([])
  const [idea, setIdea] = useState('')
  // U-51: thời hạn phản hồi (ngày)
  const [ttlDays, setTtlDays] = useState(() => connectionTtlOptions().defaultDays)
  // null = chưa sửa: dùng mẫu theo tư cách / nhóm đang chọn
  const [body, setBody] = useState<string | null>(null)
  const [sendMail, setSendMail] = useState(true)
  // null = mặc định toàn bộ thành viên nhóm (cá nhân: chính mình)
  const [copies, setCopies] = useState<string[] | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const action = useAction(sendProblemConnection)

  const company = getCompanySync(problem.companyId)
  const companyName = company?.name ?? 'doanh nghiệp'
  const me = getStudentSync(session.userId)
  const group = mode === 'group' ? groups.find((g) => g.id === groupId) : undefined
  const members = group
    ? group.members.map((m) => ({ id: m.studentId, name: getStudentSync(m.studentId)?.name ?? 'Thành viên', leader: m.role === 'leader' }))
    : [{ id: session.userId, name: me?.name ?? 'Bản thân', leader: false }]
  const selected = copies ?? members.map((m) => m.id)
  const mailBody =
    body ?? requestMailTemplate({ company: companyName, problem: problem.title, sender: me?.name ?? '', group: group?.name })

  const err = (field: string) => errors[field] ?? fieldError(action.error, field)
  const changeParty = (next: () => void) => {
    next()
    setCopies(null)
    setErrors((e) => ({ ...e, groupId: '' }))
  }
  const close = () => {
    if (!action.pending) onClose()
  }

  // U-45: mỗi lần mở popup chọn lại mặc định theo nhóm hiện có (trước chỉ tính một lần lúc trang tải, chế độ Supabase
  // danh sách nhóm có thể chưa nạp) và xóa lỗi của lần gửi trước; nội dung đã gõ (ý tưởng, email, tệp) giữ nguyên
  useEffect(() => {
    if (!open) return
    setMode(leaderGroups.length ? 'group' : 'individual')
    setGroupId(leaderGroups[0]?.id ?? '')
    setCopies(null)
    setErrors({})
    action.setError(null)
    setTtlDays(connectionTtlOptions().defaultDays)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const submit = async () => {
    const found: Record<string, string> = {}
    if (mode === 'group' && !groupId) found.groupId = 'Vui lòng chọn một nhóm bạn là Trưởng nhóm.'
    if (!files.length) found.proposal = 'Hãy đính kèm hồ sơ proposal.'
    if (idea.trim().length < 20) found.idea = 'Mô tả ý tưởng triển khai cần tối thiểu 20 ký tự.'
    if (sendMail && mailBody.trim().length < 10) found.mailBody = 'Nội dung email cần tối thiểu 10 ký tự.'
    setErrors(found)
    if (Object.keys(found).length) return
    const res = await action.run(problem.id, session, {
      mode,
      groupId: mode === 'group' ? groupId : undefined,
      idea,
      proposal: files[0],
      ttlDays,
      message: mailBody,
      // doanh nghiệp sở hữu bài toán luôn nhận email; thành viên được chọn nhận bản sao
      mail: sendMail ? { body: mailBody, recipientIds: [problem.companyId, ...selected] } : null,
    })
    if (!res) return
    setFiles([])
    setIdea('')
    setBody(null)
    setCopies(null)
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
          <Button variant="accent" onClick={submit} disabled={action.pending}>
            {action.pending ? 'Đang gửi…' : 'Tạo yêu cầu kết nối'}
          </Button>
        </>
      }
    >
      <p className="mb-4 text-small text-text-2">
        Bài toán <strong className="font-semibold text-text">“{problem.title}”</strong> của {companyName}
      </p>
      <fieldset>
        <legend className="mb-2 text-body font-semibold text-text">Hình thức kết nối</legend>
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

      <div className="mt-5 flex flex-col gap-4">
        <FormField
          label="Hồ sơ proposal"
          required
          hint="Tệp PDF, DOCX hoặc PPTX, tối đa 20MB."
          error={err('proposal')}
        >
          <FileDropzone
            compact
            multiple={false}
            accept={PROPOSAL_ACCEPT}
            maxSizeMb={20}
            value={files}
            invalid={!!err('proposal')}
            onChange={(list) => {
              const wrong = list.find((f) => !PROPOSAL_EXT.test(f.name))
              if (wrong) {
                setErrors((e) => ({ ...e, proposal: `Tệp “${wrong.name}” không phải PDF, DOCX hoặc PPTX.` }))
                return
              }
              setFiles(list)
              // tệp quá lớn: FileDropzone báo onError rồi gọi onChange([]), giữ câu lỗi vừa báo
              if (list.length) setErrors((e) => ({ ...e, proposal: '' }))
            }}
            onError={(m) => setErrors((e) => ({ ...e, proposal: m }))}
          />
        </FormField>
        <FormField
          label="Mô tả cơ bản ý tưởng triển khai"
          htmlFor="connect-idea"
          required
          hint="Hướng giải quyết, công nghệ dự kiến, kế hoạch và kết quả mong đợi (tối thiểu 20 ký tự)."
          error={err('idea')}
        >
          <Textarea
            id="connect-idea"
            rows={4}
            maxLength={5000}
            value={idea}
            invalid={!!err('idea')}
            onChange={(e) => {
              setIdea(e.target.value)
              setErrors((x) => ({ ...x, idea: '' }))
            }}
            placeholder="Ví dụ: Nhóm đề xuất xây dựng mô hình gợi ý dựa trên lịch sử mua hàng, thử nghiệm trên dữ liệu của doanh nghiệp…"
          />
        </FormField>
        <ResponseDeadlineField id="connect-ttl" value={ttlDays} onChange={setTtlDays} error={err('ttlDays')} />
        <FormField
          label="Nội dung email gửi doanh nghiệp"
          htmlFor="connect-mail"
          required={sendMail}
          hint="Lưu kèm yêu cầu làm thư ngỏ. Hệ thống tự thêm tên bài toán và đường dẫn xem hồ sơ vào cuối email."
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

        <div className="rounded-control border border-line px-4 py-3">
          <Checkbox
            checked={sendMail}
            onChange={(e) => setSendMail(e.target.checked)}
            label={<span className="font-semibold text-text">Gửi thông báo qua email</span>}
          />
          {sendMail && (
            <fieldset className="mt-3 border-t border-line-2 pt-3">
              <legend className="sr-only">Người nhận email</legend>
              <p className="text-small font-semibold text-text">Người nhận email</p>
              <p className="mt-0.5 text-caption text-text-3">
                Email gửi tới {companyName} (doanh nghiệp sở hữu bài toán). Chọn người nhận bản sao
                {group ? ' (mặc định toàn bộ thành viên nhóm)' : ''}.
              </p>
              <div className="mt-2 flex flex-col gap-2">
                <Checkbox checked disabled label={`${companyName} · Doanh nghiệp`} />
                {members.map((m) => (
                  <Checkbox
                    key={m.id}
                    checked={selected.includes(m.id)}
                    onChange={(e) =>
                      setCopies(e.target.checked ? [...selected, m.id] : selected.filter((id) => id !== m.id))
                    }
                    label={`${m.name}${m.id === session.userId ? ' (bạn)' : ''}${m.leader ? ' · Trưởng nhóm' : ''} · bản sao`}
                  />
                ))}
              </div>
              {err('recipients') && <p className="mt-2 text-caption text-danger">{err('recipients')}</p>}
            </fieldset>
          )}
        </div>
      </div>
      {generalError(action.error, FIELDS) && (
        <p className="mt-4 text-caption text-danger">{generalError(action.error, FIELDS)}</p>
      )}
    </Modal>
  )
}
