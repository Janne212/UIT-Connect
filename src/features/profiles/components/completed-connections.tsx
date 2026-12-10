'use client'

import { listCompletedConnections } from '@/api/connections'
import { getGroupSync } from '@/api/groups'
import { getCompanySync } from '@/api/users'
import { useApi } from '@/hooks/use-api'
import { formatDate } from '@/lib/format'
import PostRowList from './post-row-list'

/**
 * U-52: danh sách "Kết nối đã hoàn thành" ở hồ sơ sinh viên (tab) và hồ sơ nhóm: bài toán / sản phẩm, doanh nghiệp,
 * ngày hoàn thành, kết quả và số sao doanh nghiệp đánh giá. Bấm "Xem chi tiết" mở bài toán (hoặc sản phẩm) của kết nối.
 */
export default function CompletedConnections({
  studentId,
  groupId,
  query = '',
}: {
  studentId?: string
  groupId?: string
  query?: string
}) {
  const list = useApi(() => listCompletedConnections({ studentId, groupId }), [studentId, groupId])
  return (
    <PostRowList
      query={query}
      itemLabel="kết nối"
      emptyTitle="Chưa có kết nối hoàn thành"
      emptyDescription={
        groupId ? 'Nhóm chưa hoàn thành kết nối nào với doanh nghiệp.' : 'Sinh viên chưa hoàn thành kết nối nào với doanh nghiệp.'
      }
      loading={list.loading && !list.data}
      error={list.data ? null : list.error}
      onRetry={list.reload}
      items={(list.data ?? []).map((c) => {
        const company = getCompanySync(c.companyId)?.name ?? 'Doanh nghiệp'
        const group = c.student.groupId ? getGroupSync(c.student.groupId) : null
        const result = c.completion?.result?.trim()
        return {
          id: c.id,
          title: c.title,
          summary: `${company} · Hoàn thành ${formatDate(c.updatedAt)}${result ? ` · ${result}` : ''}`,
          tags: [
            ...(c.completion?.rating ? [`${c.completion.rating}/5 sao`] : []),
            // hồ sơ sinh viên: kết nối qua nhóm thì ghi tên nhóm
            ...(groupId ? [] : [group ? group.name : 'Cá nhân']),
          ],
          href: c.problemId ? `/problems/${c.problemId}` : `/products/${c.productId}`,
        }
      })}
    />
  )
}
