'use client'

import ProductCard from '@/components/ui/content-card/product'
import { getInitials } from '@/components/ui/avatar/avatar'
import type { Product } from '@/types'
import { getGroupSync } from '@/api/groups'
import { getStudentSync } from '@/api/users'
import { PRODUCT_KIND_LABEL } from '@/constants/options'
import { formatDate } from '@/lib/format'

/** Thẻ sản phẩm: lấy dữ liệu Product -> ProductCard */
export default function ProductCardItem({
  product,
  layout = 'grid',
}: {
  product: Product
  /** U-16: thẻ đứng hoặc hàng ngang */
  layout?: 'grid' | 'list'
}) {
  // sản phẩm của nhóm -> tên nhóm; sản phẩm cá nhân (U-03, không có nhóm) -> tên sinh viên đăng
  const ownerName = product.groupId
    ? (getGroupSync(product.groupId)?.name ?? 'Nhóm sinh viên')
    : (getStudentSync(product.authorIds[0])?.name ?? 'Sinh viên')
  return (
    <ProductCard
      href={`/products/${product.id}`}
      faculty={product.faculty}
      kindLabel={PRODUCT_KIND_LABEL[product.kind]}
      title={product.title}
      summary={product.summary}
      groupName={ownerName}
      groupInitials={getInitials(ownerName.replace(/^Nhóm\s+/i, ''))}
      tags={product.tech}
      date={formatDate(product.postedAt)}
      coverUrl={product.coverUrl}
      field={product.field}
      layout={layout}
    />
  )
}
