import CompanyProfileView from '@/features/profiles/components/company-profile-view'

/** Hồ sơ doanh nghiệp - tab Bài toán */
export default async function CompanyProblemsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <CompanyProfileView id={id} initialTab="problems" />
}
