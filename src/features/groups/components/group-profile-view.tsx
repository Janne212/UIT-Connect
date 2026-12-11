'use client'

import { useRef, useState } from 'react'
import PageContainer from '@/components/shared/page-container/page-container'
import MemberCard from '@/components/ui/card/member'
import ContentCardGrid from '@/components/ui/content-card-grid/grp-product'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LoadError from '@/components/ui/empty-state/load-error'
import MemberCarouselControls from '@/components/ui/member-carousel-controls/member-carousel-controls'
import GroupProfileHero from '@/components/ui/pagehero/grp-profile'
import Pagination from '@/components/ui/pagination/pagination'
import { getGroup } from '@/api/groups'
import { listProductsByGroup } from '@/api/products'
import { getStudentSync } from '@/api/users'
import { useApi } from '@/hooks/use-api'
import { useSwipe } from '@/hooks/use-drag'
import { paginate } from '@/lib/format'
import ProfileSkeleton from '@/features/profiles/components/profile-skeleton'
import CompletedConnections from '@/features/profiles/components/completed-connections'
import CardGridSkeleton from '@/features/marketplace/components/card-grid-skeleton'
import ProductCardItem from '@/features/marketplace/components/product-card-item'

const MEMBERS_PER_PAGE = 4
const PRODUCTS_PER_PAGE = 6

/** Hồ sơ nhóm công khai (Figma: 14. Hồ sơ nhóm) */
export default function GroupProfileView({ id }: { id: string }) {
  const { data: group, loading, error, reload } = useApi(() => getGroup(id), [id])
  const products = useApi(() => listProductsByGroup(id), [id])
  const [memberPage, setMemberPage] = useState(1)
  const [productPage, setProductPage] = useState(1)
  // U-48: vuốt / giữ chuột kéo ngang hàng thẻ thành viên để qua trang (như nút ‹ ›)
  const memberRow = useRef<HTMLDivElement>(null)
  const memberPages = Math.max(1, Math.ceil((group?.members.length ?? 0) / MEMBERS_PER_PAGE))
  useSwipe(
    memberRow,
    (dir) => setMemberPage((p) => Math.min(memberPages, Math.max(1, p + dir))),
    memberPages > 1,
  )

  // U-39: khung chờ đúng bố cục trang hồ sơ nhóm
  if (loading && group === undefined) return <ProfileSkeleton kind="group" />
  // D-02: đọc lỗi (mất mạng, server lỗi) thì báo lỗi + Thử lại, không báo "Không tìm thấy"
  if (error && group === undefined) {
    return (
      <PageContainer>
        <LoadError onRetry={reload} retrying={loading} />
      </PageContainer>
    )
  }
  if (!group) {
    return (
      <PageContainer>
        <EmptyState
          variant="card"
          title="Không tìm thấy nhóm"
          description="Nhóm không tồn tại hoặc đã giải tán."
        />
      </PageContainer>
    )
  }

  const members = paginate(group.members, memberPage, MEMBERS_PER_PAGE)
  const prods = paginate(products.data ?? [], productPage, PRODUCTS_PER_PAGE)
  const short = group.name.replace(/^Nhóm\s+/i, '')

  return (
    // U-35: tải xong thì nội dung hiện dần
    <PageContainer className="flex animate-fade-in flex-col gap-8">
      <GroupProfileHero
        name={group.name}
        memberCount={group.members.length}
        description={group.description}
      />
      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-heading">Thành viên nhóm</h2>
          <span className="text-caption font-semibold text-brand">{group.members.length} thành viên</span>
        </div>
        <div
          ref={memberRow}
          className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-4 ${
            members.totalPages > 1 ? 'cursor-grab touch-pan-y data-dragging:cursor-grabbing data-dragging:select-none' : ''
          }`}
        >
          {members.items.map((m) => (
            <MemberCard
              key={m.studentId}
              name={getStudentSync(m.studentId)?.name ?? m.studentId}
              roleLabel={m.role === 'leader' ? 'Nhóm trưởng' : 'Thành viên'}
              href={`/profiles/student/${m.studentId}`}
            />
          ))}
        </div>
        <MemberCarouselControls
          className="mt-5"
          page={members.page}
          totalPages={members.totalPages}
          onChange={setMemberPage}
        />
      </section>
      <ContentCardGrid
        title={`Các sản phẩm của ${short}`}
        aside={products.data ? `${prods.total} sản phẩm` : undefined}
        footer={
          prods.total > 0 && (
            <Pagination
              page={prods.page}
              totalPages={prods.totalPages}
              onPageChange={setProductPage}
              totalItems={prods.total}
              pageSize={PRODUCTS_PER_PAGE}
              itemLabel="sản phẩm"
            />
          )
        }
      >
        {products.loading && !products.data ? (
          // U-39: đang tải: khung chờ thẻ sản phẩm (trước hiện "Chưa có sản phẩm nào" trong lúc chờ)
          <div className="col-span-full">
            <CardGridSkeleton count={3} />
          </div>
        ) : products.error && !products.data ? (
          // D-02: đọc lỗi thì báo lỗi + Thử lại, không hiện như danh sách rỗng
          <LoadError className="col-span-full" onRetry={products.reload} retrying={products.loading} />
        ) : prods.total === 0 ? (
          <div className="col-span-full">
            <EmptyState
              variant="card"
              title="Chưa có sản phẩm nào"
              description="Nhóm chưa có sản phẩm được công khai."
            />
          </div>
        ) : (
          prods.items.map((p) => <ProductCardItem key={p.id} product={p} />)
        )}
      </ContentCardGrid>
      {/* U-52: kết nối nhóm đã hoàn thành với doanh nghiệp (trang hồ sơ nhóm không có thanh tab nên là một khối riêng) */}
      <section>
        <h2 className="mb-5 text-section">Kết nối đã hoàn thành</h2>
        <div className="rounded-card border border-line bg-white px-4 pt-4 pb-5 shadow-card sm:px-5">
          <CompletedConnections groupId={group.id} />
        </div>
      </section>
    </PageContainer>
  )
}
