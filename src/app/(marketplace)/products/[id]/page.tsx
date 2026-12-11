import type { Metadata } from 'next'
import ProductDetailView from '@/features/marketplace/components/product-detail-view'

// tiêu đề tab (trước chỉ ghi "UIT Connect"); dữ liệu ở chế độ dữ liệu mẫu nằm trong trình duyệt nên không lấy được tên bài ở server
export const metadata: Metadata = { title: 'Chi tiết sản phẩm' }

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ProductDetailView id={id} />
}
