import type { Metadata } from 'next'
import ReviewView from '@/features/management/components/review-view'

export const metadata: Metadata = { title: 'Duyệt bài đăng' }

export default function ReviewPage() {
  return <ReviewView />
}
