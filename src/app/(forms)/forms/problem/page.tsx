import type { Metadata } from 'next'
import { Suspense } from 'react'
import ProblemForm from '@/features/management/components/problem-form'

export const metadata: Metadata = { title: 'Đăng bài toán' }

/** /forms/problem (thêm mới) hoặc /forms/problem?edit=<id> (chỉnh sửa) */
export default function ProblemFormPage() {
  return (
    <Suspense>
      <ProblemForm />
    </Suspense>
  )
}
