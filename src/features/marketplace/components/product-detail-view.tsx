'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
import LinkButton from '@/components/ui/button/link-button'
import ContentCardGrid from '@/components/ui/content-card-grid/grp-product'
import JoinCard from '@/components/ui/cta-banner/join'
import DetailContentPanel from '@/components/ui/article-panel/detail-content'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LoadError from '@/components/ui/empty-state/load-error'
import Icon from '@/components/ui/icon/icon'
import AuthorCard from '@/components/ui/owner-info/author-card'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import DetailHero from '@/components/ui/pagehero/detail'
import { getInitials } from '@/components/ui/avatar/avatar'
import { useToast } from '@/components/ui/toast/toast'
import { getProduct, incrementProductViews, listSimilarProducts } from '@/api/products'
import { createProductConnection, findOpenConnectionSync } from '@/api/connections'
import { getGroupSync } from '@/api/groups'
import { getStudentSync } from '@/api/users'
import { read } from '@/api/mock/db'
import { can } from '@/constants/roles'
import { PRODUCT_KIND_LABEL } from '@/constants/options'
import { useAction, useApi } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import { formatDate } from '@/lib/format'
import DetailSkeleton from './detail-skeleton'
import AttachmentList from './attachment-list'
import OwnerEditAction from './owner-edit-action'
import PostStatusBanner from './post-status-banner'
import ProductCardItem from './product-card-item'

/** Trang chi tiết sản phẩm (Figma: 9. Chi tiết sản phẩm) */
export default function ProductDetailView({ id }: { id: string }) {
  const { session } = useSession()
  const pathname = usePathname()
  const toast = useToast()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const { data: product, loading, error, reload } = useApi(() => getProduct(id), [id])
  const similar = useApi(() => (product ? listSimilarProducts(product) : Promise.resolve([])), [product?.id])
  const connect = useAction(createProductConnection)

  // Đếm lượt xem 1 lần cho mỗi bài (tránh đếm 2 lần ở chế độ dev - React Strict Mode)
  const counted = useRef<string | null>(null)
  useEffect(() => {
    if (counted.current === id) return
    counted.current = id
    incrementProductViews(id)
  }, [id])

  if (loading && product === undefined) return <DetailSkeleton />
  // D-02: đọc lỗi (mất mạng, server lỗi) thì báo lỗi + Thử lại, không báo "Không tìm thấy"
  if (error && product === undefined) {
    return (
      <PageContainer>
        <LoadError onRetry={reload} retrying={loading} />
      </PageContainer>
    )
  }

  const isAuthor = !!product && session?.role === 'student' && product.authorIds.includes(session.userId)
  const canSee = product && (product.status === 'approved' || isAuthor || session?.role === 'lecturer')
  if (!product || !canSee) {
    return (
      <PageContainer>
        <EmptyState
          variant="card"
          title="Không tìm thấy sản phẩm"
          description="Sản phẩm không tồn tại hoặc chưa được công khai."
          action={<LinkButton href="/products">Về danh sách sản phẩm</LinkButton>}
        />
      </PageContainer>
    )
  }

  // U-03: sản phẩm cá nhân (không thuộc nhóm) -> chủ sản phẩm là chính sinh viên đăng
  const personal = !product.groupId
  const group = personal ? null : getGroupSync(product.groupId)
  const ownerName = personal
    ? (getStudentSync(product.authorIds[0])?.name ?? 'Sinh viên')
    : (group?.name ?? 'Nhóm sinh viên')
  const ownerHref = personal
    ? `/profiles/student/${product.authorIds[0]}`
    : group
      ? `/groups/${group.id}`
      : undefined
  const leaderId = group?.members.find((m) => m.role === 'leader')?.studentId
  const proposals = read().connections.filter((c) => c.productId === product.id && c.status !== 'withdrawn')
  const existing = session ? findOpenConnectionSync(session, { productId: product.id }) : null

  const sendConnection = async () => {
    if (!session) return
    const res = await connect.run(product.id, session)
    setConfirmOpen(false)
    if (res) {
      toast.show(
        <>
          <strong className="block font-semibold">Yêu cầu kết nối đã được gửi.</strong>
          Bạn sẽ nhận được thông báo khi có phản hồi.
        </>,
      )
    } else if (connect.error) toast.show(connect.error.message, 'danger')
  }

  let action
  if (!session) {
    action = (
      <LinkButton href={`/login?next=${encodeURIComponent(pathname)}`} variant="accent" fullWidth>
        Đăng nhập để kết nối
      </LinkButton>
    )
  } else if (isAuthor) {
    // U-20: người quản lý sản phẩm (sản phẩm cá nhân: người đăng; sản phẩm nhóm: trưởng nhóm hiện tại) sửa thẳng
    // từ trang chi tiết. Thành viên khác chỉ xem, vì database chỉ cho người quản lý sửa (app.owns_post).
    const manager = personal ? product.authorIds[0] === session.userId : leaderId === session.userId
    action = manager ? (
      <OwnerEditAction
        status={product.status}
        editHref={`/forms/product?edit=${product.id}`}
        from={pathname}
        manageHref="/manage/student-posts"
      />
    ) : (
      <p className="rounded-control bg-surface px-3 py-2.5 text-center text-caption text-text-3">
        Bạn là thành viên của sản phẩm này. Chỉ trưởng nhóm có thể chỉnh sửa bài đăng.
      </p>
    )
  } else if (can(session.role, 'connectToProduct')) {
    action = existing ? (
      <Link
        href={`/connections?open=${existing.id}`}
        className="flex h-11 w-full items-center justify-center rounded-control bg-brand-soft text-body font-semibold text-brand"
      >
        Đã gửi kết nối · Xem tiến trình
      </Link>
    ) : (
      <Button variant="accent" fullWidth onClick={() => setConfirmOpen(true)}>
        Tạo kết nối sản phẩm
      </Button>
    )
  } else {
    action = (
      <p className="rounded-control bg-surface px-3 py-2.5 text-center text-caption text-text-3">
        Chỉ doanh nghiệp có thể gửi kết nối tới sản phẩm.
      </p>
    )
  }

  const authors = [
    ...(personal
      ? []
      : [{ name: ownerName, initials: getInitials(ownerName.replace(/^Nhóm\s+/i, '')), href: ownerHref }]),
    ...product.authorIds.map((sid) => {
      const s = getStudentSync(sid)
      return {
        name: s?.name ?? sid,
        role: personal ? 'Sản phẩm cá nhân' : sid === leaderId ? 'Trưởng nhóm' : undefined,
        href: `/profiles/student/${sid}`,
        tone: sid === leaderId ? ('success' as const) : ('neutral' as const),
      }
    }),
  ]

  return (
    // U-35: tải xong thì nội dung hiện dần (trước: khung chờ đổi sang nội dung cái rụp)
    <PageContainer className="flex animate-fade-in flex-col gap-6">
      {(isAuthor || session?.role === 'lecturer') && (
        <PostStatusBanner status={product.status} review={product.review} />
      )}
      <DetailHero
        title={product.title}
        badge={PRODUCT_KIND_LABEL[product.kind].toUpperCase()}
        coverUrl={product.coverUrl}
        field={product.field}
        seed={product.id}
        views={product.views}
        author={ownerName}
        authorHref={ownerHref}
        date={formatDate(product.postedAt)}
        tags={product.tech}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <DetailContentPanel
          sections={[
            { title: 'Mô tả vấn đề', content: product.description.map((p, i) => <p key={i}>{p}</p>) },
            {
              title: 'Kết quả nổi bật',
              content: (
                <>
                  {product.metrics.length > 0 && (
                    <div className="not-prose mb-4 grid gap-3 sm:grid-cols-3">
                      {product.metrics.map((m) => (
                        <div
                          key={m.label}
                          className="rounded-control border border-brand-soft bg-brand-softer px-4 py-4"
                        >
                          <p className="font-heading text-[30px] leading-9 font-extrabold tracking-tight text-brand">{m.value}</p>
                          <p className="mt-1 text-caption text-text-3">{m.label}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {product.highlights.map((h, i) => (
                    <p key={i}>{h}</p>
                  ))}
                </>
              ),
            },
            ...(product.githubUrl || product.demoUrl
              ? [
                  {
                    title: 'Liên kết',
                    content: (
                      <div className="flex flex-wrap gap-3">
                        {product.githubUrl && (
                          <a
                            href={product.githubUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-10 items-center gap-2 rounded-control border border-line px-4 text-small font-semibold text-brand hover:bg-brand-softer"
                          >
                            <Icon name="link" size={14} /> Mã nguồn GitHub
                          </a>
                        )}
                        {product.demoUrl && (
                          <a
                            href={product.demoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-10 items-center gap-2 rounded-control border border-line px-4 text-small font-semibold text-brand hover:bg-brand-softer"
                          >
                            <Icon name="video" size={14} /> Video demo
                          </a>
                        )}
                      </div>
                    ),
                  },
                ]
              : []),
            // U-22: tệp đính kèm khi đăng bài (trước đây chọn tệp xong không nơi nào hiện)
            ...(product.attachments.length
              ? [{ title: 'Tệp đính kèm', content: <AttachmentList items={product.attachments} signedIn={!!session} /> }]
              : []),
          ]}
        />
        <div className="flex flex-col gap-5">
          <JoinCard
            details={[
              { label: 'Hình thức', value: product.collaboration },
              { label: 'Thời gian', value: product.timeline || '—' },
              { label: 'Quy mô nhóm', value: personal ? 'Cá nhân' : product.teamSize },
            ]}
            action={action}
            count={proposals.length}
            countNoun="doanh nghiệp"
            avatars={proposals.map(
              (c) =>
                read()
                  .companies.find((x) => x.id === c.companyId)
                  ?.shortName.slice(0, 1) ?? '?',
            )}
          />
          <AuthorCard authors={authors} />
        </div>
      </div>
      {product.status === 'approved' && similar.data && similar.data.length > 0 && (
        <ContentCardGrid
          className="mt-10"
          title="Các sản phẩm tương tự của sinh viên UIT"
          aside={<Link href="/products">Xem tất cả sản phẩm →</Link>}
        >
          {similar.data.map((p) => (
            <ProductCardItem key={p.id} product={p} />
          ))}
        </ContentCardGrid>
      )}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={sendConnection}
        loading={connect.pending}
        tone="accent"
        title="Tạo kết nối sản phẩm"
        message={`Gửi yêu cầu kết nối tới ${ownerName} cho sản phẩm “${product.title}”?`}
        confirmLabel="Gửi yêu cầu"
      />
    </PageContainer>
  )
}
