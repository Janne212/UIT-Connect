import type { Metadata } from 'next'
import CompanyProfileView from '@/features/profiles/components/company-profile-view'

/** Hồ sơ doanh nghiệp - tab Giới thiệu */
// tiêu đề tab (trước chỉ ghi "UIT Connect"); dữ liệu ở chế độ dữ liệu mẫu nằm trong trình duyệt nên không lấy được tên bài ở server
export const metadata: Metadata = { title: 'Hồ sơ doanh nghiệp' }

export default async function CompanyIntroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <CompanyProfileView id={id} initialTab="intro" />
}
