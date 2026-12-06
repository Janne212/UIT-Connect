'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
import LinkButton from '@/components/ui/button/link-button'
import BenefitsCard from '@/components/ui/card/benefits'
import ContentCardGrid from '@/components/ui/content-card-grid/grp-product'
import JoinCard from '@/components/ui/cta-banner/join'
import DetailContentPanel from '@/components/ui/article-panel/detail-content'
import EmptyState from '@/components/ui/empty-state/empty-state'
import DetailHero from '@/components/ui/pagehero/detail'
import { getInitials } from '@/components/ui/avatar/avatar'
import { getProblem, getProblemState, incrementProblemViews, listSimilarProblems } from '@/api/problems'
import { findOpenConnectionSync, studentPartyName } from '@/api/connections'
import { getCompanySync } from '@/api/users'
import { read } from '@/api/mock/db'
import { can } from '@/constants/roles'
import { useApi } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import { daysLeft, formatDate } from '@/lib/format'
import ConnectProblemModal from './connect-problem-modal'
import DetailSkeleton from './detail-skeleton'
import PostStatusBanner from './post-status-banner'
import ProblemCardItem from './problem-card-item'

/** Trang chi tiết bài toán (Figma: 8. Chi tiết bài toán) */
export default function ProblemDetailView({ id }: { id: string }) {
  const { session } = useSession()
  const pathname = usePathname()
  const [connectOpen, setConnectOpen] = useState(false)
  const { data: problem, loading } = useApi(() => getProblem(id), [id])
  const similar = useApi(() => (problem ? listSimilarProblems(problem) : Promise.resolve([])), [problem?.id])

  // Đếm lượt xem 1 lần cho mỗi bài (tránh đếm 2 lần ở chế độ dev - React Strict Mode)
  const counted = useRef<string | null>(null)
  useEffect(() => {
    if (counted.current === id) return
    counted.current = id
    incrementProblemViews(id)
  }, [id])

  if (loading && problem === undefined) return <DetailSkeleton />

  const isOwner = !!problem && session?.role === 'company' && session.userId === problem.companyId
  const canSee = problem && (problem.status === 'approved' || isOwner || session?.role === 'lecturer')
  if (!problem || !canSee) {
    return (
      <PageContainer>
        <EmptyState
          variant="card"
          title="Không tìm thấy bài toán"
          description="Bài toán không tồn tại hoặc chưa được công khai."
          action={<LinkButton href="/problems">Về danh sách bài toán</LinkButton>}
        />
      </PageContainer>
    )
  }

  const company = getCompanySync(problem.companyId)
  const state = getProblemState(problem)
  const left = daysLeft(problem.deadline)
  const proposals = read().connections.filter((c) => c.problemId === problem.id && c.status !== 'withdrawn')
  const existing = session ? findOpenConnectionSync(session, { problemId: problem.id }) : null

  let action
  if (!session) {
    action = (
      <LinkButton href={`/login?next=${encodeURIComponent(pathname)}`} variant="accent" fullWidth>
        Đăng nhập để kết nối
      </LinkButton>
    )
  } else if (isOwner) {
    action = (
      <LinkButton href="/manage/company-posts" variant="outline" fullWidth>
        Quản lý bài đăng
      </LinkButton>
    )
  } else if (can(session.role, 'connectToProblem')) {
    action =
      state === 'expired' ? (
        <Button fullWidth disabled>
          Đã hết hạn
        </Button>
      ) : existing ? (
        <Link
          href="/connections"
          className="flex h-11 w-full items-center justify-center rounded-control bg-brand-soft text-body font-semibold text-brand"
        >
          Đã gửi kết nối · Xem tiến trình
        </Link>
      ) : (
        <Button variant="accent" fullWidth onClick={() => setConnectOpen(true)} className="font-semibold">
          Tạo kết nối bài toán
        </Button>
      )
  } else {
    action = (
      <p className="rounded-control bg-surface px-3 py-2.5 text-center text-caption text-text-3">
        Chỉ sinh viên có thể gửi kết nối tới bài toán.
      </p>
    )
  }

  return (
    <PageContainer className="flex flex-col gap-6">
      {(isOwner || session?.role === 'lecturer') && (
        <PostStatusBanner status={problem.status} review={problem.review} />
      )}
      <DetailHero
        title={problem.title}
        coverUrl={problem.coverUrl}
        views={problem.views}
        author={company?.name ?? ''}
        authorHref={company ? `/profiles/company/${company.id}` : undefined}
        date={formatDate(problem.postedAt)}
        tags={problem.tags}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <DetailContentPanel
          sections={[
            { title: 'Mô tả vấn đề', content: problem.description.map((p, i) => <p key={i}>{p}</p>) },
            ...(problem.requirements.length
              ? [
                  {
                    title: 'Yêu cầu và kỹ năng mong muốn',
                    content: problem.requirements.map((p, i) => <p key={i}>{p}</p>),
                  },
                ]
              : []),
            ...(problem.expectedResults.length
              ? [
                  {
                    title: 'Kết quả bàn giao mong đợi',
                    content: problem.expectedResults.map((p, i) => <p key={i}>{p}</p>),
                  },
                ]
              : []),
          ]}
        />
        <div className="flex flex-col gap-5">
          <JoinCard
            badge={state === 'expired' ? 'Đã hết hạn' : `Còn ${left} ngày`}
            details={[
              { label: 'Hình thức', value: problem.collaboration },
              { label: 'Thời hạn', value: formatDate(problem.deadline) },
              { label: 'Quy mô nhóm', value: problem.teamSize },
            ]}
            action={action}
            count={proposals.length}
            avatars={proposals.map((c) =>
              getInitials(studentPartyName(c).replace(/^Nhóm\s+/i, '')).slice(0, 1),
            )}
          />
          <BenefitsCard items={problem.benefits} />
        </div>
      </div>
      {problem.status === 'approved' && similar.data && similar.data.length > 0 && (
        <ContentCardGrid
          className="mt-10"
          title="Các bài toán tương tự từ Doanh nghiệp"
          aside={<Link href="/problems">Xem tất cả bài toán →</Link>}
        >
          {similar.data.map((p) => (
            <ProblemCardItem key={p.id} problem={p} />
          ))}
        </ContentCardGrid>
      )}
      {session && can(session.role, 'connectToProblem') && (
        <ConnectProblemModal
          open={connectOpen}
          onClose={() => setConnectOpen(false)}
          problemId={problem.id}
          session={session}
        />
      )}
    </PageContainer>
  )
}
