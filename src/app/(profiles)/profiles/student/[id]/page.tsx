import StudentProfileView from '@/features/profiles/components/student-profile-view'

/** Hồ sơ sinh viên - tab Giới thiệu */
export default async function StudentIntroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <StudentProfileView id={id} initialTab="intro" />
}
