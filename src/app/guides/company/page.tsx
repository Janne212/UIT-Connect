import type { Metadata } from 'next'
import DocPage from '@/components/shared/doc-page/doc-page'
import { COMPANY_FAQ, COMPANY_GUIDE } from '@/constants/legal'

export const metadata: Metadata = { title: 'Hướng dẫn doanh nghiệp' }

export default function CompanyGuidePage() {
  return (
    <DocPage
      title="Hướng dẫn doanh nghiệp"
      sections={COMPANY_GUIDE}
      faq={COMPANY_FAQ}
      supportBanner
      asideCard={{
        title: 'Một hồ sơ tốt, nhiều cơ hội hơn',
        text: 'Hãy cập nhật lĩnh vực, định hướng hợp tác và đại diện kết nối để sinh viên hiểu rõ doanh nghiệp của bạn.',
        link: { label: 'Xem hồ sơ của tôi →', href: '/profiles/company' },
      }}
    />
  )
}
