import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getProblem } from '@/lib/queries/posts';
import { getAttachmentLimits, getConnectionTtlOptions } from '@/lib/queries/catalog';
import { listMyTeams, listTeamItems } from '@/lib/queries/teams';
import { COLLABORATION_TYPE_LABEL, REVIEW_STATUS_LABEL, SOLVE_STATUS_LABEL } from '@/lib/constants';
import { daysLeft, formatDate, formatDateTime, formatVnd } from '@/lib/utils';
import { ActionForm } from '@/components/forms/action-form';
import { AttachmentUploader } from '@/components/connections/attachment-uploader';
import { ConnectionRequestForm } from '@/components/connections/connection-request-form';
import { Card, KeyValue, Loading, PageTitle, StatusBadge, TagList } from '@/components/ui';
import { deletePostAction, resubmitPostAction, setPostHiddenAction } from '../../post-actions';

const CONTENT_TITLE = { requirement: 'Yêu cầu', deliverable: 'Sản phẩm bàn giao', benefit: 'Quyền lợi' } as const;

// Chức năng 8 — Trang chi tiết bài toán (luôn kèm doanh nghiệp đăng và người đại diện).
// Sinh viên có "Tạo kết nối" (cá nhân hoặc theo nhóm mình làm trưởng); chủ bài thấy trạng thái duyệt, sửa, đăng lại, ẩn, xóa.
export default function ProblemPage(props: PageProps<'/problems/[id]'>) {
  return <Suspense fallback={<Loading />}><ProblemDetail params={props.params} /></Suspense>;
}

async function ProblemDetail({ params }: { params: PageProps<'/problems/[id]'>['params'] }) {
  const profile = await requireRole();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const post = await getProblem(db, id);
  if (!post) notFound();
  const problem = post.problem;
  const company = problem.Company;
  const isOwner = company?.owner_id === profile.id;
  const extra = (problem.extra ?? {}) as { background?: string; constraints?: string };
  const review = post.latestReview;
  const left = daysLeft(problem.deadline_on);
  const limits = await getAttachmentLimits(db);

  let connect = null;
  if (profile.role === 'student' && post.review_status === 'approved' && problem.solve_status === 'open' && !post.deleted_at && left >= 0) {
    const teams = await listMyTeams(db, profile.id);
    const [ttl, itemLists] = await Promise.all([
      getConnectionTtlOptions(db),
      Promise.all(teams.map((t) => listTeamItems(db, t.id, true).then((items) => items.map((i) => ({ ...i, team: t.name }))))),
    ]);
    connect = (
      <ConnectionRequestForm mode="student" problemId={post.id}
        teamOptions={teams.filter((t) => t.my_role === 'leader').map((t) => ({ value: t.id, label: t.name }))}
        itemOptions={itemLists.flat().map((i) => ({ value: i.id, label: `${i.title} (${i.team})` }))}
        ttlOptions={ttl.options} defaultTtl={ttl.defaultDays} maxMb={limits.connectionMaxMb} allowedMime={limits.allowedMime}
        targetLabel={`Gửi yêu cầu thực hiện bài toán “${post.title}” tới ${company?.name}.`} />
    );
  }

  const content = (kind: keyof typeof CONTENT_TITLE) =>
    post.PostContentItem.filter((c) => c.content_kind === kind).sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="space-y-5">
      <PageTitle actions={connect}>{post.title}</PageTitle>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-gray-600">{post.post_code}</span>
        <StatusBadge status={problem.solve_status} label={SOLVE_STATUS_LABEL[problem.solve_status]} />
        {isOwner && <StatusBadge status={post.review_status} label={REVIEW_STATUS_LABEL[post.review_status]} />}
        {isOwner && post.hidden_at && <StatusBadge status="expired" label="Đã ẩn" />}
        <TagList tags={post.PostTag} />
      </div>
      {isOwner && review?.status === 'rejected' && (
        <p className="rounded bg-red-50 p-3 text-sm">
          Lần gửi {String(review.submission_no).padStart(2, '0')} bị từ chối: {review.ReasonOption?.label} — {review.reason_note}
          {!review.allow_resubmit && ' (không được gửi duyệt lại)'}
        </p>
      )}

      <Card>
        <p className="mb-2 font-medium">{post.summary}</p>
        <p className="mb-3 whitespace-pre-line text-sm">{post.description}</p>
        <KeyValue items={[
          ['Hình thức hợp tác', COLLABORATION_TYPE_LABEL[problem.collaboration_type]],
          ['Thời hạn nhận hồ sơ', `${formatDate(problem.deadline_on)}${left >= 0 ? ` (còn ${left} ngày)` : ' (đã hết hạn)'}`],
          ['Quy mô nhóm', `${problem.team_size_min}–${problem.team_size_max} người`],
          ['Kinh phí hỗ trợ', problem.funding_amount_vnd != null ? formatVnd(problem.funding_amount_vnd) : 'Không có'],
          ['Ước lượng thời gian', problem.estimated_duration_days ? `${problem.estimated_duration_days} ngày` : '—'],
          ['Ngày đăng', formatDate(post.published_at)],
          ['Lượt xem', post.view_count],
          ...(extra.background ? [['Bối cảnh', extra.background] as [string, React.ReactNode]] : []),
          ...(extra.constraints ? [['Ràng buộc kỹ thuật', extra.constraints] as [string, React.ReactNode]] : []),
        ]} />
      </Card>

      {(Object.keys(CONTENT_TITLE) as Array<keyof typeof CONTENT_TITLE>).map((k) => content(k).length > 0 && (
        <section key={k}>
          <h2 className="mb-1 font-semibold">{CONTENT_TITLE[k]}</h2>
          <ul className="list-disc pl-5 text-sm">
            {content(k).map((c) => <li key={c.id}><span className="font-medium">{c.title}</span>{c.description && ` — ${c.description}`}</li>)}
          </ul>
        </section>
      ))}

      {company && (
        <Card>
          <h2 className="mb-2 font-semibold">Doanh nghiệp đăng: {company.name}</h2>
          <KeyValue items={[
            ['Giới thiệu ngắn', company.short_description],
            ['Website', company.website && <a href={company.website} target="_blank" rel="noopener noreferrer" className="underline">{company.website}</a>],
            ['Email liên hệ', company.contact_email],
            ['Điện thoại', company.phone],
            ['Đối tác từ năm', company.partner_since_year],
            ['Người đại diện', [company.representative_name, company.representative_title].filter(Boolean).join(' — ')],
            ['Giới thiệu', company.description],
          ]} />
        </Card>
      )}

      <section>
        <h2 className="mb-1 font-semibold">Tài liệu đính kèm</h2>
        <ul className="mb-2 text-sm">
          {post.Attachment.length === 0 && <li className="text-gray-600">Chưa có tệp</li>}
          {post.Attachment.map((a) => (
            <li key={a.id}>
              {a.external_url
                ? <a href={a.external_url} target="_blank" rel="noopener noreferrer" className="underline">{a.label ?? a.external_url}</a>
                : <a href={`/attachments/${a.id}`} className="underline">{a.label ?? a.file_name}</a>}
              <span className="text-gray-600"> · {formatDateTime(a.created_at)}</span>
            </li>
          ))}
        </ul>
        {isOwner && !post.deleted_at && (
          <AttachmentUploader target="post" targetId={post.id} kind="post_file" label="Thêm tài liệu" maxMb={limits.postMaxMb} allowedMime={limits.allowedMime} />
        )}
      </section>

      {isOwner && !post.deleted_at && (
        <section className="flex flex-wrap items-start gap-4">
          {problem.solve_status === 'open' && (review?.status !== 'rejected' || review.allow_resubmit) && (
            <Link href={`/problems/${post.id}/edit`} className="rounded border px-4 py-2 text-sm">Chỉnh sửa (Publish lại)</Link>
          )}
          {(post.review_status === 'expired' || (post.review_status === 'rejected' && review?.allow_resubmit)) && (
            <ActionForm action={resubmitPostAction} submitLabel="Đăng lại"><input type="hidden" name="id" value={post.id} /></ActionForm>
          )}
          <ActionForm action={setPostHiddenAction.bind(null, post.id, !post.hidden_at)} submitLabel={post.hidden_at ? 'Hiện lại' : 'Ẩn bài'} />
          {problem.solve_status !== 'in_progress' && <ActionForm action={deletePostAction.bind(null, post.id)} submitLabel="Xóa bài toán" danger />}
        </section>
      )}
    </div>
  );
}
