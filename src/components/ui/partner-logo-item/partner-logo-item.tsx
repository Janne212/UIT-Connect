import Avatar from '../avatar/avatar'

export interface PartnerLogoItemProps {
  name: string
  since: string
  initials: string
  logoUrl?: string
}

/** Logo doanh nghiệp đối tác trên trang chủ */
export default function PartnerLogoItem({ name, since, initials, logoUrl }: PartnerLogoItemProps) {
  return (
    <figure className="flex w-[120px] shrink-0 flex-col items-center text-center">
      <span className="grid size-[88px] place-items-center rounded-full bg-white shadow-card transition-transform duration-200 hover:-translate-y-1">
        <Avatar initials={initials} name={name} src={logoUrl} size="xl" tone="accent" />
      </span>
      <figcaption className="mt-3">
        <span className="block text-body font-medium text-text">{name}</span>
        <span className="block text-caption text-text-3">Từ năm {since}</span>
      </figcaption>
    </figure>
  )
}
