'use client'

import EmptyState from '@/components/ui/empty-state/empty-state'
import FilterPanel from '@/components/ui/filter-panel/active'
import AddButton from '@/components/ui/button/add-button'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import PageContainer from '@/components/shared/page-container/page-container'
import { searchProblems, type ProblemFilters } from '@/api/problems'
import { can } from '@/constants/roles'
import {
  FIELD_OPTIONS,
  PAGE_SIZE,
  PROBLEM_STATE_OPTIONS,
  SKILL_OPTIONS,
  SORT_OPTIONS,
} from '@/constants/options'
import { useApi } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import CardGridSkeleton from './card-grid-skeleton'
import ProblemCardItem from './problem-card-item'
import { useMarketplaceFilters } from './use-marketplace-filters'

const SELECTS = [
  { key: 'field', label: 'Lĩnh vực', options: FIELD_OPTIONS, placeholder: 'Tất cả lĩnh vực' },
  { key: 'skill', label: 'Kỹ năng', options: SKILL_OPTIONS, placeholder: 'Tất cả kỹ năng' },
  { key: 'state', label: 'Trạng thái', options: PROBLEM_STATE_OPTIONS, placeholder: 'Tất cả trạng thái' },
  { key: 'sort', label: 'Sắp xếp', options: SORT_OPTIONS, placeholder: 'Mới nhất' },
]

/** Trang Danh sách bài toán (Figma: 6) */
export default function ProblemListView() {
  const { session } = useSession()
  const f = useMarketplaceFilters({ field: '', skill: '', state: '', sort: '' })
  const { data, loading } = useApi(
    () =>
      searchProblems(
        {
        query: f.applied.query,
        field: f.applied.field,
        skill: f.applied.skill,
        state: f.applied.state as ProblemFilters['state'],
        sort: (f.applied.sort || 'newest') as ProblemFilters['sort'],
      },
        f.page,
        PAGE_SIZE,
      ),
    [f.applied, f.page],
  )
  // Phân trang ở server (dữ liệu thật có thể hàng chục nghìn bài): data = { items, total } của trang đang xem
  const total = data?.total ?? 0
  const paged = {
    items: data?.items ?? [],
    total,
    page: f.page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  }

  const appliedLabels = [
    f.applied.query && { key: 'query', label: `“${f.applied.query}”` },
    f.applied.field && { key: 'field', label: f.applied.field },
    f.applied.skill && { key: 'skill', label: f.applied.skill },
    f.applied.state && {
      key: 'state',
      label: PROBLEM_STATE_OPTIONS.find((o) => o.value === f.applied.state)?.label ?? '',
    },
    f.applied.sort && {
      key: 'sort',
      label: SORT_OPTIONS.find((o) => o.value === f.applied.sort)?.label ?? '',
    },
  ].filter(Boolean) as { key: string; label: string }[]

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader
        title="Bài toán doanh nghiệp"
        action={
          can(session?.role, 'createProblem') && <AddButton href="/forms/problem" label="Thêm bài toán mới" />
        }
      />
      <FilterPanel
        query={f.query}
        onQueryChange={f.setQuery}
        selects={SELECTS}
        values={f.draft}
        onValueChange={f.setDraftValue}
        appliedLabels={appliedLabels}
        onRemoveApplied={f.removeApplied}
        onApply={f.apply}
      />
      {loading && !data ? (
        <CardGridSkeleton />
      ) : paged.total === 0 ? (
        <EmptyState
          variant="card"
          icon="search"
          title="Không tìm thấy bài toán nào"
          description="Hãy thử thay đổi bộ lọc hoặc từ khóa tìm kiếm để xem các bài toán phù hợp."
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {paged.items.map((p) => (
              <ProblemCardItem key={p.id} problem={p} />
            ))}
          </div>
          <Pagination
            page={paged.page}
            totalPages={paged.totalPages}
            onPageChange={f.setPage}
            totalItems={paged.total}
            pageSize={PAGE_SIZE}
            itemLabel="bài đăng"
          />
        </>
      )}
    </PageContainer>
  )
}
