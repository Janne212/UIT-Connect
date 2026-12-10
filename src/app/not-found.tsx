import LinkButton from '@/components/ui/button/link-button'
import EmptyState from '@/components/ui/empty-state/empty-state'
import SiteShell from '@/components/shared/site-shell/site-shell'
import PageContainer from '@/components/shared/page-container/page-container'

export default function NotFound() {
  return (
    <SiteShell>
      <PageContainer>
        <EmptyState
          variant="card"
          headingAs="h1"
          icon="search"
          title="Không tìm thấy trang"
          description="Đường dẫn không tồn tại hoặc đã được thay đổi."
          action={<LinkButton href="/">Về trang chủ</LinkButton>}
        />
      </PageContainer>
    </SiteShell>
  )
}
