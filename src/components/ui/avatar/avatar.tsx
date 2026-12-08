import { defaultAvatar } from '@/lib/default-images'

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
export type AvatarShape = 'circle' | 'rounded'
export type AvatarTone = 'brand' | 'accent' | 'neutral' | 'success' | 'solid'

export interface AvatarProps {
  /** Tên đầy đủ - dùng để tự lấy chữ cái viết tắt (Nghiêm Thúy Hoài -> NH) */
  name?: string
  /** Chữ viết tắt tự chọn (ghi đè name), ví dụ "FPT" cho doanh nghiệp */
  initials?: string
  /** Ảnh đại diện; nếu có thì hiện ảnh thay cho chữ */
  src?: string
  alt?: string
  /** md = 36px (đúng Figma header) */
  size?: AvatarSize
  /** circle: người dùng | rounded: doanh nghiệp / nhóm */
  shape?: AvatarShape
  /** brand: xanh nhạt | accent: cam nhạt (doanh nghiệp) | neutral: xám */
  tone?: AvatarTone
  /**
   * U-14: khi không có ảnh. image: ảnh mặc định tự vẽ (chọn màu theo tên) | initials: chữ viết tắt.
   * Mặc định: hình tròn (người dùng) hiện ảnh, hình vuông bo góc (doanh nghiệp / nhóm, có tên viết tắt) hiện chữ.
   */
  fallback?: 'image' | 'initials'
  className?: string
}

/** Lấy chữ viết tắt: 1 từ -> 2 ký tự đầu; nhiều từ -> chữ đầu của từ đầu + từ cuối */
export function getInitials(name = ''): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  if (words.length === 1) return Array.from(words[0]).slice(0, 2).join('').toUpperCase()
  const first = Array.from(words[0])[0]
  const last = Array.from(words[words.length - 1])[0]
  return (first + last).toUpperCase()
}

const sizes: Record<AvatarSize, string> = {
  xs: 'size-6 text-[10px]',
  sm: 'size-7 text-micro',
  md: 'size-9 text-small',
  lg: 'size-12 text-subtitle',
  xl: 'size-16 text-heading',
  '2xl': 'size-20 text-heading sm:size-[104px] sm:text-[24px]',
}

const tones: Record<AvatarTone, string> = {
  brand: 'bg-brand-soft text-brand',
  accent: 'bg-accent-soft text-accent-text',
  neutral: 'bg-surface text-text-3',
  success: 'bg-success-soft text-success',
  solid: 'bg-brand text-on-brand',
}

export default function Avatar({
  name,
  initials,
  src,
  alt,
  size = 'md',
  shape = 'circle',
  tone = 'brand',
  fallback,
  className = '',
}: AvatarProps) {
  const text = initials ?? getInitials(name)
  const image = src || ((fallback ?? (shape === 'circle' ? 'image' : 'initials')) === 'image'
    ? defaultAvatar(name || text)
    : undefined)
  return (
    <span
      className={[
        'inline-flex shrink-0 items-center justify-center overflow-hidden font-bold',
        shape === 'circle' ? 'rounded-full' : 'rounded-control',
        sizes[size],
        tones[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      role={image ? undefined : 'img'}
      aria-label={image ? undefined : (alt ?? name)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image ? <img src={image} alt={alt ?? name ?? ''} className="size-full object-cover" /> : text}
    </span>
  )
}
