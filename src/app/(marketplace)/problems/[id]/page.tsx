import ProblemDetailView from '@/features/marketplace/components/problem-detail-view'

export default async function ProblemDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ProblemDetailView id={id} />
}
