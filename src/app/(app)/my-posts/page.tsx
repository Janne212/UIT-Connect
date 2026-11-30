import Link from 'next/link';
import { Suspense } from 'react';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getPublishBoard } from '@/lib/queries/tracking';
import { REVIEW_STATUSES, REVIEW_STATUS_LABEL } from '@/lib/constants';
import { formatDate, formatDateTime } from '@/lib/utils';
import { ActionForm } from '@/components/forms/action-form';
import { Empty, Loading, PageTitle, StatusBadge } from '@/components/ui';
import type { ReviewStatus } from '@/types';
import { resubmitPostAction } from '../post-actions';

// Chức năng 5a — Bảng theo dõi trạng thái publish: chờ duyệt (hạn duyệt), hết hạn (đăng lại),
// bị từ chối (lý do, gửi lại nếu được phép), đã đăng. Sinh viên thấy bài của các nhóm mình; doanh nghiệp thấy bài toán của công ty.
export default function MyPostsPage(props: PageProps<'/my-posts'>) {
  return <Suspense fallback={<Loading />}><Board searchParams={props.searchParams} /></Suspense>;
}

async function Board({ searchParams }: { searchParams: PageProps<'/my-posts'>['searchParams'] }) {
  const profile = await requireRole('student', 'company');
  const sp = await searchParams;
  const status = REVIEW_STATUSES.includes(sp.status as ReviewStatus) ? (sp.status as ReviewStatus) : undefined;
  const rows = await getPublishBoard(await createClient(), { id: profile.id, role: profile.role }, status);
  const created = typeof sp.created === 'string' ? sp.created : null;

  return (
    <>
      <PageTitle actions={
        <Link href={profile.role === 'company' ? '/problems/new' : '/portfolio/new'} className="rounded bg-blue-700 px-4 py-2 text-sm text-white">
          {profile.role === 'company' ? 'Đăng bài toán' : 'Thêm project / product / paper'}
        </Link>
      }>Bài đăng của tôi</PageTitle>
      {created && <p role="status" className="mb-3 rounded bg-green-50 p-3 text-sm">Đã gửi bài, đang chờ giảng viên duyệt.</p>}
      <nav className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Lọc theo trạng thái">
        <Link href="/my-posts" className={!status ? 'font-semibold underline' : 'underline'}>Tất cả</Link>
        {REVIEW_STATUSES.map((s) => (
          <Link key={s} href={`/my-posts?status=${s}`} className={status === s ? 'font-semibold underline' : 'underline'}>{REVIEW_STATUS_LABEL[s]}</Link>
        ))}
      </nav>
      {rows.length === 0 ? <Empty>{status ? 'Không có bài nào ở trạng thái này' : 'Bạn chưa có bài đăng nào'}</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm [&_td]:px-2 [&_td]:py-2 [&_th]:px-2">
            <thead><tr className="text-gray-600"><th>Bài đăng</th><th>Trạng thái</th><th>Lần gửi</th><th>Gửi lúc</th><th>Hạn duyệt</th><th>Duyệt lúc</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={`border-t align-top ${r.id === created ? 'bg-green-50' : ''}`}>
                  <td>
                    <Link href={r.href} className="font-medium underline">{r.title}</Link>
                    <div className="text-xs text-gray-600">{r.code} · {r.postType}{r.owner && ` · ${r.owner}`}{r.hidden && ' · đã ẩn'}</div>
                    {r.reason && <div className="text-xs text-red-700">Lý do: {r.reason}</div>}
                  </td>
                  <td><StatusBadge status={r.status} label={r.statusLabel} /></td>
                  <td>{r.submissionNo ? String(r.submissionNo).padStart(2, '0') : '—'}</td>
                  <td>{formatDateTime(r.submittedAt)}</td>
                  <td>{formatDate(r.deadline)}</td>
                  <td>{formatDateTime(r.decidedAt)}</td>
                  <td>
                    {r.canResubmit && (
                      <ActionForm action={resubmitPostAction} submitLabel="Đăng lại" className="inline"><input type="hidden" name="id" value={r.id} /></ActionForm>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
