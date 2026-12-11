import type { Metadata } from 'next'
import ProblemDetailView from '@/features/marketplace/components/problem-detail-view'

// tiêu đề tab (trước chỉ ghi "UIT Connect"); dữ liệu ở chế độ dữ liệu mẫu nằm trong trình duyệt nên không lấy được tên bài ở server
export const metadata: Metadata = { title: 'Chi tiết bài toán' }

export default async function ProblemDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ProblemDetailView id={id} />
}
