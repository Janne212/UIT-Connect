import type { Metadata } from 'next'
import DocPage from '@/components/shared/doc-page/doc-page'
import { PRIVACY } from '@/constants/legal'

export const metadata: Metadata = { title: 'Chính sách quyền riêng tư' }

export default function PrivacyPage() {
  return (
    <DocPage
      title="Chính sách quyền riêng tư"
      sections={PRIVACY}
      asideCard={{
        title: 'Bạn cần hỗ trợ?',
        text: 'Gửi yêu cầu hoặc thắc mắc về dữ liệu cá nhân đến đội ngũ UIT Connect.',
        link: { label: 'connect@uit.edu.vn', href: 'mailto:connect@uit.edu.vn' },
      }}
    />
  )
}
