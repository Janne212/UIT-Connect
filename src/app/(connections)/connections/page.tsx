import type { Metadata } from 'next'
import { Suspense } from 'react'
import ConnectionsView from '@/features/connections/components/connections-view'

export const metadata: Metadata = { title: 'Tiến trình kết nối' }

export default function ConnectionsPage() {
  return (
    <Suspense>
      <ConnectionsView />
    </Suspense>
  )
}
