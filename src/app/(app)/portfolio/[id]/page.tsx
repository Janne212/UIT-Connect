import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getPortfolioItem, listOpenCompanyProblems } from '@/lib/queries/posts';
import { getMyCompany } from '@/lib/queries/companies';
import { getAttachmentLimits, getConnectionTtlOptions } from '@/lib/queries/catalog';
import { POST_TYPE_LABEL, PROJECT_FORM_LABEL, REVIEW_STATUS_LABEL } from '@/lib/constants';
import { recordPostView } from '@/lib/services/posts';
import { formatDate, formatDateTime } from '@/lib/utils';
import { ActionForm } from '@/components/forms/action-form';
import { AttachmentUploader } from '@/components/connections/attachment-uploader';
import { ConnectionRequestForm } from '@/components/connections/connection-request-form';
import { Card, KeyValue, Loading, PageTitle, StatusBadge, TagList } from '@/components/ui';
import { deletePostAction, resubmitPostAction, setPostHiddenAction } from '../../post-actions';

type Link_ = { type?: string; label?: string; url?: string };

// Chức năng 7 — Trang chi tiết project/product/paper (kèm nhóm, thành viên, tác giả, GVHD, kết quả nổi bật, tệp).
// Doanh nghiệp có "Tạo kết nối"; người đăng thấy trạng thái duyệt, sửa, gửi duyệt lại, ẩn, xóa, tải tệp minh chứng.
export default function PortfolioItemPage(props: PageProps<'/portfolio/[id]'>) {
  return <Suspense fallback={<Loading />}><ItemDetail params={props.params} /></Suspense>;
}

async function ItemDetail({ params }: { params: PageProps<'/portfolio/[id]'>['params'] }) {
  const profile = await requireRole();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const post = await getPortfolioItem(db, id);
  if (!post) notFound(); // RLS trả 0 dòng (chưa duyệt / không có quyền) cũng về 404
  const item = post.item;
  const members = (item.StudentTeam?.TeamMember ?? []).filter((m) => m.membership_status === 'active' && m.Profile);
  const isMember = members.some((m) => m.Profile?.id === profile.id);
  const isOwner = post.created_by === profile.id; // theo logic: người đăng là chủ bài
  const authors = new Set(item.ItemMember.map((m) => m.profile_id));
  const highlights = post.PostContentItem.filter((c) => c.content_kind === 'highlight').sort((a, b) => a.sort_order - b.sort_order);
  const links = (Array.isArray(item.links) ? item.links : []) as Link_[];
  const review = post.latestReview;
  const limits = await getAttachmentLimits(db);
  if (!isOwner) await recordPostView(db, post.id);

  let connect = null;
  if (profile.role === 'company' && post.review_status === 'approved') {
    const company = await getMyCompany(db, profile.id);
    const [problems, ttl] = await Promise.all([company ? listOpenCompanyProblems(db, company.id) : Promise.resolve([]), getConnectionTtlOptions(db)]);
    connect = problems.length
      ? <ConnectionRequestForm mode="company" teamId={item.team_id} itemId={post.id}
          problemOptions={problems.map((p) => ({ value: p.id, label: p.title }))} ttlOptions={ttl.options} defaultTtl={ttl.defaultDays}
          maxMb={limits.connectionMaxMb} allowedMime={limits.allowedMime}
          targetLabel={`Mời nhóm “${item.StudentTeam?.name}” (sản phẩm “${post.title}”) giải quyết bài toán của bạn.`} />
      : <p className="text-sm text-gray-600">Cần có bài toán đã đăng và đang mở để gửi lời mời. <Link href="/problems/new" className="underline">Đăng bài toán</Link></p>;
  }

  return (
    <div className="space-y-5">
      <PageTitle actions={connect}>{post.title}</PageTitle>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-gray-600">{post.post_code}</span>
        <StatusBadge status="open" label={POST_TYPE_LABEL[post.post_type]} />
        {(isOwner || isMember) && <StatusBadge status={post.review_status} label={REVIEW_STATUS_LABEL[post.review_status]} />}
        {isOwner && post.hidden_at && <StatusBadge status="expired" label="Đã ẩn" />}
        <TagList tags={post.PostTag} />
      </div>
      {isOwner && review && review.status === 'rejected' && (
        <p className="rounded bg-red-50 p-3 text-sm">
          Lần gửi {String(review.submission_no).padStart(2, '0')} bị từ chối: {review.ReasonOption?.label} — {review.reason_note}
          {!review.allow_resubmit && ' (không được gửi duyệt lại)'}
        </p>
      )}

      <Card>
        <p className="mb-2 font-medium">{post.summary}</p>
        <p className="mb-3 whitespace-pre-line text-sm">{post.description}</p>
        <KeyValue items={[
          ...(item.project_form ? [['Hình thức', PROJECT_FORM_LABEL[item.project_form]] as [string, React.ReactNode]] : []),
          ['Thời gian', `${formatDate(item.started_on)} – ${item.finished_on ? formatDate(item.finished_on) : 'đang thực hiện'}`],
          ['Khoa', item.Faculty?.name],
          ['Ngày đăng', formatDate(post.published_at)],
          ['Lượt xem', post.view_count],
          ...(post.parent ? [['Thuộc project', <Link key="p" href={`/portfolio/${post.parent.id}`} className="underline">{post.parent.title}</Link>] as [string, React.ReactNode]] : []),
          ...(item.advisor ? [['Giảng viên hướng dẫn', [item.advisor.academic_title, item.advisor.full_name].filter(Boolean).join(' ')] as [string, React.ReactNode]] : []),
          ...(item.paper_application ? [['Ứng dụng thực tiễn', item.paper_application] as [string, React.ReactNode]] : []),
        ]} />
      </Card>

      {highlights.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Kết quả nổi bật</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {highlights.map((h) => <li key={h.id}><Card><p className="text-xl font-semibold">{h.metric_value}</p><p className="text-sm">{h.title}</p></Card></li>)}
          </ul>
        </section>
      )}

      {links.length > 0 && (
        <section>
          <h2 className="mb-1 font-semibold">Liên kết</h2>
          <ul className="list-disc pl-5 text-sm">
            {links.map((l, i) => l.url && <li key={i}><a href={l.url} target="_blank" rel="noopener noreferrer" className="underline">{l.label || l.url}</a></li>)}
          </ul>
        </section>
      )}

      {post.children.length > 0 && (
        <section>
          <h2 className="mb-1 font-semibold">Product / paper thuộc project</h2>
          <ul className="list-disc pl-5 text-sm">{post.children.map((c) => <li key={c.id}><Link href={`/portfolio/${c.id}`} className="underline">{c.title}</Link> ({c.post_type})</li>)}</ul>
        </section>
      )}

      <section>
        <h2 className="mb-1 font-semibold">Nhóm thực hiện: <Link href={`/teams/${item.team_id}`} className="underline">{item.StudentTeam?.name}</Link></h2>
        <ul className="text-sm">
          {members.map((m) => m.Profile && (
            <li key={m.Profile.id}>
              {m.Profile.full_name}{m.member_role === 'leader' && ' (trưởng nhóm)'}{authors.has(m.Profile.id) && ' · tác giả'}
              {m.Profile.major && <span className="text-gray-600"> · {m.Profile.major} {m.Profile.cohort}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-1 font-semibold">Tệp minh chứng</h2>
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
          <AttachmentUploader target="post" targetId={post.id} kind="post_file" label="Thêm tệp minh chứng" maxMb={limits.postMaxMb} allowedMime={limits.allowedMime} />
        )}
      </section>

      {isOwner && !post.deleted_at && (
        <section className="flex flex-wrap items-start gap-4">
          <Link href={`/portfolio/${post.id}/edit`} className="rounded border px-4 py-2 text-sm">Chỉnh sửa</Link>
          {(post.review_status === 'expired' || (post.review_status === 'rejected' && review?.allow_resubmit)) && (
            <ActionForm action={resubmitPostAction} submitLabel="Gửi duyệt lại"><input type="hidden" name="id" value={post.id} /></ActionForm>
          )}
          <ActionForm action={setPostHiddenAction.bind(null, post.id, !post.hidden_at)} submitLabel={post.hidden_at ? 'Hiện lại' : 'Ẩn bài'} />
          <ActionForm action={deletePostAction.bind(null, post.id)} submitLabel="Xóa bài đăng" danger />
        </section>
      )}
    </div>
  );
}
