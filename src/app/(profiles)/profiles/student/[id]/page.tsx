import type { Metadata } from 'next'
import StudentProfileView from '@/features/profiles/components/student-profile-view'

/** Hồ sơ sinh viên - tab Giới thiệu */
// tiêu đề tab (trước chỉ ghi "UIT Connect"); dữ liệu ở chế độ dữ liệu mẫu nằm trong trình duyệt nên không lấy được tên bài ở server
export const metadata: Metadata = { title: 'Hồ sơ sinh viên' }

export default async function StudentIntroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <StudentProfileView id={id} initialTab="intro" />
}
