import Avatar, { type AvatarTone } from '../avatar/avatar'

export interface FacultyCardProps {
  code: string
  name: string
  description: string
  productCount: number
  tone?: AvatarTone
  /** Màu chữ số lượng sản phẩm */
  countClass?: string
}

/** Thẻ "Năng lực theo từng khoa" ở trang chủ */
export default function FacultyCard({
  code,
  name,
  description,
  productCount,
  tone = 'brand',
  countClass = 'text-brand',
}: FacultyCardProps) {
  return (
    <article className="card-hover flex h-full flex-col rounded-card border border-line bg-white p-5 shadow-card">
      <Avatar initials={code} name={name} shape="rounded" size="md" tone={tone} />
      <h3 className="mt-4 text-subtitle">{name}</h3>
      <p className="mt-1 flex-1 text-body text-text-3">{description}</p>
      <p className={`mt-4 text-caption font-semibold uppercase ${countClass}`}>{productCount} sản phẩm</p>
    </article>
  )
}
