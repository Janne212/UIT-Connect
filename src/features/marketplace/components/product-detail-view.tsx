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
import DetailHero from '@/components/ui/pagehero/detail'
import { getInitials } from '@/components/ui/avatar/avatar'
import { canViewProduct, getProduct, incrementProductViews, listSimilarProducts } from '@/api/products'
import { findOpenConnectionSync } from '@/api/connections'
import { getGroupSync } from '@/api/groups'
import { getStudentSync } from '@/api/users'
import { read } from '@/api/mock/db'
import { BACKEND } from '@/api/backend/config'
import { can } from '@/constants/roles'
import { PRODUCT_KIND_LABEL } from '@/constants/options'
import { useApi } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import { formatDate } from '@/lib/format'
import DetailSkeleton from './detail-skeleton'
import AttachmentList from './attachment-list'
import ConnectProductModal from './connect-product-modal'
import OwnerEditAction from './owner-edit-action'
import PostStatusBanner from './post-status-banner'
import ProductCardItem from './product-card-item'

/** Trang chi tiết sản phẩm (Figma: 9. Chi tiết sản phẩm) */
export default function ProductDetailView({ id }: { id: string }) {
  const { session } = useSession()
  const pathname = usePathname()
  const [connectOpen, setConnectOpen] = useState(false)
  // U-38: đổi bài (bấm thẻ "tương tự") thì hiện khung chờ, không giữ nội dung / danh sách tương tự của bài trước
  const {
    data: product,
    loading,
    error,
    reload,
  } = useApi(() => getProduct(id), [id], { resetOnChange: true })
  const similar = useApi(
    () => (product ? listSimilarProducts(product) : Promise.resolve([])),
    [product?.id],
    { resetOnChange: true },
  )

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
  // U-38: quyền xem giống database (thêm thành viên nhóm, các bên của kết nối), xem canViewProduct
  if (!product || !canViewProduct(product, session)) {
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
  // U-38: thành viên nhóm sở hữu không đứng tên tác giả cũng là người trong nhóm (xem được bài chưa công khai)
  const isMember = session?.role === 'student' && !!group?.members.some((m) => m.studentId === session.userId)
  // U-45: chế độ Supabase bộ nhớ đệm chỉ có kết nối của chính người xem: chỉ người của sản phẩm mới đếm đúng
  const proposals =
    BACKEND && !(isAuthor || isMember)
      ? []
      : read().connections.filter((c) => c.productId === product.id && c.status !== 'withdrawn')
  const existing = session ? findOpenConnectionSync(session, { productId: product.id }) : null

  let action
  if (!session) {
    action = (
      <LinkButton href={`/login?next=${encodeURIComponent(pathname)}`} variant="accent" fullWidth>
        Đăng nhập để kết nối
      </LinkButton>
    )
  } else if (isAuthor || isMember) {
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
    // UC2 (C-05): doanh nghiệp mời chủ sản phẩm vào một bài toán của mình; mời được nhiều bài toán khác nhau
    action = existing ? (
      // U-85: đã tạo kết nối với sản phẩm (đang chờ / đang triển khai) thì nút "Tạo kết nối sản phẩm" (cam) thay bằng
      // "Xem tiến trình kết nối" (xanh), mở thẳng popup kết nối (đang triển khai: tab Tiến trình). Vẫn mời được sản phẩm vào bài toán
      // khác (C-05) qua liên kết nhỏ bên dưới.
      <div className="flex flex-col gap-2">
        <p className="text-center text-caption text-text-2">
          {existing.status === 'in_progress'
            ? 'Kết nối với sản phẩm này đang triển khai.'
            : 'Đã gửi kết nối tới sản phẩm này, đang chờ phản hồi.'}
        </p>
        <LinkButton href={`/connections?open=${existing.id}`} variant="primary" fullWidth>
          Xem tiến trình kết nối
        </LinkButton>
        {product.status === 'approved' && (
          <button
            type="button"
            onClick={() => setConnectOpen(true)}
            className="text-center text-caption font-semibold text-brand hover:underline"
          >
            Mời vào bài toán khác
          </button>
        )}
      </div>
    ) : product.status === 'approved' ? (
      <Button variant="accent" fullWidth onClick={() => setConnectOpen(true)}>
        Tạo kết nối sản phẩm
      </Button>
    ) : (
      // U-38: bên của một kết nối cũ xem được bài đã ẩn / chưa duyệt nhưng không gửi kết nối mới được
      <Button fullWidth disabled>
        Sản phẩm chưa công khai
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
      <PostStatusBanner
        status={product.status}
        review={product.review}
        owner={isAuthor || isMember || can(session?.role, 'reviewPosts')}
      />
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
              { label: 'Thời gian', value: product.timeline || '-' },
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
      {session && can(session.role, 'connectToProduct') && (
        <ConnectProductModal
          open={connectOpen}
          onClose={() => setConnectOpen(false)}
          product={product}
          session={session}
        />
      )}
    </PageContainer>
  )
}
