'use client'

import ProductCard from '@/components/ui/content-card/product'
import { getInitials } from '@/components/ui/avatar/avatar'
import type { Product } from '@/types'
import { getGroupSync } from '@/api/groups'
import { PRODUCT_KIND_LABEL } from '@/constants/options'
import { formatDate } from '@/lib/format'

/** Thẻ sản phẩm: lấy dữ liệu Product -> ProductCard */
export default function ProductCardItem({ product }: { product: Product }) {
  const group = getGroupSync(product.groupId)
  const groupName = group?.name ?? 'Nhóm sinh viên'
  return (
    <ProductCard
      href={`/products/${product.id}`}
      faculty={product.faculty}
      kindLabel={PRODUCT_KIND_LABEL[product.kind]}
      title={product.title}
      summary={product.summary}
      groupName={groupName}
      groupInitials={getInitials(groupName.replace(/^Nhóm\s+/i, ''))}
      tags={product.tech}
      date={formatDate(product.postedAt)}
      coverUrl={product.coverUrl}
    />
  )
}
