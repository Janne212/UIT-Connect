'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import EmptyState from '@/components/ui/empty-state/empty-state'
import LinkButton from '@/components/ui/button/link-button'
import PageContainer from '@/components/shared/page-container/page-container'
import { joinGroupByCode } from '@/api/groups'
import { useRequiredSession } from '@/hooks/use-session'

/** T-08: vào nhóm bằng mã tham gia trong đường dẫn mời, xong chuyển tới hồ sơ nhóm */
export default function JoinGroupView() {
  const session = useRequiredSession()
  const router = useRouter()
  const code = useSearchParams().get('code')?.trim() ?? ''
  const [error, setError] = useState<string | null>(code ? null : 'Đường dẫn mời thiếu mã tham gia.')
  const started = useRef(false)

  useEffect(() => {
    if (!code || started.current) return
    started.current = true
    joinGroupByCode(code, session.userId)
      .then((groupId) => router.replace(`/groups/${groupId}`))
      .catch((e: Error) => setError(e.message || 'Không vào được nhóm.'))
  }, [code, session.userId, router])

  return (
    <PageContainer className="flex flex-col gap-6">
      {error ? (
        // trước không có nút nào, người dùng bị kẹt ở trang này
        <EmptyState
          variant="card"
          headingAs="h1"
          icon="search"
          title="Không tham gia được nhóm"
          description={error}
          action={<LinkButton href="/groups">Về trang Nhóm</LinkButton>}
        />
      ) : (
        <h1 className="text-body font-normal text-text-3">Đang vào nhóm…</h1>
      )}
    </PageContainer>
  )
}
