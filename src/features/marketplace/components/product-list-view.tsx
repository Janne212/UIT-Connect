'use client'

import EmptyState from '@/components/ui/empty-state/empty-state'
import FilterPanel from '@/components/ui/filter-panel/active'
import LinkButton from '@/components/ui/button/link-button'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import PageContainer from '@/components/shared/page-container/page-container'
import { listProducts, type ProductFilters } from '@/api/products'
import { can } from '@/constants/roles'
import {
  FIELD_OPTIONS,
  FIELDS,
  PAGE_SIZE,
  PRODUCT_KIND_OPTIONS,
  SKILL_OPTIONS,
  SORT_OPTIONS,
} from '@/constants/options'
import { useApi } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import { paginate } from '@/lib/format'
import CardGridSkeleton from './card-grid-skeleton'
import ProductCardItem from './product-card-item'
import { useMarketplaceFilters } from './use-marketplace-filters'

const SELECTS = [
  { key: 'field', label: 'Lĩnh vực', options: FIELD_OPTIONS, placeholder: 'Tất cả lĩnh vực' },
  { key: 'skill', label: 'Kỹ năng', options: SKILL_OPTIONS, placeholder: 'Tất cả kỹ năng' },
  { key: 'kind', label: 'Phân loại', options: PRODUCT_KIND_OPTIONS, placeholder: 'Tất cả phân loại' },
  { key: 'sort', label: 'Sắp xếp', options: SORT_OPTIONS, placeholder: 'Mới nhất' },
]

/** Trang Danh sách sản phẩm (Figma: 7) */
export default function ProductListView() {
  const { session } = useSession()
  const f = useMarketplaceFilters({ field: '', skill: '', kind: '', sort: 'newest' })
  const { data, loading } = useApi(
    () =>
      listProducts({
        query: f.applied.query,
        field: f.applied.field,
        skill: f.applied.skill,
        kind: f.applied.kind as ProductFilters['kind'],
        sort: (f.applied.sort || 'newest') as ProductFilters['sort'],
        fields: f.chips,
      }),
    [f.applied, f.chips],
  )
  const paged = paginate(data ?? [], f.page, PAGE_SIZE)

  const appliedLabels = [
    f.applied.field && { key: 'field', label: f.applied.field },
    f.applied.skill && { key: 'skill', label: f.applied.skill },
    f.applied.kind && {
      key: 'kind',
      label: PRODUCT_KIND_OPTIONS.find((o) => o.value === f.applied.kind)?.label ?? '',
    },
  ].filter(Boolean) as { key: string; label: string }[]

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader
        title="Sản phẩm sinh viên"
        description="Sản phẩm của các nhóm sinh viên đã được giảng viên duyệt, từ 7 khoa và bộ môn."
        action={
          can(session?.role, 'createProduct') && (
            <LinkButton href="/forms/product" variant="accent">
              Thêm sản phẩm mới
            </LinkButton>
          )
        }
      />
      <FilterPanel
        query={f.query}
        onQueryChange={f.setQuery}
        searchPlaceholder="Nhập tên sản phẩm hoặc tên nhóm…"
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
          title="Không tìm thấy sản phẩm nào"
          description="Hãy thử thay đổi bộ lọc hoặc từ khóa tìm kiếm để xem các sản phẩm phù hợp."
        />
      ) : (
        <>
          <Pagination
            page={paged.page}
            totalPages={paged.totalPages}
            onPageChange={f.setPage}
            totalItems={paged.total}
            pageSize={PAGE_SIZE}
            itemLabel="sản phẩm"
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {paged.items.map((p) => (
              <ProductCardItem key={p.id} product={p} />
            ))}
          </div>
        </>
      )}
    </PageContainer>
  )
}
