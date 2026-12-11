import type { ReactNode } from 'react'
import Icon from '@/components/ui/icon/icon'
import type { Connection } from '@/types'
import { read } from '@/api/mock/db'
import { studentPartyName } from '@/api/connections'
import { formatDate } from '@/lib/format'

/** In đậm phần nằm giữa **...** (nội dung "Tài nguyên & Hỗ trợ") */
export function RichText({ text }: { text: string }): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((p, i) =>
    p.startsWith('**') ? (
      <strong key={i} className="font-semibold text-text">
        {p.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{p}</span>
    ),
  )
}

/** Dòng thông tin cho khung xanh ngọc trong các popup */
export function infoRows(c: Connection, variant: 'cancel' | 'reject' | 'complete') {
  const db = read()
  const company = db.companies.find((x) => x.id === c.companyId)?.name ?? ''
  const party = studentPartyName(c, db)
  const group = c.student.groupId ? db.groups.find((g) => g.id === c.student.groupId) : null
  const partyText = group
    ? `${group.name.replace(/^Nhóm\s+/i, '')} · ${group.members.length} thành viên`
    : party
  const label = c.target === 'problem' ? 'Bài toán' : 'Sản phẩm'
  if (variant === 'reject') {
    const proposer = c.initiator === 'company' ? company : party
    return [
      { label, value: c.title },
      { label: 'Người đề xuất', value: proposer },
      { label: 'Ngày gửi', value: formatDate(c.createdAt) },
    ]
  }
  return [
    { label, value: c.title },
    { label: 'Doanh nghiệp', value: company },
    { label: 'Nhóm thực hiện', value: partyText },
  ]
}

/** "A", "A và B", "A, B và C" */
export function joinNames(names: string[]) {
  return names.length < 2
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} và ${names[names.length - 1]}`
}

/**
 * U-91: khung báo thành viên đang tham gia kết nối khác (mỗi sinh viên chỉ tham gia 1 kết nối đang triển khai), hiện
 * ở popup tạo kết nối và ở chi tiết kết nối đang chờ bên nhận phản hồi.
 */
export function BusyNotice({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      role="status"
      className={`flex gap-2 rounded-control border border-danger/30 bg-danger-soft px-3 py-2.5 text-small text-danger ${className}`}
    >
      <Icon name="alert-circle" size={18} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}
