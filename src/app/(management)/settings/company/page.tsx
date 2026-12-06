import type { Metadata } from 'next'
import CompanySettingsForm from '@/features/profiles/components/company-settings-form'

export const metadata: Metadata = { title: 'Chỉnh sửa hồ sơ' }

export default function CompanySettingsPage() {
  return <CompanySettingsForm />
}
