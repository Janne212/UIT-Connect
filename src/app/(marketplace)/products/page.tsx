import type { Metadata } from 'next'
import ProductListView from '@/features/marketplace/components/product-list-view'

export const metadata: Metadata = { title: 'Sản phẩm sinh viên' }

export default function ProductsPage() {
  return <ProductListView />
}
