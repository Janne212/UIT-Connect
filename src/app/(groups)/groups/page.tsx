import type { Metadata } from 'next'
import { Suspense } from 'react'
import GroupsView from '@/features/groups/components/groups-view'

export const metadata: Metadata = { title: 'Nhóm' }

export default function GroupsPage() {
  return (
    <Suspense>
      <GroupsView />
    </Suspense>
  )
}
