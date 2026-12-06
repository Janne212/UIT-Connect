import CompanyProfileView from '@/features/profiles/components/company-profile-view'

/** Hồ sơ doanh nghiệp - tab Giới thiệu */
export default async function CompanyIntroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <CompanyProfileView id={id} initialTab="intro" />
}
