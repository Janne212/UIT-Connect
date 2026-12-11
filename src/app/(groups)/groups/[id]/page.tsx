import type { Metadata } from 'next'
import GroupProfileView from '@/features/groups/components/group-profile-view'

/** Hồ sơ nhóm (công khai) */
// tiêu đề tab (trước chỉ ghi "UIT Connect"); dữ liệu ở chế độ dữ liệu mẫu nằm trong trình duyệt nên không lấy được tên bài ở server
export const metadata: Metadata = { title: 'Hồ sơ nhóm' }

export default async function GroupProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <GroupProfileView id={id} />
}
