import type { Metadata } from 'next'
import { Suspense } from 'react'
import JoinGroupView from '@/features/groups/components/join-group-view'

export const metadata: Metadata = { title: 'Tham gia nhóm' }

/** T-08: mở đường dẫn mời /groups/join?code=… -> vào nhóm bằng mã tham gia */
export default function JoinGroupPage() {
  return (
    <Suspense>
      <JoinGroupView />
    </Suspense>
  )
}
