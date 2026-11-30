import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getPortfolioItem } from '@/lib/queries/posts';
import { listLecturers, listTags } from '@/lib/queries/catalog';
import { loadTeamOptions } from '@/lib/queries/teams';
import { Loading, PageTitle } from '@/components/ui';
import { updatePostAction } from '../../../post-actions';
import { PortfolioItemForm } from '../../new/item-form';

type Link_ = { label?: string; url?: string };

// Sửa project/product/paper (chỉ người đăng). Theo schema logic, trạng thái duyệt giữ nguyên; bài bị từ chối/hết hạn thì gửi duyệt lại ở trang chi tiết
export default function EditPortfolioItemPage(props: PageProps<'/portfolio/[id]/edit'>) {
  return <Suspense fallback={<Loading />}><Edit params={props.params} /></Suspense>;
}

async function Edit({ params }: { params: PageProps<'/portfolio/[id]/edit'>['params'] }) {
  const profile = await requireRole('student');
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createClient();
  const [post, teams, tags, lecturers] = await Promise.all([
    getPortfolioItem(db, id), loadTeamOptions(db, profile.id), listTags(db), listLecturers(db),
  ]);
  if (!post || post.post_type === 'business_problem' || post.created_by !== profile.id || post.deleted_at
      || !teams.some((t) => t.id === post.item.team_id)) notFound();
  const item = post.item;
  const links = (Array.isArray(item.links) ? item.links : []) as Link_[];
  return (
    <>
      <PageTitle>Chỉnh sửa: {post.title}</PageTitle>
      <div className="max-w-2xl">
        <PortfolioItemForm teams={teams} tags={tags} lecturers={lecturers} submitLabel="Lưu thay đổi"
          action={updatePostAction.bind(null, post.id, 'item')}
          defaults={{
            post_type: post.post_type, team_id: item.team_id, parent_id: item.parent_id, title: post.title, summary: post.summary,
            description: post.description, project_form: item.project_form, cover_image_url: item.cover_image_url,
            started_on: item.started_on, finished_on: item.finished_on, paper_application: item.paper_application,
            advisor_id: item.advisor?.id ?? null,
            links: links.map((l) => (l.label ? `${l.label} | ${l.url}` : l.url)).join('\n'),
            highlights: post.PostContentItem.filter((c) => c.content_kind === 'highlight').sort((a, b) => a.sort_order - b.sort_order)
              .map((c) => [c.metric_value, c.title, c.description].filter(Boolean).join(' | ')).join('\n'),
            tag_ids: post.PostTag.flatMap((t) => (t.Tag ? [t.Tag.id] : [])),
            member_ids: item.ItemMember.map((m) => m.profile_id),
          }} />
      </div>
    </>
  );
}
