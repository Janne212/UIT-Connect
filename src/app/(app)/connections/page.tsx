import Link from 'next/link';
import { Suspense } from 'react';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getConnectionBoard } from '@/lib/queries/tracking';
import { CONNECTION_STATUSES, CONNECTION_STATUS_LABEL } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { Empty, Loading, PageTitle, StatusBadge } from '@/components/ui';
import type { ConnectionStatus } from '@/types';

// Chức năng 5b — Bảng theo dõi trạng thái kết nối: chờ phản hồi, hết hạn, bị từ chối, đã rút,
// đang thực hiện (kèm % tiến độ), đã dừng, đã hoàn thành. Mỗi người chỉ thấy kết nối của mình (RLS).
// Trạng thái publish bài đăng nằm ở /my-posts.
export default function ConnectionsPage(props: PageProps<'/connections'>) {
  return <Suspense fallback={<Loading />}><Board searchParams={props.searchParams} /></Suspense>;
}

async function Board({ searchParams }: { searchParams: PageProps<'/connections'>['searchParams'] }) {
  const profile = await requireRole();
  const sp = await searchParams;
  const status = CONNECTION_STATUSES.includes(sp.status as ConnectionStatus) ? (sp.status as ConnectionStatus) : undefined;
  const rows = await getConnectionBoard(await createClient(), { id: profile.id, role: profile.role }, status);

  return (
    <>
      <PageTitle>Theo dõi kết nối</PageTitle>
      <nav className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Lọc theo trạng thái">
        <Link href="/connections" className={!status ? 'font-semibold underline' : 'underline'}>Tất cả</Link>
        {CONNECTION_STATUSES.map((s) => (
          <Link key={s} href={`/connections?status=${s}`} className={status === s ? 'font-semibold underline' : 'underline'}>{CONNECTION_STATUS_LABEL[s]}</Link>
        ))}
      </nav>
      {rows.length === 0 ? <Empty>{status ? 'Không có kết nối nào ở trạng thái này' : 'Chưa có kết nối nào'}</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm [&_td]:px-2 [&_td]:py-2 [&_th]:px-2">
            <thead><tr className="text-gray-600"><th>Bài toán</th><th>Trạng thái</th><th>Tiến độ</th><th>Khởi tạo</th><th>Hạn</th><th>Kết thúc / phản hồi</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td>
                    <Link href={r.href} className="font-medium underline">{r.title}</Link>
                    {r.needsMyAction && <span className="ml-2 text-xs font-semibold text-red-700">Cần bạn xử lý</span>}
                    <div className="text-xs text-gray-600">{r.detail}</div>
                  </td>
                  <td><StatusBadge status={r.status} label={r.statusLabel} />{r.isOverdue && <span className="ml-1 text-xs text-red-700">quá hạn</span>}</td>
                  <td>{r.status === 'in_progress' || r.status === 'completed' ? `${r.progress}%` : '—'}</td>
                  <td>{formatDate(r.createdAt)}</td>
                  <td>{formatDate(r.deadline)}</td>
                  <td>{formatDate(r.endedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
