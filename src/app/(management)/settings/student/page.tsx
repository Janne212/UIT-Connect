import type { Metadata } from 'next'
import StudentSettingsForm from '@/features/profiles/components/student-settings-form'

export const metadata: Metadata = { title: 'Chỉnh sửa hồ sơ' }

export default function StudentSettingsPage() {
  return <StudentSettingsForm />
}
