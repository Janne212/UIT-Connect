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
import LoadError from '@/components/ui/empty-state/load-error'
import DetailHero from '@/components/ui/pagehero/detail'
import AuthorCard from '@/components/ui/owner-info/author-card'
import Icon from '@/components/ui/icon/icon'
import { getInitials } from '@/components/ui/avatar/avatar'
import {
  canViewProblem,
  getProblem,
  getProblemState,
  incrementProblemViews,
  isProblemSolved,
  listSimilarProblems,
} from '@/api/problems'
import {
  canRespondInvitation,
  findInvitationSync,
  findOpenConnectionSync,
  findProblemSolutionSync,
  studentPartyName,
} from '@/api/connections'
import { getCompanySync } from '@/api/users'
import { read } from '@/api/mock/db'
import { BACKEND } from '@/api/backend/config'
import { can } from '@/constants/roles'
import { useApi } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import { daysLeft, formatDate } from '@/lib/format'
import {
  AcceptInvitationModal,
  RejectInvitationModal,
} from '@/features/connections/components/respond-invitation-modals'
import ConnectProblemModal from './connect-problem-modal'
import DetailSkeleton from './detail-skeleton'
import AttachmentList from './attachment-list'
import OwnerEditAction from './owner-edit-action'
import PostStatusBanner from './post-status-banner'
import ProblemCardItem from './problem-card-item'
import ProblemSolutionCard from './problem-solution-card'

/** Trang chi tiết bài toán (Figma: 8. Chi tiết bài toán) */
export default function ProblemDetailView({ id }: { id: string }) {
  const { session } = useSession()
  const pathname = usePathname()
  const [connectOpen, setConnectOpen] = useState(false)
  const [respond, setRespond] = useState<'accept' | 'reject' | null>(null)
  // U-38: đổi bài (bấm thẻ "tương tự") thì hiện khung chờ, không giữ nội dung / danh sách tương tự của bài trước
  const {
    data: problem,
    loading,
    error,
    reload,
  } = useApi(() => getProblem(id), [id], { resetOnChange: true })
  const similar = useApi(
    () => (problem ? listSimilarProblems(problem) : Promise.resolve([])),
    [problem?.id],
    { resetOnChange: true },
  )

  // Đếm lượt xem 1 lần cho mỗi bài (tránh đếm 2 lần ở chế độ dev - React Strict Mode)
  const counted = useRef<string | null>(null)
  useEffect(() => {
    if (counted.current === id) return
    counted.current = id
    incrementProblemViews(id)
  }, [id])

  if (loading && problem === undefined) return <DetailSkeleton />
  // D-02: đọc lỗi (mất mạng, server lỗi) thì báo lỗi + Thử lại, không báo "Không tìm thấy"
  if (error && problem === undefined) {
    return (
      <PageContainer>
        <LoadError onRetry={reload} retrying={loading} />
      </PageContainer>
    )
  }

  const isOwner = !!problem && session?.role === 'company' && session.userId === problem.companyId
  // U-38: quyền xem giống database (thêm các bên của kết nối tới bài), xem canViewProblem
  if (!problem || !canViewProblem(problem, session)) {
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
  // U-55: bài toán đã giải quyết: nhãn "Đã giải quyết" + khối kết quả (nhóm thực hiện, mô tả kết quả, sản phẩm hoàn thiện)
  const solved = isProblemSolved(problem)
  const left = daysLeft(problem.deadline)
  // U-45: chế độ Supabase bộ nhớ đệm chỉ có kết nối của chính người xem, nên chỉ chủ bài mới đếm đúng; người khác
  // không hiện số (trước hiện số sai). Không đếm yêu cầu đã rút / hết hạn không ai phản hồi
  const proposals =
    BACKEND && !isOwner
      ? []
      : read().connections.filter((c) => c.problemId === problem.id && c.status !== 'withdrawn')
  const existing = session ? findOpenConnectionSync(session, { problemId: problem.id }) : null
  // UC3: email mời của doanh nghiệp mở thẳng trang này -> khu vực Tạo kết nối thành Đồng ý / Từ chối
  const invitation = session ? findInvitationSync(session, problem.id) : null

  let action
  if (!session) {
    action = (
      <LinkButton href={`/login?next=${encodeURIComponent(pathname)}`} variant="accent" fullWidth>
        Đăng nhập để kết nối
      </LinkButton>
    )
  } else if (isOwner) {
    // U-20: chủ bài sửa thẳng từ trang chi tiết (trước đây chỉ có nút "Quản lý bài đăng")
    action = (
      <OwnerEditAction
        status={problem.status}
        editHref={`/forms/problem?edit=${problem.id}`}
        from={pathname}
        manageHref="/manage/company-posts"
      />
    )
  } else if (can(session.role, 'connectToProblem')) {
    action = invitation ? (
      <div className="flex flex-col gap-2">
        {canRespondInvitation(invitation, session) ? (
          <>
            <p className="text-center text-caption text-text-2">
              {company?.name ?? 'Doanh nghiệp'} đã mời {studentPartyName(invitation)} kết nối bài toán này.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="danger-outline" fullWidth onClick={() => setRespond('reject')}>
                Từ chối
              </Button>
              <Button variant="accent" fullWidth onClick={() => setRespond('accept')} className="font-semibold">
                Đồng ý
              </Button>
            </div>
          </>
        ) : (
          <p className="rounded-control bg-surface px-3 py-2.5 text-center text-caption text-text-3">
            {company?.name ?? 'Doanh nghiệp'} đã mời {studentPartyName(invitation)} kết nối bài toán này. Chỉ Trưởng
            nhóm có thể đồng ý hoặc từ chối.
          </p>
        )}
        <Link
          href={`/connections?open=${invitation.id}`}
          className="text-center text-caption font-semibold text-brand hover:underline"
        >
          Xem chi tiết lời mời
        </Link>
      </div>
    ) : existing ? (
      // U-85: đã tạo kết nối (đang chờ / đang triển khai) thì nút "Tạo kết nối bài toán" (cam) thay bằng
      // "Xem tiến trình kết nối" (xanh), mở thẳng popup kết nối (đang triển khai: tab Tiến trình)
      <div className="flex flex-col gap-2">
        <p className="text-center text-caption text-text-2">
          {existing.status === 'in_progress' ? 'Kết nối đang triển khai.' : 'Đã gửi kết nối, đang chờ phản hồi.'}
        </p>
        <LinkButton href={`/connections?open=${existing.id}`} variant="primary" fullWidth>
          Xem tiến trình kết nối
        </LinkButton>
      </div>
    ) : problem.status !== 'approved' ? (
      // U-38: bên của một kết nối cũ xem được bài đã ẩn / chưa duyệt nhưng không gửi kết nối mới được
      <Button fullWidth disabled>
        Bài toán chưa công khai
      </Button>
    ) : solved ? (
      <Button fullWidth disabled>
        Bài toán đã được giải quyết
      </Button>
    ) : state === 'expired' ? (
      <Button fullWidth disabled>
        Đã hết hạn
      </Button>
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
    // U-35: tải xong thì nội dung hiện dần (trước: khung chờ đổi sang nội dung cái rụp)
    <PageContainer className="flex animate-fade-in flex-col gap-6">
      <PostStatusBanner
        status={problem.status}
        review={problem.review}
        owner={isOwner || can(session?.role, 'reviewPosts')}
      />
      <DetailHero
        title={problem.title}
        badge={solved ? 'Đã giải quyết' : undefined}
        coverUrl={problem.coverUrl}
        field={problem.field}
        seed={problem.id}
        views={problem.views}
        author={company?.name ?? ''}
        authorHref={company ? `/profiles/company/${company.id}` : undefined}
        date={formatDate(problem.postedAt)}
        tags={problem.tags}
      />
      {solved && <ProblemSolutionCard solution={findProblemSolutionSync(problem.id)} signedIn={!!session} />}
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
            // U-22: tệp đính kèm khi đăng bài (trước đây chọn tệp xong không nơi nào hiện)
            ...(problem.attachments.length
              ? [{ title: 'Tệp đính kèm', content: <AttachmentList items={problem.attachments} signedIn={!!session} /> }]
              : []),
          ]}
        />
        <div className="flex flex-col gap-5">
          <JoinCard
            // U-45: hạn là hôm nay thì không ghi "Còn 0 ngày"
            badge={solved ? 'Đã giải quyết' : state === 'expired' ? 'Đã hết hạn' : left === 0 ? 'Hạn chót hôm nay' : `Còn ${left} ngày`}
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
          {/* U-49: thẻ doanh nghiệp đăng bài, mở trang hồ sơ doanh nghiệp (trước chỉ có tên DN ở đầu trang là link, sinh viên
              không nhận ra nên không tìm thấy trang thông tin doanh nghiệp) */}
          {company && (
            <AuthorCard
              title="Doanh nghiệp đăng bài"
              authors={[
                {
                  name: company.name,
                  initials: company.shortName,
                  role: company.tagline || 'Doanh nghiệp',
                  href: `/profiles/company/${company.id}`,
                  tone: 'accent',
                  src: company.logoUrl,
                },
              ]}
              footer={
                <Link
                  href={`/profiles/company/${company.id}`}
                  className="inline-flex items-center gap-1 text-small font-semibold text-brand hover:underline"
                >
                  Xem hồ sơ doanh nghiệp <Icon name="arrow-right" size={14} />
                </Link>
              }
            />
          )}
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
          problem={problem}
          session={session}
        />
      )}
      {session && invitation && canRespondInvitation(invitation, session) && (
        <>
          <AcceptInvitationModal
            open={respond === 'accept'}
            onClose={() => setRespond(null)}
            connection={invitation}
            session={session}
          />
          <RejectInvitationModal
            open={respond === 'reject'}
            onClose={() => setRespond(null)}
            connection={invitation}
            session={session}
          />
        </>
      )}
    </PageContainer>
  )
}
