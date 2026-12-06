import type { Metadata } from 'next'
import DocPage from '@/components/shared/doc-page/doc-page'
import { STUDENT_FAQ, STUDENT_GUIDE } from '@/constants/legal'

export const metadata: Metadata = { title: 'Hướng dẫn sinh viên' }

export default function StudentGuidePage() {
  return (
    <DocPage
      title="Hướng dẫn sinh viên"
      sections={STUDENT_GUIDE}
      faq={STUDENT_FAQ}
      supportBanner
      asideCard={{
        title: 'Một hồ sơ tốt, nhiều cơ hội hơn',
        text: 'Hãy cập nhật kỹ năng, lĩnh vực quan tâm và các sản phẩm tiêu biểu để doanh nghiệp hiểu rõ năng lực của bạn.',
        link: { label: 'Xem hồ sơ của tôi →', href: '/profiles/student' },
      }}
    />
  )
}
