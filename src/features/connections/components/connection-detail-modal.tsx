'use client'

import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import Avatar from '@/components/ui/avatar/avatar'
import StatusBadge from '@/components/ui/badge/status-badge'
import Button from '@/components/ui/button/button'
import FileDropzone from '@/components/ui/file-dropzone/file-dropzone'
import FormField from '@/components/ui/formfield/formfield'
import Icon from '@/components/ui/icon/icon'
import Menu, { type MenuItem } from '@/components/ui/menu/menu'
import Modal from '@/components/ui/modal/modal'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import ProgressBar from '@/components/ui/progress/progress-bar'
import TabBar from '@/components/ui/tabbar/tabbar'
import { useToast } from '@/components/ui/toast/toast'
import ReasonModal from '@/components/shared/reason-modal/reason-modal'
import { getInitials } from '@/components/ui/avatar/avatar'
import {
  acceptConnection,
  approveProposal,
  canActForStudentSide,
  canReportProgress,
  canRespondInvitation,
  cancelConnection,
  completeConnection,
  getDirection,
  isCompanySide,
  listBusyMembers,
  rejectConnection,
  reportProgress,
  resendConnectionMails,
  studentPartyName,
  updateConnectionRequest,
  withdrawConnection,
} from '@/api/connections'
import { attachmentHref, downloadAttachment } from '@/api/attachments'
import { read } from '@/api/mock/db'
import { CONNECTION_CANCEL_REASONS, CONNECTION_REJECT_REASONS, CONNECTION_STATUS } from '@/constants/options'
import { useApi, useDbVersion } from '@/hooks/use-api'
import { formatDate } from '@/lib/format'
import type { Attachment, Connection, ConnectionMail, Session } from '@/types'
import AttachmentList from '@/features/marketplace/components/attachment-list'
import CompleteConnectionModal from './complete-connection-modal'
import { BusyNotice, infoRows, joinNames, RichText } from './connection-helpers'
import EditRequestModal from './edit-request-modal'
import { AcceptInvitationModal, RejectInvitationModal } from './respond-invitation-modals'

type Dialog =
  | 'reject'
  | 'withdraw'
  | 'cancel'
  | 'cancel-confirm'
  | 'complete'
  | 'edit'
  | 'reject-proposal'
  | 'invite-accept'
  | 'invite-reject'
  | null

/**
 * Popup "Chi tiết kết nối" (Figma: 9, 10, 11, 12):
 * - Bên NHẬN yêu cầu (chờ phản hồi): Từ chối / Chấp nhận. Sinh viên nhận lời mời của doanh nghiệp (UC3): Đồng ý (thông
 *   tin nhóm + email) / Từ chối (xác nhận + email), chỉ Trưởng nhóm; thành viên chỉ xem
 * - Bên GỬI yêu cầu (chờ phản hồi): Rút yêu cầu, ⋮ Chỉnh sửa yêu cầu
 * - Đang triển khai: tab Tiến trình 3 giai đoạn, ⋮ Hủy kết nối
 * - Đã kết thúc: chỉ xem
 */
export default function ConnectionDetailModal({
  connectionId,
  initialTab,
  session,
  onClose,
}: {
  connectionId: string | null
  /** Tab mở sẵn (thông báo kết nối gửi kèm &tab=…); không truyền -> đang triển khai mở Tiến trình, còn lại Mô tả */
  initialTab?: 'desc' | 'progress'
  session: Session
  onClose: () => void
}) {
  useDbVersion()
  const toast = useToast()
  const [tab, setTab] = useState<'desc' | 'progress'>('desc')
  const [dialog, setDialog] = useState<Dialog>(null)
  const [cancelDraft, setCancelDraft] = useState<{ reason: string; note: string } | null>(null)
  const [cancelFiles, setCancelFiles] = useState<Attachment[]>([])
  const c = connectionId ? (read().connections.find((x) => x.id === connectionId) ?? null) : null

  // D-15: khóa nút khi đang gửi, chỉ báo thành công khi server nhận; lỗi lấy từ catch (trước đây gọi xong luôn báo
  // thành công, còn đọc x.error ngay sau await là giá trị của lần vẽ trước)
  const [busy, setBusy] = useState<string | null>(null)
  const perform = async (key: string, op: () => Promise<unknown>, success?: string, tone?: 'info') => {
    setBusy(key)
    try {
      await op()
      if (success) toast.show(success, tone)
      return true
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại', 'danger')
      return false
    } finally {
      setBusy(null)
    }
  }

  useEffect(() => {
    if (!connectionId) return
    const conn = read().connections.find((x) => x.id === connectionId)
    setTab(initialTab ?? (conn?.status === 'in_progress' ? 'progress' : 'desc'))
    setDialog(null)
    setCancelDraft(null)
    setCancelFiles([])
  }, [connectionId, initialTab])

  // U-91: bên sinh viên có người đang tham gia kết nối khác thì chưa chấp nhận / đồng ý được (app.tg_participant_check)
  const awaitingMe = !!c && c.status === 'pending' && getDirection(c, session) === 'received'
  const busyApi = useApi(
    () => (connectionId && awaitingMe ? listBusyMembers(session, { connectionId }) : Promise.resolve([])),
    [connectionId, awaitingMe, session.userId],
    { resetOnChange: true },
  )
  const busyMembers = awaitingMe ? (busyApi.data ?? []) : []

  // Kết nối bị xoá (rút yêu cầu) khi đang mở -> đóng popup
  useEffect(() => {
    if (connectionId && !c) onClose()
  }, [connectionId, c, onClose])

  if (!c) return null

  const db = read()
  const company = db.companies.find((x) => x.id === c.companyId)
  const partyName = studentPartyName(c, db)
  const direction = getDirection(c, session)
  const companySide = isCompanySide(c, session)
  const canActStudent = canActForStudentSide(c, session)
  const canReport = canReportProgress(c, session)
  const canAct = companySide || canActStudent
  const status = CONNECTION_STATUS[c.status]
  const blocked = busyMembers.length > 0
  const blockedTitle = blocked ? 'Có thành viên đang tham gia kết nối khác' : undefined

  /* ---------- Menu ⋮ ---------- */
  const menu: MenuItem[] = []
  if (c.status === 'pending' && direction === 'sent' && canAct) {
    menu.push({ key: 'edit', label: 'Chỉnh sửa yêu cầu', onSelect: () => setDialog('edit') })
    menu.push({ key: 'withdraw', label: 'Rút yêu cầu', danger: true, onSelect: () => setDialog('withdraw') })
  }
  if (c.status === 'in_progress' && canAct) {
    menu.push({
      key: 'cancel',
      label: 'Hủy kết nối',
      danger: true,
      onSelect: () => {
        setCancelDraft(null)
        setDialog('cancel')
      },
    })
  }

  /* ---------- Nút dưới cùng ---------- */
  let footer: ReactNode = null
  if (c.status === 'pending' && c.initiator === 'company' && session.role === 'student') {
    // UC3: lời mời của doanh nghiệp -> chỉ Trưởng nhóm (cá nhân: chính sinh viên) đồng ý / từ chối
    footer = canRespondInvitation(c, session) ? (
      <>
        <Button variant="danger-outline" onClick={() => setDialog('invite-reject')}>
          Từ chối
        </Button>
        <Button
          variant="accent"
          disabled={blocked}
          title={blockedTitle}
          onClick={() => setDialog('invite-accept')}
        >
          Đồng ý
        </Button>
      </>
    ) : (
      <p className="mr-auto text-caption text-text-3">Chỉ Trưởng nhóm có thể đồng ý hoặc từ chối lời mời này.</p>
    )
  } else if (c.status === 'pending' && canAct) {
    footer =
      direction === 'received' ? (
        <>
          <Button variant="danger-outline" disabled={!!busy} onClick={() => setDialog('reject')}>
            Từ chối
          </Button>
          <Button
            variant="outline"
            disabled={!!busy || blocked}
            title={blockedTitle}
            onClick={async () => {
              const ok = await perform(
                'accept',
                () => acceptConnection(c.id, session),
                'Đã chấp nhận kết nối. Theo dõi ở tab Tiến trình.',
              )
              if (ok) setTab('progress')
            }}
          >
            {busy === 'accept' ? 'Đang gửi…' : 'Chấp nhận'}
          </Button>
        </>
      ) : (
        <Button variant="danger-outline" onClick={() => setDialog('withdraw')}>
          Rút yêu cầu
        </Button>
      )
  }

  const download = async (a: Attachment) => {
    if (!(await downloadAttachment(a))) toast.show('Tệp này thuộc dữ liệu mẫu nên không có nội dung để tải.', 'info')
  }
  const resend = async () => {
    setBusy('resend')
    try {
      const r = await resendConnectionMails(c.id, session)
      if (r === 'sent') toast.show('Đã gửi lại email thông báo.')
      else if (r === 'queued') toast.show('Email đang chờ gửi: máy chủ chưa cấu hình gửi email.', 'info')
      else if (r === 'failed') toast.show('Chưa gửi được email thông báo, vui lòng thử lại sau.', 'danger')
      else toast.show('Không còn email nào gửi lại được.', 'info')
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại', 'danger')
    } finally {
      setBusy(null)
    }
  }

  // Mục của tab Mô tả, đánh số theo thứ tự hiện (C-05, C-06: thư ngỏ / lời mời, thông tin nhóm, email thông báo)
  const invite = c.initiator === 'company'
  const sections: { title: string; body: ReactNode }[] = [
    { title: 'Bối cảnh & Mục tiêu hợp tác', body: <p>{c.context}</p> },
    ...(c.message && c.message.trim() !== c.context.trim()
      ? [
          {
            title: invite ? 'Lời mời của doanh nghiệp' : 'Thư ngỏ',
            body: <p className="whitespace-pre-line">{c.message}</p>,
          },
        ]
      : []),
    {
      title: invite && c.productId ? 'Sản phẩm của sinh viên' : 'Đề xuất kỹ thuật & Hồ sơ Proposal',
      body: (
        <>
          <p className="whitespace-pre-line">{c.proposal}</p>
          {c.attachment && (
            <div className="mt-3 flex items-center gap-3 rounded-control bg-surface-2 px-3 py-2.5">
              <span className="grid size-10 place-items-center rounded-lg bg-brand text-on-brand">
                <Icon name="file" size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-medium text-text">{c.attachment.name}</span>
                <span className="text-small text-text-3">{c.attachment.size}</span>
              </span>
              {/* UC1: tải hồ sơ proposal (Supabase: /attachments/<id> kiểm tra quyền; dữ liệu mẫu: tệp trong trình duyệt) */}
              {attachmentHref(c.attachment) ? (
                <a
                  href={attachmentHref(c.attachment)}
                  aria-label={`Tải ${c.attachment.name}`}
                  className="rounded-lg p-2 text-brand hover:bg-white"
                >
                  <Icon name="download" size={18} />
                </a>
              ) : (
                <button
                  type="button"
                  aria-label={`Tải ${c.attachment.name}`}
                  onClick={() => c.attachment && download(c.attachment)}
                  className="rounded-lg p-2 text-brand hover:bg-white"
                >
                  <Icon name="download" size={18} />
                </button>
              )}
            </div>
          )}
        </>
      ),
    },
    ...(c.teamInfo
      ? [
          {
            title: c.student.groupId ? 'Thông tin nhóm' : 'Thông tin sinh viên',
            body: <p className="whitespace-pre-line">{c.teamInfo}</p>,
          },
        ]
      : []),
    ...(c.resources.length > 0
      ? [
          {
            title: 'Tài nguyên & Hỗ trợ',
            body: c.resources.map((r, i) => (
              <p key={i}>
                <RichText text={r} />
              </p>
            )),
          },
        ]
      : []),
    ...(c.mails?.length
      ? [
          {
            title: 'Email thông báo',
            body: (
              <MailList
                c={c}
                session={session}
                companyName={company?.name ?? 'Doanh nghiệp'}
                onResend={resend}
                resending={busy === 'resend'}
              />
            ),
          },
        ]
      : []),
  ]

  const contacts = [
    {
      initials: company?.shortName.slice(0, 2) ?? '?',
      tone: 'solid' as const,
      name: company?.name ?? '',
      role: company?.representative.name ? `Đại diện: ${company.representative.name}` : 'Doanh nghiệp',
    },
    {
      initials: getInitials(partyName.replace(/^Nhóm\s+/i, '')),
      tone: 'brand' as const,
      name: partyName,
      role: c.student.groupId ? 'Nhóm sinh viên UIT' : 'Sinh viên UIT',
    },
  ]

  return (
    <>
      <Modal
        open={!!connectionId && !dialog}
        onClose={onClose}
        title="Chi tiết kết nối"
        size="lg"
        footer={footer}
        fixedHeight
        bodyClassName="!px-0 !pb-0"
      >
        <div className="flex items-start gap-3 px-4 sm:px-5">
          <div className="min-w-0 flex-1">
            <h3 className="font-heading text-heading font-bold text-text">{c.title}</h3>
            <p className="mt-1 flex items-center gap-1.5 text-small font-semibold text-text">
              <Avatar
                initials={company?.shortName}
                size="xs"
                shape="rounded"
                tone="solid"
                className="!rounded-[4px] text-[8px]"
              />
              {/* U-49: tên doanh nghiệp mở trang hồ sơ doanh nghiệp */}
              {company ? (
                <Link href={`/profiles/company/${company.id}`} className="hover:text-brand hover:underline">
                  {company.name}
                </Link>
              ) : null}
            </p>
            <p className="mt-0.5 text-small text-text-2">
              {formatDate(c.createdAt)}
              <span className="text-caption text-muted">
                {' '}
                · {direction === 'sent' ? 'Bạn đã gửi' : 'Bạn nhận được'}
              </span>
              {/* U-51: yêu cầu đang chờ: hạn bên nhận phải phản hồi */}
              {c.status === 'pending' && c.expiresAt && (
                <span className="text-caption font-semibold text-warning"> · Hạn phản hồi {formatDate(c.expiresAt)}</span>
              )}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <StatusBadge tone={status.tone} className="normal-case">
              {status.label}
            </StatusBadge>
            {menu.length > 0 && <Menu items={menu} />}
          </div>
        </div>
        {blocked && (
          <div className="mt-3 px-4 sm:px-5">
            <BusyNotice>
              <strong className="font-semibold">{joinNames(busyMembers.map((b) => b.name))}</strong>
              {c.student.groupId ? ` (thành viên ${partyName})` : ''} đang tham gia một kết nối khác nên chưa{' '}
              {c.initiator === 'company' ? 'đồng ý được lời mời' : 'chấp nhận được yêu cầu'} này. Mỗi sinh
              viên chỉ tham gia 1 kết nối đang triển khai.{' '}
              {companySide
                ? 'Bạn có thể từ chối, hoặc chờ kết nối kia kết thúc trong hạn phản hồi.'
                : 'Hãy chờ kết nối kia kết thúc trong hạn phản hồi, hoặc từ chối lời mời.'}
            </BusyNotice>
          </div>
        )}
        <div className="mt-3 border-b border-line px-4 sm:px-5">
          <TabBar
            variant="underline"
            className="border-0"
            activeKey={tab}
            onChange={(k) => setTab(k as 'desc' | 'progress')}
            items={[
              { key: 'desc', label: 'Mô tả' },
              { key: 'progress', label: 'Tiến trình' },
            ]}
          />
        </div>

        <div className="px-4 py-4 sm:px-5">
          {tab === 'desc' ? (
            <div className="flex flex-col gap-5">
              {(c.status === 'rejected' || c.status === 'cancelled') && (
                <div className="rounded-control border border-danger/30 bg-danger-soft px-4 py-3 text-small text-danger">
                  <strong className="font-semibold">
                    {c.status === 'rejected' ? 'Lý do từ chối: ' : 'Lý do hủy: '}
                  </strong>
                  {c.status === 'rejected' ? c.rejectReason : c.cancelReason}
                  {(c.rejectNote || c.cancelNote) && (
                    <p className="mt-1 text-text-2">{c.rejectNote || c.cancelNote}</p>
                  )}
                </div>
              )}
              {c.status === 'completed' && c.completion && (
                <div className="rounded-control border border-success/30 bg-success-soft px-4 py-3 text-small text-text">
                  <p className="flex items-center gap-1 font-semibold text-success">
                    Hoàn thành · Đánh giá
                    {Array.from({ length: 5 }, (_, i) => (
                      <Icon
                        key={i}
                        name="star"
                        size={14}
                        className={i < c.completion!.rating ? 'fill-current' : 'opacity-30'}
                      />
                    ))}
                  </p>
                  {c.completion.deliverable && (
                    <p className="mt-1">
                      <strong>Bàn giao:</strong> {c.completion.deliverable}
                    </p>
                  )}
                  {c.completion.result && <p>{c.completion.result}</p>}
                  {/* U-55: tệp sản phẩm hoàn thiện doanh nghiệp gửi kèm khi hoàn thành */}
                  {c.completion.deliverableFile && (
                    <div className="mt-2">
                      <AttachmentList items={[c.completion.deliverableFile]} signedIn />
                    </div>
                  )}
                  {c.completion.comment && (
                    <p className="mt-1 text-text-2 italic">“{c.completion.comment}”</p>
                  )}
                </div>
              )}
              {sections.map((x, i) => (
                <Section key={x.title} n={i + 1} title={x.title}>
                  {x.body}
                </Section>
              ))}
              <Section n={sections.length + 1} title="Liên hệ">
                <ul>
                  {contacts.map((p) => (
                    <li
                      key={p.name}
                      className="flex items-center gap-3 border-b border-line-2 py-2.5 last:border-0"
                    >
                      <Avatar name={p.name} initials={p.initials} tone={p.tone} size="lg" />
                      <span>
                        <span className="block text-body font-medium text-text">{p.name}</span>
                        <span className="block text-small text-text-3">{p.role}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
            </div>
          ) : (
            <ProgressTab
              c={c}
              companyName={company?.name ?? ''}
              partyName={partyName}
              companySide={companySide}
              canReport={canReport}
              onApprove={() =>
                perform(
                  'approve',
                  () => approveProposal(c.id, session),
                  'Đã phê duyệt proposal. Bắt đầu giai đoạn Thực hiện.',
                )
              }
              onRejectProposal={() => setDialog('reject-proposal')}
              // U-45: trước báo tiến độ xong không báo gì, lỗi cũng không báo
              onReport={() =>
                perform(
                  'progress',
                  () => reportProgress(c.id, session),
                  c.progress >= 100
                    ? 'Đã hoàn tất giai đoạn Thực hiện. Doanh nghiệp sẽ nghiệm thu và đánh giá.'
                    : `Đã báo cáo đạt ${Math.min(100, c.progress + 25)}% tiến độ.`,
                )
              }
              onComplete={() => setDialog('complete')}
              busy={busy === 'approve' || busy === 'progress'}
            />
          )}
        </div>
      </Modal>

      {/* ---- Từ chối yêu cầu / từ chối proposal (Figma 15) ---- */}
      <ReasonModal
        open={dialog === 'reject' || dialog === 'reject-proposal'}
        onClose={() => setDialog(null)}
        title={dialog === 'reject-proposal' ? 'Từ chối proposal' : 'Từ chối yêu cầu kết nối'}
        infoRows={infoRows(c, 'reject')}
        reasonLabel="Lý do từ chối"
        reasons={CONNECTION_REJECT_REASONS}
        noteLabel="Mô tả cụ thể"
        requiredMessage="Phải nhập lý do thì mới từ chối được yêu cầu kết nối"
        confirmLabel="Xác nhận từ chối"
        pending={busy === 'reject'}
        onSubmit={async (reason, note) => {
          const ok = await perform(
            'reject',
            () => rejectConnection(c.id, session, reason, note),
            dialog === 'reject-proposal' ? 'Đã từ chối proposal.' : 'Đã từ chối yêu cầu kết nối.',
            'info',
          )
          if (ok) setDialog(null)
        }}
      />

      {/* ---- Hủy kết nối (Figma 13 -> xác nhận Figma "4. Cửa sổ hủy kết nối") ---- */}
      <ReasonModal
        open={dialog === 'cancel'}
        onClose={() => setDialog(null)}
        title="Hủy kết nối"
        infoRows={infoRows(c, 'cancel')}
        reasonLabel="Lý do hủy"
        reasons={CONNECTION_CANCEL_REASONS}
        noteLabel="Mô tả thêm"
        notePlaceholder="Nêu cụ thể để nhóm sinh viên và nhà trường rút kinh nghiệm…"
        requiredMessage="Phải nhập lý do và đính kèm biên bản thì mới hủy được kết nối"
        confirmLabel="Xác nhận hủy kết nối"
        // U-45: quay lại từ bước xác nhận thì giữ lý do, ghi chú đã nhập (trước bị xóa trắng)
        initial={cancelDraft}
        extraValid={cancelFiles.length > 0}
        extra={
          <FormField label="Đính kèm biên bản/thỏa thuận dừng hợp tác" required>
            <FileDropzone
              compact
              multiple={false}
              value={cancelFiles}
              onChange={setCancelFiles}
              onError={(m) => toast.show(m, 'danger')}
            />
          </FormField>
        }
        onSubmit={(reason, note) => {
          setCancelDraft({ reason, note })
          setDialog('cancel-confirm')
        }}
      />
      <ConfirmDialog
        open={dialog === 'cancel-confirm'}
        onClose={() => setDialog('cancel')}
        title="Hủy kết nối"
        message="Bạn có chắc muốn hủy kết nối không?"
        cancelLabel="Không"
        confirmLabel="Có"
        loading={busy === 'cancel'}
        onConfirm={async () => {
          if (!cancelDraft) return
          // L-16: kèm biên bản thỏa thuận chấm dứt (chế độ BACKEND tải lên Storage trước khi hủy)
          const ok = await perform(
            'cancel',
            () => cancelConnection(c.id, session, cancelDraft.reason, cancelDraft.note, cancelFiles[0]),
            'Đã hủy kết nối.',
            'info',
          )
          // lỗi thì quay lại form lý do (giữ nội dung đã nhập) để thử lại
          setDialog(ok ? null : 'cancel')
          if (ok) {
            setCancelDraft(null)
            setCancelFiles([])
          }
        }}
      />

      {/* ---- Rút yêu cầu (Luồng 5) ---- */}
      <ConfirmDialog
        open={dialog === 'withdraw'}
        onClose={() => setDialog(null)}
        title="Rút yêu cầu kết nối"
        message="Yêu cầu sẽ bị xóa và bên nhận không thể phản hồi nữa. Bạn có chắc không?"
        confirmLabel="Rút yêu cầu"
        loading={busy === 'withdraw'}
        onConfirm={async () => {
          const ok = await perform('withdraw', () => withdrawConnection(c.id, session), 'Đã rút yêu cầu kết nối.', 'info')
          if (!ok) return
          setDialog(null)
          onClose()
        }}
      />

      <CompleteConnectionModal
        connection={c}
        open={dialog === 'complete'}
        onClose={() => setDialog(null)}
        pending={busy === 'complete'}
        onSubmit={async (v) => {
          const ok = await perform(
            'complete',
            () => completeConnection(c.id, session, v),
            'Kết nối đã hoàn thành. Cảm ơn bạn đã đánh giá!',
          )
          if (ok) setDialog(null)
        }}
      />

      <EditRequestModal
        connection={c}
        open={dialog === 'edit'}
        onClose={() => setDialog(null)}
        pending={busy === 'edit'}
        onSubmit={async (v) => {
          const ok = await perform('edit', () => updateConnectionRequest(c.id, session, v), 'Đã cập nhật nội dung yêu cầu.')
          if (ok) setDialog(null)
        }}
      />

      {/* ---- UC3: đồng ý / từ chối lời mời của doanh nghiệp ---- */}
      {c.status === 'pending' && canRespondInvitation(c, session) && (
        <>
          <AcceptInvitationModal
            open={dialog === 'invite-accept'}
            onClose={() => setDialog(null)}
            connection={c}
            session={session}
            onDone={() => setTab('progress')}
          />
          <RejectInvitationModal
            open={dialog === 'invite-reject'}
            onClose={() => setDialog(null)}
            connection={c}
            session={session}
          />
        </>
      )}
    </>
  )
}

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="font-heading text-subtitle font-semibold text-ink-2">
        {n}. {title}
      </h4>
      <div className="mt-2 flex flex-col gap-1 text-body leading-[1.7] text-text-2">{children}</div>
    </section>
  )
}

const MAIL_STATUS: Record<ConnectionMail['status'], { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  sent: { label: 'Đã gửi', tone: 'success' },
  pending: { label: 'Chờ gửi', tone: 'warning' },
  failed: { label: 'Gửi lỗi', tone: 'danger' },
}

/** C-06: email đã gửi kèm các thao tác của kết nối; email của mình chưa gửi được thì Gửi lại */
function MailList({
  c,
  session,
  companyName,
  onResend,
  resending,
}: {
  c: Connection
  session: Session
  companyName: string
  onResend: () => void
  resending: boolean
}) {
  const kindLabel = (m: ConnectionMail) =>
    m.kind === 'accept'
      ? 'Email đồng ý'
      : m.kind === 'reject'
        ? 'Email từ chối'
        : c.initiator === 'company'
          ? 'Email mời kết nối'
          : 'Email yêu cầu kết nối'
  const senderName = (id: string) =>
    id === c.companyId ? companyName : (read().students.find((s) => s.id === id)?.name ?? 'Sinh viên')
  return (
    <ul className="flex flex-col gap-2">
      {(c.mails ?? []).map((m) => {
        const st = MAIL_STATUS[m.status]
        const mine = m.senderId === session.userId
        return (
          <li key={m.id} className="rounded-control border border-line-2 px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-small font-semibold text-text">{kindLabel(m)}</span>
              <StatusBadge tone={st.tone} className="normal-case">
                {st.label}
              </StatusBadge>
              <span className="text-caption text-text-3">
                {mine ? 'Bạn' : senderName(m.senderId)} · {formatDate(m.sentAt ?? m.createdAt)} ·{' '}
                {m.recipientIds.length} người nhận
              </span>
              {mine && m.status !== 'sent' && (
                <Button size="sm" variant="outline" className="ml-auto" disabled={resending} onClick={onResend}>
                  {resending ? 'Đang gửi…' : 'Gửi lại'}
                </Button>
              )}
            </div>
            <details className="mt-1.5 text-small">
              <summary className="cursor-pointer font-medium text-brand">Xem nội dung</summary>
              <p className="mt-1.5 whitespace-pre-line text-text-2">{m.body}</p>
            </details>
          </li>
        )
      })}
    </ul>
  )
}

/* ------------------------------------------------------------------ */
/* Tab Tiến trình (Figma 11: DN có nút, SV chỉ xem)                     */
/* ------------------------------------------------------------------ */

function ProgressTab({
  c,
  companyName,
  partyName,
  companySide,
  canReport,
  onApprove,
  onRejectProposal,
  onReport,
  onComplete,
  busy,
}: {
  c: Connection
  companyName: string
  partyName: string
  companySide: boolean
  /** Trưởng nhóm (hoặc sinh viên của kết nối cá nhân) mới được cập nhật tiến độ */
  canReport: boolean
  onApprove: () => void
  onRejectProposal: () => void
  onReport: () => void
  onComplete: () => void
  busy: boolean
}) {
  if (c.status === 'pending') {
    return (
      <p className="rounded-control bg-surface-2 px-4 py-6 text-center text-body text-text-2">
        Tiến trình bắt đầu sau khi yêu cầu kết nối được chấp nhận.
      </p>
    )
  }
  if (c.status === 'rejected' || c.status === 'withdrawn') {
    return (
      <p className="rounded-control bg-surface-2 px-4 py-6 text-center text-body text-text-2">
        Kết nối đã kết thúc trước khi triển khai.
      </p>
    )
  }
  const done = c.status === 'completed'
  const stopped = c.status === 'cancelled'
  const stage = done ? 4 : c.stage

  const steps = [
    {
      title: 'Chờ phê duyệt',
      body: `Đang chờ phê duyệt đề xuất kỹ thuật và hồ sơ proposal từ ban lãnh đạo ${companyName}.`,
      action:
        stage === 1 && !stopped ? (
          companySide ? (
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                className="border-brand text-text"
                onClick={onRejectProposal}
                disabled={busy}
              >
                Từ chối
              </Button>
              <Button onClick={onApprove} disabled={busy}>
                Phê duyệt
              </Button>
            </div>
          ) : (
            <Button fullWidth disabled>
              Chờ phê duyệt
            </Button>
          )
        ) : null,
    },
    {
      title: 'Thực hiện',
      body: 'Thực hiện triển khai theo đề xuất đã duyệt. Trưởng nhóm (hoặc sinh viên thực hiện) cập nhật khi đạt 25%, 50%, 75% và 100% tiến độ.',
      extra: <ProgressBar value={stage > 2 ? 100 : stage === 2 ? c.progress : 0} className="mt-3" />,
      action:
        !stopped && stage <= 2 ? (
          canReport && stage === 2 ? (
            <Button fullWidth onClick={onReport} disabled={busy}>
              {c.progress >= 100
                ? 'Hoàn tất giai đoạn thực hiện'
                : `Báo cáo đạt ${Math.min(100, c.progress + 25)}% tiến độ`}
            </Button>
          ) : (
            <Button fullWidth disabled>
              {stage !== 2
                ? 'Hoàn tất giai đoạn 1'
                : companySide
                  ? c.student.groupId
                    ? 'Chờ nhóm sinh viên cập nhật tiến độ'
                    : 'Chờ sinh viên cập nhật tiến độ'
                  : 'Chờ trưởng nhóm cập nhật tiến độ'}
            </Button>
          )
        ) : null,
    },
    {
      title: 'Kết thúc',
      body: `Bàn giao sản phẩm cuối cùng và tiến hành đánh giá hai chiều giữa ${companyName} và ${partyName}.`,
      extra: (
        <ul className="mt-3 flex flex-col gap-2">
          {['Báo cáo kết quả thử nghiệm', 'Mã nguồn & tài liệu', 'Phiếu đánh giá hợp tác'].map((t) => (
            <li key={t} className="flex items-center gap-2 text-body text-text-2">
              <Icon
                name="check-circle"
                size={18}
                className={stage >= 3 ? 'text-success' : 'text-success/50'}
              />
              {t}
            </li>
          ))}
        </ul>
      ),
      action:
        !stopped && !done ? (
          companySide && stage === 3 ? (
            <Button fullWidth onClick={onComplete}>
              Hoàn tất
            </Button>
          ) : (
            <Button fullWidth disabled>
              {stage === 3 ? 'Chờ doanh nghiệp xác nhận hoàn tất' : 'Hoàn tất'}
            </Button>
          )
        ) : null,
    },
  ]

  return (
    <ol className="relative flex flex-col gap-2">
      {stopped && (
        <li className="mb-2 rounded-control border border-danger/30 bg-danger-soft px-4 py-3 text-small text-danger">
          Kết nối đã bị hủy ở giai đoạn {c.stage}: {c.cancelReason}
        </li>
      )}
      {steps.map((s, i) => {
        const n = i + 1
        const active = n === stage && !stopped
        const passed = n < stage
        return (
          <li key={s.title} className="relative flex gap-4 pb-4">
            {n < steps.length && (
              <span
                aria-hidden
                className={`absolute top-7 left-[13px] h-[calc(100%-20px)] w-0.5 ${passed ? 'bg-brand' : 'bg-line-2'}`}
              />
            )}
            <span
              className={`relative z-[1] grid size-7 shrink-0 place-items-center rounded-full text-caption font-semibold ${
                passed
                  ? 'bg-brand text-on-brand'
                  : active
                    ? 'bg-brand text-on-brand ring-4 ring-brand-soft'
                    : 'bg-surface-2 text-text-3'
              }`}
            >
              {passed ? <Icon name="check" size={14} strokeWidth={3} /> : n}
            </span>
            <div
              className={`min-w-0 flex-1 ${active ? 'rounded-card border border-brand-soft p-4 shadow-card' : 'pt-0.5'}`}
            >
              <p className={`font-heading text-subtitle font-bold ${active ? 'text-brand' : 'text-ink'}`}>
                {s.title}
              </p>
              <p className="mt-2 text-body text-text-2">{s.body}</p>
              {s.extra}
              {s.action && <div className="mt-4">{s.action}</div>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
