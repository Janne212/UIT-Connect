'use client'

import Link from 'next/link'
import ContentCardGrid from '@/components/ui/content-card-grid/grp-product'
import { useApi } from '@/hooks/use-api'
import { listProblems } from '@/api/problems'
import { listProducts } from '@/api/products'
import ProblemCardItem from '@/features/marketplace/components/problem-card-item'
import ProductCardItem from '@/features/marketplace/components/product-card-item'
import CardGridSkeleton from '@/features/marketplace/components/card-grid-skeleton'
import LoadError from '@/components/ui/empty-state/load-error'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LinkButton from '@/components/ui/button/link-button'
import { useSession } from '@/hooks/use-session'
import type { Role } from '@/types'

/**
 * U-41: nút ở ô trống theo vai trò: người đăng được loại bài đó thì mời đăng bài đầu tiên, khách thì mời đăng ký.
 * Vai trò khác (giảng viên, sinh viên với bài toán…) chỉ thấy lời nhắn.
 */
const EMPTY_ACTION: Record<'problems' | 'products', Partial<Record<Role | 'guest', [string, string]>>> = {
  problems: {
    company: ['/forms/problem', 'Đăng bài toán đầu tiên'],
    guest: ['/register/company', 'Đăng ký doanh nghiệp'],
  },
  products: {
    student: ['/forms/product', 'Đăng sản phẩm đầu tiên'],
    guest: ['/register/student', 'Đăng ký sinh viên'],
  },
}

/** Hai khối "Bài toán doanh nghiệp" và "Sản phẩm sinh viên" mới nhất ở trang chủ */
export default function LatestPosts() {
  const problems = useApi(() => listProblems({ state: 'open' }))
  const products = useApi(() => listProducts())
  const { session } = useSession()
  const role = session?.role ?? 'guest'
  // U-41: chưa có bài thì bỏ nút "Xem tất cả", ô trống có nút theo vai trò
  const empty = (kind: 'problems' | 'products', title: string, description: string) => {
    const action = EMPTY_ACTION[kind][role]
    return (
      <EmptyState
        variant="card"
        className="col-span-full"
        icon={kind === 'problems' ? 'file-plus' : 'sparkles'}
        title={title}
        description={description}
        action={
          action && (
            <LinkButton href={action[0]} variant="accent" size="md">
              {action[1]}
            </LinkButton>
          )
        }
      />
    )
  }
  return (
    <div className="flex flex-col gap-16">
      <ContentCardGrid
        title="Bài toán doanh nghiệp"
        aside={problems.data?.length !== 0 && <Link href="/problems">Xem tất cả bài toán →</Link>}
      >
        {problems.data?.length === 0 ? (
          empty(
            'problems',
            'Chưa có bài toán đang mở',
            'Bài toán của doanh nghiệp hiện ở đây sau khi được giảng viên duyệt.',
          )
        ) : problems.data ? (
          problems.data.slice(0, 3).map((p) => <ProblemCardItem key={p.id} problem={p} />)
        ) : problems.error ? (
          // D-02: lỗi thì báo lỗi + Thử lại thay vì khung xương mãi
          <LoadError className="col-span-full" onRetry={problems.reload} retrying={problems.loading} />
        ) : (
          <div className="col-span-full">
            <CardGridSkeleton count={3} />
          </div>
        )}
      </ContentCardGrid>
      <ContentCardGrid
        title="Sản phẩm sinh viên"
        aside={products.data?.length !== 0 && <Link href="/products">Xem tất cả sản phẩm →</Link>}
      >
        {products.data?.length === 0 ? (
          empty(
            'products',
            'Chưa có sản phẩm sinh viên',
            'Project, product, paper của sinh viên UIT hiện ở đây sau khi được giảng viên duyệt.',
          )
        ) : products.data ? (
          products.data.slice(0, 3).map((p) => <ProductCardItem key={p.id} product={p} />)
        ) : products.error ? (
          <LoadError className="col-span-full" onRetry={products.reload} retrying={products.loading} />
        ) : (
          <div className="col-span-full">
            <CardGridSkeleton count={3} />
          </div>
        )}
      </ContentCardGrid>
    </div>
  )
}
