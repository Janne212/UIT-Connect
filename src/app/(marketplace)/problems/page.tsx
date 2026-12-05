import type { Metadata } from 'next'
import ProblemListView from '@/features/marketplace/components/problem-list-view'

export const metadata: Metadata = { title: 'Bài toán doanh nghiệp' }

export default function ProblemsPage() {
  return <ProblemListView />
}
