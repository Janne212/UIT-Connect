import Link from 'next/link';
import { Suspense } from 'react';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { listLecturers, listTags } from '@/lib/queries/catalog';
import { loadTeamOptions } from '@/lib/queries/teams';
import { Empty, Loading, PageTitle } from '@/components/ui';
import { createPortfolioItemAction } from '../../post-actions';
import { PortfolioItemForm } from './item-form';

// Chức năng 2 — Tạo/Thêm project/product/paper (chỉ sinh viên trong nhóm; bài vào trạng thái Chờ duyệt)
export default function NewPortfolioItemPage() {
  return <Suspense fallback={<Loading />}><NewItem /></Suspense>;
}

async function NewItem() {
  const profile = await requireRole('student');
  const db = await createClient();
  const [teams, tags, lecturers] = await Promise.all([loadTeamOptions(db, profile.id), listTags(db), listLecturers(db)]);
  if (!teams.length) {
    return (
      <>
        <PageTitle>Thêm project / product / paper</PageTitle>
        <Empty>Bạn cần thuộc một nhóm trước khi đăng. <Link href="/teams" className="underline">Tạo nhóm hoặc xem lời mời</Link></Empty>
      </>
    );
  }
  return (
    <>
      <PageTitle>Thêm project / product / paper</PageTitle>
      <div className="max-w-2xl"><PortfolioItemForm teams={teams} tags={tags} lecturers={lecturers} action={createPortfolioItemAction} /></div>
    </>
  );
}
