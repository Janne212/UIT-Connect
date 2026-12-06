import Avatar from '../avatar/avatar'

export interface TestimonialCardProps {
  quote: string
  name: string
  role: string
  initials: string
}

/** Thẻ "Doanh nghiệp nói gì về sinh viên UIT?" ở trang chủ */
export default function TestimonialCard({ quote, name, role, initials }: TestimonialCardProps) {
  return (
    <figure className="card-hover flex h-full flex-col rounded-card border border-line bg-white p-6 shadow-card">
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-lg bg-brand-softer font-heading text-subtitle text-brand"
      >
        “
      </span>
      <blockquote className="mt-4 flex-1 text-subtitle font-normal text-text-strong italic">
        {quote}
      </blockquote>
      <figcaption className="mt-6 flex items-center gap-3">
        <Avatar initials={initials} name={name} size="md" tone="neutral" />
        <span>
          <span className="block text-body font-semibold text-text">{name}</span>
          <span className="block text-caption text-text-3">{role}</span>
        </span>
      </figcaption>
    </figure>
  )
}
