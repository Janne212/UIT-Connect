import Link from 'next/link';
import { Suspense } from 'react';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { listTags } from '@/lib/queries/catalog';
import { searchProblems } from '@/lib/queries/posts';
import { searchParamsSchema } from '@/lib/validation/schemas';
import { COLLABORATION_TYPE_LABEL, SOLVE_STATUS_LABEL } from '@/lib/constants';
import { daysLeft, formatDate } from '@/lib/utils';
import { SearchFilters, toQueryString } from '@/components/search-filters';
import { Card, Empty, Loading, PageTitle, Pager, StatusBadge, TagList } from '@/components/ui';

// Danh sách bài toán đã đăng: doanh nghiệp, hình thức hợp tác, "Còn N ngày"; lọc theo nhãn + từ khóa
export default function ProblemsPage(props: PageProps<'/problems'>) {
  return <Suspense fallback={<Loading />}><Problems searchParams={props.searchParams} /></Suspense>;
}

async function Problems({ searchParams }: { searchParams: PageProps<'/problems'>['searchParams'] }) {
  const profile = await requireRole();
  const sp = searchParamsSchema.parse(await searchParams);
  const db = await createClient();
  const [tags, result] = await Promise.all([listTags(db), searchProblems(db, { q: sp.q, tagIds: sp.tag, page: sp.page })]);
  return (
    <>
      <PageTitle actions={profile.role === 'company' && <Link href="/problems/new" className="rounded bg-blue-700 px-3 py-2 text-sm text-white">Thêm bài toán/vấn đề</Link>}>
        Bài toán doanh nghiệp
      </PageTitle>
      <SearchFilters action="/problems" tags={tags} q={sp.q} selected={sp.tag} />
      {result.rows.length === 0 ? <Empty>{sp.q || sp.tag.length ? 'Không có kết quả tìm kiếm' : 'Chưa có bài toán nào được đăng'}</Empty> : (
        <div className="grid gap-3 md:grid-cols-2">
          {result.rows.map((p) => p.problem && (
            <Card key={p.id}>
              <Link href={`/problems/${p.id}`} className="font-medium underline">{p.title}</Link>
              <p className="text-xs text-gray-600">
                {p.problem.Company?.name} · {COLLABORATION_TYPE_LABEL[p.problem.collaboration_type]} · nhóm {p.problem.team_size_min}–{p.problem.team_size_max} người · đăng {formatDate(p.published_at)}
              </p>
              <div className="my-1 flex gap-2">
                <StatusBadge status={p.problem.solve_status} label={SOLVE_STATUS_LABEL[p.problem.solve_status]} />
                <span className="text-xs">Còn {daysLeft(p.problem.deadline_on)} ngày</span>
              </div>
              <TagList tags={p.PostTag} />
            </Card>
          ))}
        </div>
      )}
      <Pager page={result.page} total={result.total} pageSize={result.pageSize}
        href={(p) => `/problems${toQueryString({ q: sp.q, tag: sp.tag, page: p })}`} />
    </>
  );
}
