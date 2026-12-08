'use client'

import EmptyState from '@/components/ui/empty-state/empty-state'
import FilterPanel from '@/components/ui/filter-panel/active'
import AddButton from '@/components/ui/button/add-button'
import PageSectionHeader from '@/components/ui/pagehero/section'
import Pagination from '@/components/ui/pagination/pagination'
import PageContainer from '@/components/shared/page-container/page-container'
import { searchProducts, type ProductFilters } from '@/api/products'
import { can } from '@/constants/roles'
import {
  FIELD_OPTIONS,
  PAGE_SIZE,
  PRODUCT_KIND_OPTIONS,
  SKILL_OPTIONS,
  SORT_OPTIONS,
} from '@/constants/options'
import { useApi } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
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
  const f = useMarketplaceFilters({ field: '', skill: '', kind: '', sort: '' })
  const { data, loading } = useApi(
    () =>
      searchProducts(
        {
        query: f.applied.query,
        field: f.applied.field,
        skill: f.applied.skill,
        kind: f.applied.kind as ProductFilters['kind'],
        sort: (f.applied.sort || 'newest') as ProductFilters['sort'],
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
    f.applied.kind && {
      key: 'kind',
      label: PRODUCT_KIND_OPTIONS.find((o) => o.value === f.applied.kind)?.label ?? '',
    },
    f.applied.sort && {
      key: 'sort',
      label: SORT_OPTIONS.find((o) => o.value === f.applied.sort)?.label ?? '',
    },
  ].filter(Boolean) as { key: string; label: string }[]

  return (
    <PageContainer className="flex flex-col gap-6">
      <PageSectionHeader
        title="Sản phẩm sinh viên"
        action={
          can(session?.role, 'createProduct') && <AddButton href="/forms/product" label="Thêm sản phẩm mới" />
        }
      />
      <FilterPanel
        query={f.query}
        onQueryChange={f.setQuery}
        searchPlaceholder="Nhập tên sản phẩm, tên nhóm hoặc tên sinh viên…"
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
          title="Không tìm thấy sản phẩm nào"
          description="Hãy thử thay đổi bộ lọc hoặc từ khóa tìm kiếm để xem các sản phẩm phù hợp."
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {paged.items.map((p) => (
              <ProductCardItem key={p.id} product={p} />
            ))}
          </div>
          <Pagination
            page={paged.page}
            totalPages={paged.totalPages}
            onPageChange={f.setPage}
            totalItems={paged.total}
            pageSize={PAGE_SIZE}
            itemLabel="sản phẩm"
          />
        </>
      )}
    </PageContainer>
  )
}
