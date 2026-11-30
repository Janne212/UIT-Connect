import Link from 'next/link';
import { Suspense } from 'react';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { listTags } from '@/lib/queries/catalog';
import { getMyCompany } from '@/lib/queries/companies';
import { Empty, Loading, PageTitle } from '@/components/ui';
import { createProblemAction } from '../../post-actions';
import { ProblemForm } from './problem-form';

// Chức năng 3 — Tạo/Thêm bài toán doanh nghiệp (chỉ doanh nghiệp đã có hồ sơ công ty; bài vào Chờ duyệt)
export default function NewProblemPage() {
  return <Suspense fallback={<Loading />}><NewProblem /></Suspense>;
}

async function NewProblem() {
  const profile = await requireRole('company');
  const db = await createClient();
  const [company, tags] = await Promise.all([getMyCompany(db, profile.id), listTags(db)]);
  return (
    <>
      <PageTitle>Đăng bài toán mới</PageTitle>
      {company
        ? <div className="max-w-2xl"><ProblemForm tags={tags} action={createProblemAction} /></div>
        : <Empty>Hãy hoàn thiện <Link href="/company" className="underline">hồ sơ doanh nghiệp</Link> trước khi đăng bài toán.</Empty>}
    </>
  );
}
