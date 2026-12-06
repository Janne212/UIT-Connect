import Avatar, { type AvatarShape, type AvatarTone } from '../avatar/avatar'
import Icon from '../icon/icon'

export interface ProfileMediaProps {
  name: string
  initials?: string
  src?: string
  tone?: AvatarTone
  shape?: AvatarShape
  /** Hiện nút bút chì để đổi ảnh (trang Chỉnh sửa hồ sơ) */
  onEdit?: () => void
  /** Viền xanh quanh ảnh (trang Chỉnh sửa hồ sơ) */
  outlined?: boolean
  className?: string
}

/** Ảnh đại diện lớn 120px trên đầu trang hồ sơ / hồ sơ nhóm / chỉnh sửa hồ sơ */
export default function ProfileMedia({
  name,
  initials,
  src,
  tone = 'brand',
  shape = 'circle',
  onEdit,
  outlined = false,
  className = '',
}: ProfileMediaProps) {
  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <Avatar
        name={name}
        initials={initials}
        src={src}
        tone={tone}
        shape={shape}
        size="2xl"
        className={outlined ? 'ring-1 ring-brand ring-offset-0' : ''}
      />
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label="Đổi ảnh đại diện"
          className="absolute right-1 bottom-1 inline-flex size-8 items-center justify-center rounded-full border border-brand bg-white text-ink shadow-card transition-colors hover:bg-brand-softer"
        >
          <Icon name="pencil" size={14} />
        </button>
      )}
    </div>
  )
}
