'use client'

import { useState } from 'react'
import PageContainer from '@/components/shared/page-container/page-container'
import LinkButton from '@/components/ui/button/link-button'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LoadError from '@/components/ui/empty-state/load-error'
import ProfileHero from '@/components/ui/pagehero/profile'
import ProfileSidebarCard, { SidebarRepresentative } from '@/components/ui/card/profile-sidebar'
import { contactHref } from '@/components/ui/card/profile-contact'
import { getCompany } from '@/api/users'
import { listProblemsByCompany } from '@/api/problems'
import { useApi } from '@/hooks/use-api'
import { useSession } from '@/hooks/use-session'
import ProfileSkeleton from './profile-skeleton'
import PostRowList from './post-row-list'
import ProfileTabs from './profile-tabs'
import { LabeledTags, Paragraphs, ProfileSection, TimelineRow } from './profile-section'

/** Hồ sơ doanh nghiệp (Figma: 10. Hồ sơ doanh nghiệp - tab Giới thiệu / Bài toán / empty) */
export default function CompanyProfileView({
  id,
  initialTab,
}: {
  id: string
  initialTab: 'intro' | 'problems'
}) {
  const { session } = useSession()
  const [tab, setTab] = useState(initialTab)
  const [query, setQuery] = useState('')
  const { data: company, loading, error, reload } = useApi(() => getCompany(id), [id])
  const isOwner = session?.role === 'company' && session.userId === id
  const problems = useApi(() => listProblemsByCompany(id, !isOwner), [id, isOwner])

  // U-39: khung chờ đúng bố cục trang hồ sơ
  if (loading && company === undefined) return <ProfileSkeleton kind="company" />
  // D-02: đọc lỗi (mất mạng, server lỗi) thì báo lỗi + Thử lại, không báo "Không tìm thấy"
  if (error && company === undefined) {
    return (
      <PageContainer>
        <LoadError onRetry={reload} retrying={loading} />
      </PageContainer>
    )
  }
  if (!company) {
    return (
      <PageContainer>
        <EmptyState
          variant="card"
          title="Không tìm thấy doanh nghiệp"
          description="Hồ sơ không tồn tại hoặc đã bị xóa."
        />
      </PageContainer>
    )
  }

  const rep = company.representative
  return (
    // U-35: tải xong thì nội dung hiện dần (trước: khung chờ đổi sang nội dung cái rụp)
    <PageContainer className="flex animate-fade-in flex-col gap-6">
      <ProfileHero
        name={company.name}
        subtitle={company.tagline}
        initials={company.shortName}
        avatarSrc={company.logoUrl}
        avatarTone="accent"
        contacts={[
          { icon: 'mail', label: company.email, href: contactHref('mail', company.email) },
          { icon: 'phone', label: company.phone, href: contactHref('phone', company.phone) },
          { icon: 'globe', label: company.website, href: contactHref('globe', company.website) },
        ]}
        actions={
          isOwner && (
            <>
              <LinkButton href="/forms/problem" variant="accent" size="sm">
                Thêm bài toán mới
              </LinkButton>
              <LinkButton href="/settings/company" variant="outline" size="sm">
                Chỉnh sửa hồ sơ
              </LinkButton>
            </>
          )
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <ProfileSidebarCard title="Đại diện kết nối">
          <SidebarRepresentative
            name={rep.name}
            contacts={[
              { icon: 'mail', label: rep.email, href: contactHref('mail', rep.email) },
              { icon: 'phone', label: rep.phone, href: contactHref('phone', rep.phone) },
              { icon: 'building', label: rep.website, href: contactHref('globe', rep.website) },
            ]}
          />
        </ProfileSidebarCard>
        <ProfileTabs
          tabs={[
            { key: 'intro', label: 'Giới thiệu' },
            { key: 'problems', label: 'Bài toán' },
          ]}
          activeKey={tab}
          onTabChange={(k) => {
            setTab(k as 'intro' | 'problems')
            setQuery('')
          }}
          search={query}
          onSearchChange={tab === 'problems' ? setQuery : undefined}
        >
          {tab === 'intro' ? (
            <>
              <ProfileSection title="Giới thiệu doanh nghiệp">
                <Paragraphs items={company.about} />
              </ProfileSection>
              {company.capabilities.length > 0 && (
                <ProfileSection title="Năng lực & Dịch vụ">
                  {company.capabilities.map((c) => (
                    <LabeledTags key={c.label} label={c.label} items={c.items} />
                  ))}
                </ProfileSection>
              )}
              {company.directions.length > 0 && (
                <ProfileSection title="Định hướng hợp tác">
                  {company.directions.map((d) => (
                    <TimelineRow key={d.label} label={d.label} title={d.title} description={d.description} />
                  ))}
                </ProfileSection>
              )}
            </>
          ) : (
            <PostRowList
              query={query}
              itemLabel="bài toán"
              emptyTitle="Chưa có bài toán nào"
              emptyDescription="Hiện tại chưa có bài toán nào."
              loading={problems.loading && !problems.data}
              error={problems.data ? null : problems.error}
              onRetry={problems.reload}
              items={(problems.data ?? []).map((p) => ({
                id: p.id,
                title: p.title,
                summary: p.summary,
                tags: p.tags,
                href: `/problems/${p.id}`,
              }))}
            />
          )}
        </ProfileTabs>
      </div>
    </PageContainer>
  )
}
