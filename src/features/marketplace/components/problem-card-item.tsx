'use client'

import ChallengeCard from '@/components/ui/content-card/challenge'
import type { Problem } from '@/types'
import { getCompanySync } from '@/api/users'
import { getProblemState } from '@/api/problems'
import { daysLeft, formatDate } from '@/lib/format'

/** Thẻ bài toán: lấy dữ liệu Problem -> ChallengeCard */
export default function ProblemCardItem({
  problem,
  layout = 'grid',
}: {
  problem: Problem
  /** U-16: thẻ đứng hoặc hàng ngang */
  layout?: 'grid' | 'list'
}) {
  const company = getCompanySync(problem.companyId)
  return (
    <ChallengeCard
      href={`/problems/${problem.id}`}
      field={problem.field}
      title={problem.title}
      summary={problem.summary}
      company={company?.name ?? ''}
      companyInitials={company?.shortName ?? '?'}
      tags={problem.tags}
      date={formatDate(problem.postedAt)}
      state={getProblemState(problem)}
      daysLeft={daysLeft(problem.deadline)}
      coverUrl={problem.coverUrl}
      layout={layout}
    />
  )
}
