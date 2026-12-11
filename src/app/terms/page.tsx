import type { Metadata } from 'next'
import DocPage from '@/components/shared/doc-page/doc-page'
import { TERMS } from '@/constants/legal'

export const metadata: Metadata = { title: 'Điều khoản dịch vụ' }

export default function TermsPage() {
  return (
    <DocPage
      title="Điều khoản dịch vụ"
      sections={TERMS}
      asideCard={{
        title: 'Bạn cần hỗ trợ?',
        text: 'Gửi câu hỏi về điều khoản hoặc báo cáo vi phạm đến đội ngũ UIT Connect.',
        link: { label: 'connect@uit.edu.vn', href: 'mailto:connect@uit.edu.vn' },
      }}
    />
  )
}
