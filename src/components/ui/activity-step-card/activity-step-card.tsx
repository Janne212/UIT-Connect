import Icon, { type IconName } from '../icon/icon'

export interface ActivityStepCardProps {
  step: number
  title: string
  description: string
  icon: IconName
}

/** Một bước trong khối "Cách hoạt động" ở trang chủ */
export default function ActivityStepCard({ step, title, description, icon }: ActivityStepCardProps) {
  return (
    <article className="card-hover flex h-full min-w-0 flex-col rounded-card border border-line bg-white p-5 shadow-card">
      <div className="flex items-center gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-softer text-body font-semibold text-brand">
          {step}
        </span>
        <h3 className="text-subtitle">{title}</h3>
      </div>
      <div className="mt-4 flex h-20 items-center justify-center rounded-control bg-brand-softer text-brand">
        <Icon name={icon} size={30} strokeWidth={1.6} />
      </div>
      <p className="mt-4 text-body text-text-3">{description}</p>
    </article>
  )
}
