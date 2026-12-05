import type { ReactNode } from 'react'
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
