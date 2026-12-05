'use client'

import Link from 'next/link'
import ContentCardGrid from '@/components/ui/content-card-grid/grp-product'
import { useApi } from '@/hooks/use-api'
import { listProblems } from '@/api/problems'
import { listProducts } from '@/api/products'
import ProblemCardItem from '@/features/marketplace/components/problem-card-item'
import ProductCardItem from '@/features/marketplace/components/product-card-item'
import CardGridSkeleton from '@/features/marketplace/components/card-grid-skeleton'

/** Hai khối "Bài toán doanh nghiệp" và "Sản phẩm sinh viên" mới nhất ở trang chủ */
export default function LatestPosts() {
  const problems = useApi(() => listProblems({ state: 'open' }))
  const products = useApi(() => listProducts())
  return (
    <div className="flex flex-col gap-16">
      <ContentCardGrid
        title="Bài toán doanh nghiệp"
        aside={<Link href="/problems">Xem tất cả bài toán →</Link>}
      >
        {problems.data ? (
          problems.data.slice(0, 3).map((p) => <ProblemCardItem key={p.id} problem={p} />)
        ) : (
          <div className="col-span-full">
            <CardGridSkeleton count={3} />
          </div>
        )}
      </ContentCardGrid>
      <ContentCardGrid title="Sản phẩm sinh viên" aside={<Link href="/products">Xem tất cả sản phẩm →</Link>}>
        {products.data ? (
          products.data.slice(0, 3).map((p) => <ProductCardItem key={p.id} product={p} />)
        ) : (
          <div className="col-span-full">
            <CardGridSkeleton count={3} />
          </div>
        )}
      </ContentCardGrid>
    </div>
  )
}
