import { redirect } from 'next/navigation'

/** U-34: hồ sơ là một trang, tab Bài toán đổi ngay trong trang. Link cũ .../problems chuyển về trang hồ sơ. */
export default async function LegacyCompanyProblemsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/profiles/company/${id}`)
}
