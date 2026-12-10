import type { Metadata } from 'next'
import AdminAccountsView from '@/features/management/components/admin-accounts-view'

export const metadata: Metadata = { title: 'Quản trị tài khoản' }

/** L-13: trang Quản trị của admin (chặn route ở src/constants/roles.ts) */
export default function AdminPage() {
  return <AdminAccountsView />
}
