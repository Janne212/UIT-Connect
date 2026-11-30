import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getProblem } from '@/lib/queries/posts';
import { listTags } from '@/lib/queries/catalog';
import { Loading, PageTitle } from '@/components/ui';
import { updatePostAction } from '../../../post-actions';
import { ProblemForm } from '../../new/problem-form';

// Sửa bài toán (chỉ khi còn "Đang mở") -> "Publish lại": bài quay về Chờ duyệt
export default function EditProblemPage(props: PageProps<'/problems/[id]/edit'>) {
  return <Suspense fallback={<Loading />}><Edit params={props.params} /></Suspense>;
}

async function Edit({ params }: { params: PageProps<'/problems/[id]/edit'>['params'] }) {
  const profile = await requireRole('company');
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const [post, tags] = await Promise.all([getProblem(db, id), listTags(db)]);
  if (!post || post.problem.Company?.owner_id !== profile.id) notFound();
  const p = post.problem;
  const extra = (p.extra ?? {}) as { background?: string; constraints?: string };
  const lines = (kind: string) => post.PostContentItem.filter((c) => c.content_kind === kind).sort((a, b) => a.sort_order - b.sort_order)
    .map((c) => (c.description ? `${c.title} | ${c.description}` : c.title)).join('\n');
  return (
    <>
      <PageTitle>Chỉnh sửa: {post.title}</PageTitle>
      <p className="mb-3 text-sm text-gray-600">Lưu xong, bài toán được gửi duyệt lại và tạm ẩn khỏi danh mục cho tới khi giảng viên duyệt.</p>
      <div className="max-w-2xl">
        <ProblemForm tags={tags} submitLabel="Publish lại" action={updatePostAction.bind(null, post.id, 'problem')}
          defaults={{
            title: post.title, summary: post.summary, description: post.description, collaboration_type: p.collaboration_type,
            deadline_on: p.deadline_on, team_size_min: p.team_size_min, team_size_max: p.team_size_max,
            funding_amount_vnd: p.funding_amount_vnd, estimated_duration_days: p.estimated_duration_days,
            background: extra.background ?? '', constraints: extra.constraints ?? '',
            requirements: lines('requirement'), deliverables: lines('deliverable'), benefits: lines('benefit'),
            tag_ids: post.PostTag.flatMap((t) => (t.Tag ? [t.Tag.id] : [])),
          }} />
      </div>
    </>
  );
}
