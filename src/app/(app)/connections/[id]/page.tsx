import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getConnection } from '@/lib/queries/connections';
import { getAttachmentLimits, listReasonOptions } from '@/lib/queries/catalog';
import { one } from '@/lib/queries/posts';
import { CONNECTION_STATUS_LABEL, POST_TYPE_LABEL } from '@/lib/constants';
import { formatDate, formatDateTime, formatVnd } from '@/lib/utils';
import { ActionForm, Field, SelectField } from '@/components/forms/action-form';
import { AttachmentUploader } from '@/components/connections/attachment-uploader';
import { Card, KeyValue, Loading, PageTitle, StatusBadge } from '@/components/ui';
import {
  completeMilestoneAction, endConnectionAction, extendConnectionAction, respondConnectionAction, withdrawConnectionAction,
} from '../actions';

const ATTACHMENT_KIND_LABEL: Record<string, string> = {
  proposal: 'Đề xuất', deliverable: 'Bàn giao', termination_agreement: 'Biên bản dừng', handover_photo: 'Ảnh bàn giao', post_file: 'Tệp',
};

// Chi tiết một kết nối (cá nhân hoặc theo nhóm): hai bên, đề xuất, phản hồi (đồng ý / từ chối kèm lý do), rút yêu cầu,
// mốc tiến độ (doanh nghiệp xác nhận lần lượt), kết thúc (hoàn thành / dừng kèm lý do), gia hạn, tệp đính kèm, liên hệ.
// Nút chỉ hiện đúng vai trò + trạng thái; RPC vẫn kiểm tra lại quyền và hiển thị lỗi tiếng Việt.
export default function ConnectionPage(props: PageProps<'/connections/[id]'>) {
  return <Suspense fallback={<Loading />}><ConnectionDetail params={props.params} /></Suspense>;
}

async function ConnectionDetail({ params }: { params: PageProps<'/connections/[id]'>['params'] }) {
  const profile = await requireRole();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const c = await getConnection(db, id);
  if (!c) notFound();

  const problem = c.BusinessProblem;
  const problemTitle = one(problem?.Post)?.title ?? 'Bài toán';
  const company = problem?.Company;
  const members = (c.StudentTeam?.TeamMember ?? []).filter((m) => m.membership_status === 'active' && m.Profile);
  const isCompanyOwner = company?.owner_id === profile.id;
  const myMembership = members.find((m) => m.Profile!.id === profile.id);
  const isTeamLeader = myMembership?.member_role === 'leader';
  const isApplicant = c.applicant_id === profile.id;
  const studentSideLead = c.applicant_type === 'individual' ? isApplicant : isTeamLeader;
  const isRecipient = c.status === 'pending' && (c.direction === 'team_to_company' ? isCompanyOwner : studentSideLead);
  const isSender = c.status === 'pending' && (c.requested_by === profile.id || (c.direction === 'team_to_company' ? studentSideLead : isCompanyOwner));
  const isParty = isCompanyOwner || !!myMembership || isApplicant;
  const open = c.status === 'pending' || c.status === 'in_progress';

  const [limits, rejectReasons, cancelReasons] = await Promise.all([
    getAttachmentLimits(db),
    isRecipient ? listReasonOptions(db, 'connection_rejection') : Promise.resolve([]),
    isCompanyOwner && c.status === 'in_progress' ? listReasonOptions(db, 'connection_cancellation') : Promise.resolve([]),
  ]);
  const nextMilestone = c.milestones.find((m) => m.status === 'pending');
  const partnerName = c.applicant_type === 'individual' ? c.applicant?.full_name : c.StudentTeam?.name;

  return (
    <div className="space-y-5">
      <PageTitle>Kết nối: {problemTitle}</PageTitle>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge status={c.status} label={CONNECTION_STATUS_LABEL[c.status]} />
        <span className="text-gray-600">
          {c.direction === 'team_to_company' ? 'Sinh viên gửi tới doanh nghiệp' : 'Doanh nghiệp mời sinh viên'}
          {' · '}{c.applicant_type === 'individual' ? 'Kết nối cá nhân' : 'Kết nối theo nhóm'}
        </span>
      </div>
      {(c.status === 'rejected' || c.status === 'cancelled') && (c.ReasonOption || c.reason_note) && (
        <p className="rounded bg-red-50 p-3 text-sm">Lý do: {[c.ReasonOption?.label, c.reason_note].filter(Boolean).join(' — ')}</p>
      )}

      <Card>
        <KeyValue items={[
          ['Bài toán', problem && <Link href={`/problems/${problem.id}`} className="underline">{problemTitle}</Link>],
          ['Doanh nghiệp', company?.name],
          [c.applicant_type === 'individual' ? 'Sinh viên' : 'Nhóm', c.applicant_type === 'individual'
            ? c.applicant && `${c.applicant.full_name}${c.applicant.student_code ? ` (${c.applicant.student_code})` : ''}`
            : c.StudentTeam && <Link href={`/teams/${c.StudentTeam.id}`} className="underline">{c.StudentTeam.name}</Link>],
          ['Sản phẩm giới thiệu', c.item && <Link href={`/portfolio/${c.item.id}`} className="underline">{c.item.title} ({POST_TYPE_LABEL[c.item.post_type]})</Link>],
          ['Kinh phí bài toán', problem?.funding_amount_vnd != null ? formatVnd(problem.funding_amount_vnd) : null],
          ['Khởi tạo', formatDateTime(c.created_at)],
          ['Hạn phản hồi', formatDateTime(c.expires_at)],
          ['Phản hồi lúc', formatDateTime(c.responded_at)],
          ['Bắt đầu thực hiện', formatDate(c.started_at)],
          ['Dự kiến hoàn thành', formatDate(c.expected_end_at)],
          ['Kết thúc', formatDate(c.ended_at)],
          ...(c.deliverable_name ? [['Sản phẩm bàn giao', c.deliverable_name] as [string, React.ReactNode]] : []),
          ...(c.outcome_summary ? [['Kết quả đạt được', c.outcome_summary] as [string, React.ReactNode]] : []),
        ]} />
      </Card>

      <section className="space-y-2">
        <h2 className="font-semibold">Đề xuất hợp tác</h2>
        {([['Thư ngỏ', c.message], ['Bối cảnh & mục tiêu', c.context_goal], ['Đề xuất kỹ thuật', c.technical_proposal], ['Tài nguyên & hỗ trợ', c.resources_support]] as const)
          .filter(([, v]) => v).map(([k, v]) => (
            <div key={k}><p className="text-sm font-medium">{k}</p><p className="whitespace-pre-line text-sm">{v}</p></div>
          ))}
        {!c.message && !c.context_goal && !c.technical_proposal && !c.resources_support && <p className="text-sm text-gray-600">Không có nội dung đề xuất</p>}
      </section>

      {(c.status === 'in_progress' || c.status === 'completed') && c.milestones.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Tiến độ: {c.progress}%</h2>
          <div className="mb-3 h-2 w-full rounded bg-gray-200"><div className="h-2 rounded bg-blue-700" style={{ width: `${c.progress}%` }} /></div>
          <ol className="space-y-2 text-sm">
            {c.milestones.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{m.seq}. {m.title} ({m.target_percent}%)</span>
                {m.status === 'completed'
                  ? <span className="text-green-700">Đã xác nhận {formatDate(m.completed_at)}{m.disbursement_amount_vnd != null && ` · giải ngân ${formatVnd(m.disbursement_amount_vnd)}`}</span>
                  : <span className="text-gray-600">Chưa hoàn thành</span>}
                {isCompanyOwner && c.status === 'in_progress' && nextMilestone?.id === m.id && (
                  <ActionForm action={completeMilestoneAction} submitLabel="Xác nhận mốc" className="flex items-end gap-2">
                    <input type="hidden" name="milestoneId" value={m.id} /><input type="hidden" name="connectionId" value={c.id} />
                    <Field label="Giải ngân (VNĐ, không bắt buộc)" name="disbursementVnd" type="number" min={0} step={1000} />
                  </ActionForm>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-semibold">Tệp / liên kết đính kèm</h2>
        <ul className="mb-2 space-y-1 text-sm">
          {c.Attachment.length === 0 && <li className="text-gray-600">Chưa có đính kèm</li>}
          {c.Attachment.map((a) => (
            <li key={a.id}>
              {ATTACHMENT_KIND_LABEL[a.attachment_kind] ?? a.attachment_kind}:{' '}
              {a.external_url
                ? <a href={a.external_url} target="_blank" rel="noopener noreferrer" className="underline">{a.label ?? a.external_url}</a>
                : <a href={`/attachments/${a.id}`} className="underline">{a.label ?? a.file_name}</a>}
              <span className="text-gray-600"> · {formatDateTime(a.created_at)}</span>
            </li>
          ))}
        </ul>
        {isParty && open && (
          <div className="flex flex-wrap gap-6">
            <AttachmentUploader target="connection" targetId={c.id} kind="proposal" label="Thêm đề xuất" maxMb={limits.connectionMaxMb} allowedMime={limits.allowedMime} />
            {c.status === 'in_progress' && (
              <AttachmentUploader target="connection" targetId={c.id} kind="deliverable" label="Thêm sản phẩm bàn giao" maxMb={limits.connectionMaxMb} allowedMime={limits.allowedMime} />
            )}
          </div>
        )}
      </section>

      {isParty && c.ConnectionParticipant.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Người tham gia & liên hệ</h2>
          <ul className="text-sm">
            {c.ConnectionParticipant.map((pt) => pt.Profile && (
              <li key={pt.Profile.id}>
                {pt.Profile.full_name} <span className="text-gray-600">({pt.participant_role === 'company_rep' ? 'đại diện doanh nghiệp' : pt.participant_role === 'advisor' ? 'giảng viên hướng dẫn' : 'sinh viên'})</span>
                {(pt.Profile.contact_email || pt.Profile.phone) && `: ${[pt.Profile.contact_email, pt.Profile.phone].filter(Boolean).join(' · ')}`}
              </li>
            ))}
          </ul>
          {company?.representative_name && (
            <p className="mt-1 text-sm">Đại diện {company.name}: {[company.representative_name, company.representative_title, company.representative_email, company.representative_phone].filter(Boolean).join(' · ')}</p>
          )}
        </section>
      )}

      {isRecipient && (
        <Card>
          <h2 className="mb-2 font-semibold">Phản hồi {c.direction === 'team_to_company' ? `yêu cầu của ${partnerName}` : `lời mời của ${company?.name}`}</h2>
          <ActionForm action={respondConnectionAction} submitLabel="Gửi phản hồi">
            <input type="hidden" name="id" value={c.id} />
            <fieldset className="flex gap-4 text-sm">
              <legend className="sr-only">Quyết định</legend>
              <label><input type="radio" name="decision" value="accept" /> Đồng ý</label>
              <label><input type="radio" name="decision" value="reject" /> Từ chối</label>
            </fieldset>
            <SelectField label="Lý do từ chối (bắt buộc khi từ chối)" name="reasonOptionId" options={rejectReasons.map((r) => ({ value: r.id, label: r.label }))} />
            <Field label="Ghi chú lý do (bắt buộc khi từ chối)" name="reasonNote" textarea />
          </ActionForm>
        </Card>
      )}

      {isSender && !isRecipient && (
        <ActionForm action={withdrawConnectionAction.bind(null, c.id)} submitLabel="Rút yêu cầu" danger />
      )}

      {isCompanyOwner && c.status === 'in_progress' && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <h2 className="mb-2 font-semibold">Hoàn thành kết nối</h2>
            <p className="mb-2 text-xs text-gray-600">Cần xác nhận đủ các mốc tiến độ trước.</p>
            <ActionForm action={endConnectionAction} submitLabel="Hoàn thành">
              <input type="hidden" name="id" value={c.id} /><input type="hidden" name="outcome" value="completed" />
              <Field label="Tên sản phẩm bàn giao" name="deliverableName" required />
              <Field label="Kết quả đạt được" name="outcomeSummary" textarea />
              <Field label="Liên kết sản phẩm bàn giao" name="deliverableUrl" type="url" placeholder="https://" />
            </ActionForm>
          </Card>
          <Card>
            <h2 className="mb-2 font-semibold">Dừng kết nối</h2>
            <ActionForm action={endConnectionAction} submitLabel="Dừng kết nối" danger>
              <input type="hidden" name="id" value={c.id} /><input type="hidden" name="outcome" value="cancelled" />
              <SelectField label="Lý do dừng" name="reasonOptionId" required options={cancelReasons.map((r) => ({ value: r.id, label: r.label }))} />
              <Field label="Ghi chú lý do" name="reasonNote" textarea required />
            </ActionForm>
          </Card>
          <Card>
            <h2 className="mb-2 font-semibold">Gia hạn thời gian thực hiện</h2>
            <p className="mb-2 text-sm text-gray-600">Hạn hiện tại: {formatDate(c.expected_end_at)}</p>
            <ActionForm action={extendConnectionAction} submitLabel="Gia hạn">
              <input type="hidden" name="id" value={c.id} />
              <Field label="Hạn mới" name="newEnd" type="date" required />
            </ActionForm>
          </Card>
        </div>
      )}
    </div>
  );
}
