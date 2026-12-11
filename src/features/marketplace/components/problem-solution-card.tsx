'use client'

import Link from 'next/link'
import Avatar from '@/components/ui/avatar/avatar'
import StatusBadge from '@/components/ui/badge/status-badge'
import Icon from '@/components/ui/icon/icon'
import { getGroupSync } from '@/api/groups'
import { getStudentSync } from '@/api/users'
import { formatDate } from '@/lib/format'
import type { Connection } from '@/types'
import AttachmentList from './attachment-list'

/**
 * U-55: khối "Kết quả giải quyết" ở trang bài toán đã giải quyết: nhóm / sinh viên thực hiện, mô tả ngắn kết quả (như
 * Abstract) và sản phẩm hoàn thiện (nếu doanh nghiệp gửi kèm thì tải về được). Không có dữ liệu kết nối (chế độ
 * Supabase, người xem không phải một bên) thì chỉ báo bài đã được giải quyết.
 */
export default function ProblemSolutionCard({
  solution,
  signedIn,
}: {
  solution: Connection | undefined
  signedIn: boolean
}) {
  const group = solution?.student.groupId ? getGroupSync(solution.student.groupId) : undefined
  const student = solution?.student.studentId ? getStudentSync(solution.student.studentId) : undefined
  const done = solution?.completion

  return (
    <section
      aria-labelledby="problem-solution"
      className="rounded-card border border-success/30 bg-white px-5 py-5 shadow-card sm:px-6"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <StatusBadge tone="success">
          <Icon name="check-circle" size={14} /> Đã giải quyết
        </StatusBadge>
        <h2 id="problem-solution" className="text-subtitle font-semibold text-text">
          Kết quả giải quyết
        </h2>
        {solution && (
          <span className="text-small text-text-3">Hoàn thành {formatDate(solution.updatedAt)}</span>
        )}
      </div>

      {!solution ? (
        <p className="mt-3 text-body text-text-2">
          Doanh nghiệp đã xác nhận bài toán này được giải quyết. Bài không còn nhận kết nối mới.
        </p>
      ) : (
        <div className="mt-4 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div>
            <h3 className="text-caption font-semibold tracking-[0.1px] text-text-3 uppercase">
              {group ? 'Nhóm thực hiện' : 'Sinh viên thực hiện'}
            </h3>
            {group ? (
              <>
                <Link href={`/groups/${group.id}`} className="mt-2 flex items-center gap-3 hover:text-brand">
                  <Avatar name={group.name} size="md" tone="brand" shape="rounded" />
                  <span className="min-w-0">
                    <span className="block truncate text-body font-semibold text-text">{group.name}</span>
                    <span className="text-caption text-text-3">{group.members.length} thành viên</span>
                  </span>
                </Link>
                <ul className="mt-3 flex flex-col gap-2">
                  {group.members.map((m) => {
                    const s = getStudentSync(m.studentId)
                    return (
                      <li key={m.studentId}>
                        <Link
                          href={`/profiles/student/${m.studentId}`}
                          className="flex items-center gap-2 text-small text-text-2 hover:text-brand"
                        >
                          <Avatar name={s?.name ?? 'Thành viên'} src={s?.avatarUrl} size="xs" />
                          <span className="truncate">
                            {s?.name ?? 'Thành viên'}
                            {m.role === 'leader' && <span className="text-text-3"> · Trưởng nhóm</span>}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : student ? (
              <Link
                href={`/profiles/student/${student.id}`}
                className="mt-2 flex items-center gap-3 hover:text-brand"
              >
                <Avatar name={student.name} src={student.avatarUrl} size="md" />
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-text">{student.name}</span>
                  {student.faculty && <span className="text-caption text-text-3">{student.faculty}</span>}
                </span>
              </Link>
            ) : (
              <p className="mt-2 text-small text-text-3">Đang tải thông tin…</p>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <div>
              <h3 className="text-caption font-semibold tracking-[0.1px] text-text-3 uppercase">
                Mô tả kết quả
              </h3>
              <p className="mt-1.5 text-body whitespace-pre-line text-text">
                {done?.result?.trim() || 'Doanh nghiệp chưa ghi mô tả kết quả.'}
              </p>
            </div>
            {(done?.deliverable || done?.deliverableFile) && (
              <div>
                <h3 className="text-caption font-semibold tracking-[0.1px] text-text-3 uppercase">
                  Sản phẩm hoàn thiện
                </h3>
                {done.deliverable && (
                  <p className="mt-1.5 text-body font-medium text-text">{done.deliverable}</p>
                )}
                {done.deliverableFile && (
                  <div className="mt-2">
                    <AttachmentList items={[done.deliverableFile]} signedIn={signedIn} />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
