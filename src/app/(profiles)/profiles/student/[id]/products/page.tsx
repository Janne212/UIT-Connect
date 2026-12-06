import StudentProfileView from '@/features/profiles/components/student-profile-view'

/** Hồ sơ sinh viên - tab Sản phẩm */
export default async function StudentProductsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <StudentProfileView id={id} initialTab="products" />
}
