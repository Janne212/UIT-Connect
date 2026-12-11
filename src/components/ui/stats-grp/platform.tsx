import Icon, { type IconName } from '../icon/icon'
import Skeleton, { SkeletonRegion, SkeletonText } from '../skeleton/skeleton'

export interface PlatformStat {
  value: number | string
  label: string
}

/**
 * U-41: đường kẻ giữa các ô. Điện thoại (2 cột): kẻ dọc giữa hai cột, kẻ ngang giữa hai hàng; từ sm (4 cột): kẻ dọc
 * giữa các cột.
 */
const CELL = [
  'pb-5 sm:pb-0',
  'border-l border-line pb-5 sm:pb-0',
  'border-t border-line pt-5 sm:border-t-0 sm:border-l sm:pt-0',
  'border-t border-l border-line pt-5 sm:border-t-0 sm:pt-0',
]

const GRID = 'grid grid-cols-2 sm:grid-cols-4'

const format = (v: number | string) => (typeof v === 'number' ? v.toLocaleString('vi-VN') : v)

/**
 * U-41: số thật có thể tới hàng chục nghìn (chế độ Supabase): con số dài thì thu nhỏ cả 4 ô cùng một cỡ để không tràn
 * qua đường kẻ (ô hẹp nhất khoảng 115 px ở màn hình 1366 px); giữ chiều cao dòng 54 px để các ô không đổi chiều cao.
 */
function valueSize(items: PlatformStat[]) {
  const longest = Math.max(0, ...items.map((s) => format(s.value).length))
  if (longest <= 5) return 'text-hero'
  if (longest === 6) return 'text-[34px] leading-[54px]'
  if (longest === 7) return 'text-[28px] leading-[54px]'
  return 'text-[24px] leading-[54px]'
}

/**
 * Số liệu nền tảng trên trang chủ (bài toán đang mở, sản phẩm đã duyệt...).
 * U-41: các ô rộng bằng nhau, nội dung căn giữa, ngăn bằng đường kẻ mảnh; chữ số cùng độ rộng (tabular-nums) và nhãn
 * chia đều hai dòng (text-balance: nhãn ngắn, căn giữa), nên các cột nhìn đều nhau dù con số dài ngắn khác nhau.
 * `loading`: khung chờ cùng hình dạng.
 */
export default function PlatformStats({
  items,
  loading = false,
  className = '',
}: {
  items: PlatformStat[]
  loading?: boolean
  className?: string
}) {
  if (loading) {
    return (
      <SkeletonRegion className={`${GRID} ${className}`}>
        {CELL.map((cell, i) => (
          <div key={i} className={`flex flex-col items-center px-3 ${cell}`}>
            <span className="flex h-[54px] items-center">
              <Skeleton className="h-10 w-16" />
            </span>
            <SkeletonText
              lines={2}
              size="caption"
              widths={['w-24', 'w-16']}
              className="mt-1 [&>span]:justify-center"
            />
          </div>
        ))}
      </SkeletonRegion>
    )
  }
  const size = valueSize(items)
  return (
    <dl className={`${GRID} ${className}`}>
      {/* U-25: rê chuột qua một ô thì con số sáng lên. U-32: không có nền, chỉ phát sáng + đổ bóng và nhích lên nhẹ */}
      {items.map((s, i) => (
        <div key={s.label} className={`group flex flex-col items-center px-3 text-center ${CELL[i % 4]}`}>
          {/* nhãn là dt (trình đọc màn hình đọc nhãn trước số), hiện dưới con số nhờ order-last */}
          <dt className="order-last mt-1 min-h-8 max-w-[150px] text-caption text-balance text-text-2 transition-colors group-hover:text-text-strong">
            {s.label}
          </dt>
          <dd
            className={`font-heading ${size} font-medium tracking-tight text-brand tabular-nums transition-[text-shadow,translate] duration-200 group-hover:-translate-y-0.5 group-hover:[text-shadow:0_0_18px_rgb(59_130_246/0.55),0_6px_14px_rgb(29_78_216/0.28)] motion-reduce:group-hover:translate-y-0 dark:group-hover:[text-shadow:0_0_20px_rgb(107_147_255/0.8),0_6px_16px_rgb(0_0_0/0.55)]`}
          >
            {format(s.value)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export interface PlatformPromise {
  icon: IconName
  title: string
  description: string
}

/**
 * U-41: cam kết của nền tảng, thay cho 4 con số khi còn ít dữ liệu (con số nhỏ làm trang trông vắng). Cùng kiểu ô với
 * PlatformStats: điện thoại xếp dọc (biểu tượng bên trái), từ sm 3 cột căn giữa ngăn bằng đường kẻ.
 */
export function PlatformPromises({
  items,
  className = '',
}: {
  items: PlatformPromise[]
  className?: string
}) {
  return (
    <ul className={`grid gap-4 sm:grid-cols-3 sm:gap-0 ${className}`}>
      {items.map((p, i) => (
        <li
          key={p.title}
          className={`group flex items-start gap-3 sm:flex-col sm:items-center sm:px-3 sm:text-center ${
            i ? 'sm:border-l sm:border-line' : ''
          }`}
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-softer text-brand transition-[background-color,color,translate] duration-200 group-hover:-translate-y-0.5 group-hover:bg-brand group-hover:text-on-brand motion-reduce:group-hover:translate-y-0">
            <Icon name={p.icon} size={20} />
          </span>
          <span className="min-w-0">
            <span className="block text-body font-semibold text-ink sm:mt-2.5">{p.title}</span>
            <span className="mt-0.5 block text-caption text-text-2 sm:text-balance">{p.description}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
