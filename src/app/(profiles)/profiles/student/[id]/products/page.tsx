import { redirect } from 'next/navigation'

/** U-34: hồ sơ là một trang, tab Sản phẩm đổi ngay trong trang. Link cũ .../products chuyển về trang hồ sơ. */
export default async function LegacyStudentProductsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/profiles/student/${id}`)
}
