'use client'

import { useEffect } from 'react'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LoadError from '@/components/ui/empty-state/load-error'
import FilterPanel, { type AppliedFilter } from '@/components/ui/filter-panel/active'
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
import { usePlatformScale } from '@/hooks/use-platform-scale'
import CardGridSkeleton from './card-grid-skeleton'
import ProblemCardItem from './problem-card-item'
import MarketplaceCta, { hasMarketplaceCta, isFewPosts } from './marketplace-cta'
import ResultsBar, { useListLayout } from './results-bar'
import { useMarketplaceFilters } from './use-marketplace-filters'

const SELECTS = [
  // U-19: Lĩnh vực và Công nghệ chọn được nhiều giá trị (U-84: trước ghi "Kỹ năng")
  {
    key: 'fields',
    label: 'Lĩnh vực',
    options: FIELD_OPTIONS,
    placeholder: 'Tất cả lĩnh vực',
    multiple: true,
    // U-87: gõ để tìm trong danh sách
    searchPlaceholder: 'Tìm lĩnh vực…',
  },
  {
    key: 'skills',
    label: 'Công nghệ',
    options: SKILL_OPTIONS,
    placeholder: 'Tất cả công nghệ',
    multiple: true,
    searchPlaceholder: 'Tìm công nghệ…',
  },
  { key: 'state', label: 'Trạng thái', options: PROBLEM_STATE_OPTIONS, placeholder: 'Tất cả trạng thái' },
  { key: 'sort', label: 'Sắp xếp', options: SORT_OPTIONS, placeholder: 'Mới nhất' },
]

const INITIAL: { fields: string[]; skills: string[]; state: string; sort: string } = {
  fields: [],
  skills: [],
  state: '',
  sort: '',
}

/** Trang Danh sách bài toán (Figma: 6) */
export default function ProblemListView() {
  const { session } = useSession()
  // U-41: mức dữ liệu của nền tảng (mới lập / ít / nhiều), cùng mức với trang chủ
  const scale = usePlatformScale()
  const f = useMarketplaceFilters(INITIAL)
  const [layout, setLayout] = useListLayout()
  // D-14: resetOnChange - đổi bộ lọc / trang thì không hiện danh sách và tổng số trang của lần tìm trước
  const { data, loading, error, reload } = useApi(
    () =>
      searchProblems(
        {
          query: f.applied.query,
          fields: f.applied.fields,
          skills: f.applied.skills,
          state: f.applied.state as ProblemFilters['state'],
          sort: (f.applied.sort || 'newest') as ProblemFilters['sort'],
        },
        f.page,
        PAGE_SIZE,
      ),
    [f.applied, f.page],
    { resetOnChange: true },
  )
  // Phân trang ở server (dữ liệu thật có thể hàng chục nghìn bài): data = { items, total } của trang đang xem
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const { setPage } = f

  // D-14: kết quả ít đi (bài vừa bị gỡ, trang cũ không còn) thì lùi về trang cuối có dữ liệu
  useEffect(() => {
    if (data && f.page > totalPages) setPage(totalPages)
  }, [data, f.page, totalPages, setPage])

  const appliedLabels = [
    f.applied.query && { key: 'query', label: `“${f.applied.query}”` },
    ...f.appliedList('fields'),
    ...f.appliedList('skills'),
    f.applied.state && {
      key: 'state',
      label: PROBLEM_STATE_OPTIONS.find((o) => o.value === f.applied.state)?.label ?? '',
    },
    f.applied.sort && {
      key: 'sort',
      label: SORT_OPTIONS.find((o) => o.value === f.applied.sort)?.label ?? '',
    },
  ].filter(Boolean) as AppliedFilter[]
  // U-64: nền tảng mới lập / ít bài (không lọc gì): khung mời đăng bài / đăng ký như ở trang chủ
  const showCta =
    isFewPosts(
      scale,
      data?.total,
      appliedLabels.some((l) => l.key !== 'sort'),
    ) && hasMarketplaceCta(session?.role)
  const cta = <MarketplaceCta kind="problems" role={session?.role} total={total} />

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader
        title="Bài toán doanh nghiệp"
        action={
          can(session?.role, 'createProblem') && <AddButton href="/forms/problem" label="Thêm bài toán mới" />
        }
      />
      <div className="flex flex-col gap-4">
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
        {!error && (
          <ResultsBar
            page={f.page}
            pageSize={PAGE_SIZE}
            total={data?.total}
            loading={loading}
            itemLabel="bài đăng"
            layout={layout}
            onLayoutChange={setLayout}
          />
        )}
      </div>
      {error && !data ? (
        // D-02: đọc lỗi thì báo lỗi + Thử lại, không hiện như "Không tìm thấy"
        <LoadError onRetry={reload} retrying={loading} />
      ) : loading && !data ? (
        // U-39: khung chờ đúng dạng đang chọn (thẻ / danh sách)
        <CardGridSkeleton count={layout === 'list' ? 4 : 6} layout={layout} />
      ) : total === 0 && showCta ? (
        cta
      ) : total === 0 ? (
        <EmptyState
          variant="card"
          icon="search"
          title="Không tìm thấy bài toán nào"
          description="Hãy thử thay đổi bộ lọc hoặc từ khóa tìm kiếm để xem các bài toán phù hợp."
        />
      ) : (
        <>
          <div
            key={layout}
            className={
              layout === 'list'
                ? 'flex flex-col gap-3 sm:gap-4'
                : 'grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3'
            }
          >
            {(data?.items ?? []).map((p, i) => (
              // U-35: thẻ hiện lần lượt (tải xong, đổi trang / bộ lọc / dạng hiển thị); `grid` để thẻ cao bằng ô
              <div
                key={p.id}
                className="grid animate-rise-in"
                style={{ animationDelay: `${Math.min(i, 8) * 55}ms` }}
              >
                <ProblemCardItem problem={p} layout={layout} />
              </div>
            ))}
          </div>
          {/* U-16: dòng "Hiển thị…" đã chuyển lên dưới ô tìm kiếm; ở đây chỉ còn các nút trang */}
          <Pagination page={f.page} totalPages={totalPages} onPageChange={f.setPage} />
          {showCta && cta}
        </>
      )}
    </PageContainer>
  )
}
