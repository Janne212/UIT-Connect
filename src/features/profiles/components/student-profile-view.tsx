'use client'

import { useState } from 'react'
import PageContainer from '@/components/shared/page-container/page-container'
import LinkButton from '@/components/ui/button/link-button'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LoadError from '@/components/ui/empty-state/load-error'
import ProfileHero from '@/components/ui/pagehero/profile'
import ProfileSidebarCard, {
  SidebarAchievement,
  SidebarGroupItem,
} from '@/components/ui/card/profile-sidebar'
import { contactHref } from '@/components/ui/card/profile-contact'
import { getInitials } from '@/components/ui/avatar/avatar'
import Skeleton, { SkeletonRegion, SkeletonText } from '@/components/ui/skeleton/skeleton'
import { getStudent } from '@/api/users'
import { listMyGroups } from '@/api/groups'
import { listProductsByStudent } from '@/api/products'
import { useApi } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import CompletedConnections from './completed-connections'
import ProfileSkeleton from './profile-skeleton'
import PostRowList from './post-row-list'
import ProfileTabs from './profile-tabs'
import { LabeledTags, Paragraphs, ProfileSection, TimelineRow } from './profile-section'

/** Hồ sơ sinh viên (Figma: 12. Hồ sơ sinh viên - tab Giới thiệu / Sản phẩm / empty) */
export default function StudentProfileView({
  id,
  initialTab,
}: {
  id: string
  initialTab: 'intro' | 'products'
}) {
  const { session } = useSession()
  // U-52: thêm tab "Kết nối đã hoàn thành" (chỉ đổi trong trang, không có đường dẫn riêng)
  const [tab, setTab] = useState<'intro' | 'products' | 'connections'>(initialTab)
  const [query, setQuery] = useState('')
  const { data: student, loading, error, reload } = useApi(() => getStudent(id), [id])
  const groups = useApi(() => listMyGroups(id), [id])
  const isOwner = session?.role === 'student' && session.userId === id
  const products = useApi(() => listProductsByStudent(id, !isOwner), [id, isOwner])

  // U-39: khung chờ đúng bố cục trang hồ sơ
  if (loading && student === undefined) return <ProfileSkeleton kind="student" />
  // D-02: đọc lỗi (mất mạng, server lỗi) thì báo lỗi + Thử lại, không báo "Không tìm thấy"
  if (error && student === undefined) {
    return (
      <PageContainer>
        <LoadError onRetry={reload} retrying={loading} />
      </PageContainer>
    )
  }
  if (!student) {
    return (
      <PageContainer>
        <EmptyState
          variant="card"
          title="Không tìm thấy sinh viên"
          description="Hồ sơ không tồn tại hoặc đã bị xóa."
        />
      </PageContainer>
    )
  }

  return (
    // U-35: tải xong thì nội dung hiện dần (trước: khung chờ đổi sang nội dung cái rụp)
    <PageContainer className="flex animate-fade-in flex-col gap-6">
      <ProfileHero
        name={student.name}
        // L-09: hồ sơ hiện ngành; thẻ sản phẩm và bộ lọc vẫn theo khoa
        subtitle={`${student.major || student.faculty} · Khóa ${student.cohort}`}
        avatarSrc={student.avatarUrl}
        contacts={[
          { icon: 'mail', label: student.email, href: contactHref('mail', student.email) },
          { icon: 'phone', label: student.phone, href: contactHref('phone', student.phone) },
          {
            icon: 'globe',
            label: student.portfolio ? `${student.portfolio} (Portfolio)` : '',
            href: contactHref('globe', student.portfolio),
          },
          { icon: 'code', label: student.github, href: contactHref('code', student.github) },
        ]}
        actions={
          isOwner && (
            <>
              <LinkButton href="/forms/product" variant="accent" size="sm">
                Thêm sản phẩm mới
              </LinkButton>
              <LinkButton href="/settings/student" variant="outline" size="sm">
                Chỉnh sửa hồ sơ
              </LinkButton>
            </>
          )
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <ProfileSidebarCard title="Nhóm đang tham gia">
            {groups.data && groups.data.length > 0 ? (
              <div className="flex flex-col gap-1">
                {groups.data.map((g) => {
                  const me = g.members.find((m) => m.studentId === id)
                  return (
                    <SidebarGroupItem
                      key={g.id}
                      href={`/groups/${g.id}`}
                      name={g.name}
                      initials={getInitials(g.name.replace(/^Nhóm\s+/i, ''))}
                      meta={`${me?.role === 'leader' ? 'Trưởng nhóm' : 'Thành viên'} · ${g.members.length} thành viên`}
                    />
                  )
                })}
              </div>
            ) : groups.loading && !groups.data ? (
              // U-39: đang tải thì hiện khung chờ, không báo "Chưa tham gia nhóm nào"
              <SkeletonRegion className="flex flex-col gap-3">
                {[0, 1].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="size-9 rounded-control" />
                    <div className="min-w-0 flex-1">
                      <SkeletonText widths={['w-2/3']} />
                      <SkeletonText size="caption" widths={['w-1/2']} />
                    </div>
                  </div>
                ))}
              </SkeletonRegion>
            ) : (
              <p className="text-body text-muted">Chưa tham gia nhóm nào.</p>
            )}
          </ProfileSidebarCard>
          {student.achievements.length > 0 && (
            <ProfileSidebarCard title="Thành tích & Giải thưởng">
              <ul className="flex flex-col gap-4">
                {student.achievements.map((a) => (
                  <li key={a.title}>
                    <SidebarAchievement {...a} />
                  </li>
                ))}
              </ul>
            </ProfileSidebarCard>
          )}
        </div>
        <ProfileTabs
          tabs={[
            { key: 'intro', label: 'Giới thiệu' },
            { key: 'products', label: 'Sản phẩm' },
            { key: 'connections', label: 'Kết nối đã hoàn thành' },
          ]}
          activeKey={tab}
          onTabChange={(k) => {
            setTab(k as 'intro' | 'products' | 'connections')
            setQuery('')
          }}
          search={query}
          onSearchChange={tab !== 'intro' ? setQuery : undefined}
        >
          {tab === 'intro' ? (
            <>
              <ProfileSection title="Giới thiệu">
                <Paragraphs items={student.bio} />
              </ProfileSection>
              <ProfileSection title="Kỹ năng">
                <LabeledTags label="Ngôn ngữ lập trình" items={student.skills.languages} />
                <LabeledTags label="Công nghệ & Công cụ" items={student.skills.tools} />
                <LabeledTags label="Ngoại ngữ" items={student.skills.foreign} />
                {/* U-45: tính cả ngoại ngữ (trước SV chỉ khai ngoại ngữ thì vừa hiện thẻ vừa hiện "Chưa cập nhật") */}
                {!student.skills.languages.length && !student.skills.tools.length && !student.skills.foreign.length && (
                  <p className="text-body text-muted">Chưa cập nhật.</p>
                )}
              </ProfileSection>
              <ProfileSection title="Kinh nghiệm & Hoạt động">
                {student.experiences.length === 0 ? (
                  <p className="text-body text-muted">Chưa cập nhật.</p>
                ) : (
                  student.experiences.map((e) => (
                    <TimelineRow
                      key={e.title + e.period}
                      label={e.period}
                      title={e.title}
                      subtitle={e.organization}
                      description={e.description}
                    />
                  ))
                )}
              </ProfileSection>
            </>
          ) : tab === 'connections' ? (
            <CompletedConnections studentId={id} query={query} />
          ) : (
            <PostRowList
              query={query}
              itemLabel="sản phẩm"
              emptyTitle="Chưa có sản phẩm nào"
              emptyDescription="Hiện tại chưa có sản phẩm nào."
              loading={products.loading && !products.data}
              error={products.data ? null : products.error}
              onRetry={products.reload}
              items={(products.data ?? []).map((p) => ({
                id: p.id,
                title: p.title,
                summary: p.summary,
                tags: p.tech,
                href: `/products/${p.id}`,
              }))}
            />
          )}
        </ProfileTabs>
      </div>
    </PageContainer>
  )
}
