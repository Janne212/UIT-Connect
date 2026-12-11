import type { Metadata } from 'next'
import { Suspense } from 'react'
import ProductForm from '@/features/management/components/product-form'

export const metadata: Metadata = { title: 'Đăng sản phẩm' }

/** /forms/product (thêm mới) hoặc /forms/product?edit=<id> (chỉnh sửa) */
export default function ProductFormPage() {
  return (
    <Suspense>
      <ProductForm />
    </Suspense>
  )
}
