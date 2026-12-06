'use client'

import EmptyState from '@/components/ui/empty-state/empty-state'
import FilterPanel from '@/components/ui/filter-panel/active'
import LinkButton from '@/components/ui/button/link-button'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import PageContainer from '@/components/shared/page-container/page-container'
import { listProblems, type ProblemFilters } from '@/api/problems'
import { can } from '@/constants/roles'
import {
  FIELD_OPTIONS,
  FIELDS,
  PAGE_SIZE,
  PROBLEM_STATE_OPTIONS,
  SKILL_OPTIONS,
  SORT_OPTIONS,
} from '@/constants/options'
import { useApi } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import { paginate } from '@/lib/format'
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
  const f = useMarketplaceFilters({ field: '', skill: '', state: 'open', sort: 'newest' })
  const { data, loading } = useApi(
    () =>
      listProblems({
        query: f.applied.query,
        field: f.applied.field,
        skill: f.applied.skill,
        state: f.applied.state as ProblemFilters['state'],
        sort: (f.applied.sort || 'newest') as ProblemFilters['sort'],
        fields: f.chips,
      }),
    [f.applied, f.chips],
  )
  const paged = paginate(data ?? [], f.page, PAGE_SIZE)

  const appliedLabels = [
    f.applied.field && { key: 'field', label: f.applied.field },
    f.applied.skill && { key: 'skill', label: f.applied.skill },
    f.applied.state && {
      key: 'state',
      label: PROBLEM_STATE_OPTIONS.find((o) => o.value === f.applied.state)?.label ?? '',
    },
  ].filter(Boolean) as { key: string; label: string }[]

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader
        title="Bài toán doanh nghiệp"
        action={
          can(session?.role, 'createProblem') && (
            <LinkButton href="/forms/problem" variant="accent">
              Thêm bài toán mới
            </LinkButton>
          )
        }
      />
      <FilterPanel
        query={f.query}
        onQueryChange={f.setQuery}
        selects={SELECTS}
        values={f.draft}
        onValueChange={f.setDraftValue}
        quickChips={FIELDS}
        activeChips={f.chips}
        onToggleChip={f.toggleChip}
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
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
