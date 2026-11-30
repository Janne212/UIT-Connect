import Link from 'next/link';
import { Suspense } from 'react';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { listNotifications } from '@/lib/queries/notifications';
import { formatDateTime } from '@/lib/utils';
import { ActionForm } from '@/components/forms/action-form';
import { Empty, Loading, PageTitle } from '@/components/ui';
import { markNotificationsReadAction } from '../account-actions';

const TABS = { review: 'Duyệt bài', connection: 'Kết nối', team: 'Nhóm', system: 'Hệ thống' } as const;
type Category = keyof typeof TABS;

// Thông báo trong app, chia tab theo "Notification".category (mỗi dòng cũng là hàng đợi email cho giai đoạn sau)
export default function NotificationsPage(props: PageProps<'/notifications'>) {
  return <Suspense fallback={<Loading />}><Notifications searchParams={props.searchParams} /></Suspense>;
}

async function Notifications({ searchParams }: { searchParams: PageProps<'/notifications'>['searchParams'] }) {
  await requireRole();
  const sp = await searchParams;
  const category = typeof sp.category === 'string' && sp.category in TABS ? (sp.category as Category) : undefined;
  const rows = await listNotifications(await createClient(), category);
  const unread = rows.filter((n) => !n.read_at).length;
  return (
    <>
      <PageTitle actions={unread > 0 && <ActionForm action={markNotificationsReadAction} submitLabel="Đánh dấu tất cả đã đọc" />}>
        Thông báo
      </PageTitle>
      <nav className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Loại thông báo">
        <Link href="/notifications" className={!category ? 'font-semibold underline' : 'underline'}>Tất cả</Link>
        {(Object.keys(TABS) as Category[]).map((k) => (
          <Link key={k} href={`/notifications?category=${k}`} className={category === k ? 'font-semibold underline' : 'underline'}>{TABS[k]}</Link>
        ))}
      </nav>
      {rows.length === 0 ? <Empty>Chưa có thông báo</Empty> : (
        <ul className="divide-y text-sm">
          {rows.map((n) => (
            <li key={n.id} className={`py-2 ${n.read_at ? '' : 'font-medium'}`}>
              {n.link_path ? <Link href={n.link_path} className="underline">{n.title}</Link> : n.title}
              {n.body && <p className="font-normal text-gray-700">{n.body}</p>}
              <p className="text-xs font-normal text-gray-500">{formatDateTime(n.created_at)}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
