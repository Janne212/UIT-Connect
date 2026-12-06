export interface ConnectionInfoRow {
  label: string
  value: string
}

/**
 * Khung thông tin xanh ngọc trong popup kết nối
 * (Figma: "BÀI TOÁN / DOANH NGHIỆP / NHÓM THỰC HIỆN" ở popup Hủy, Hoàn thành, Từ chối).
 */
export default function ConnectionInfoCard({
  rows,
  className = '',
}: {
  rows: ConnectionInfoRow[]
  className?: string
}) {
  return (
    <dl
      className={`grid grid-cols-[130px_minmax(0,1fr)] gap-x-4 gap-y-2.5 rounded-control bg-info-soft px-5 py-4 ${className}`}
    >
      {rows.map((r) => (
        <div key={r.label} className="contents">
          <dt className="text-caption font-semibold tracking-wide text-text-3 uppercase">{r.label}</dt>
          <dd className="text-body text-text">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}
