// U-14: ảnh mặc định khi bài đăng / người dùng chưa có ảnh (file SVG trong public/images/defaults, tự vẽ).
// Ảnh bìa chọn theo lĩnh vực của bài; lĩnh vực lạ thì chọn cố định theo id bài (cùng một bài luôn cùng một ảnh).
// Ảnh đại diện người chọn 1 trong 6 màu theo tên, để danh sách thành viên vẫn phân biệt được từng người.

const BANNERS = ['ai', 'data', 'web', 'security', 'iot', 'vision'] as const

// U-86: tên lĩnh vực theo danh mục mới (FIELDS); giữ tên cũ "Trí tuệ nhân tạo" cho dữ liệu mẫu đã lưu trong trình duyệt
const FIELD_BANNER: Record<string, (typeof BANNERS)[number]> = {
  'Trí tuệ nhân tạo (AI)': 'ai',
  'Trí tuệ nhân tạo': 'ai',
  'Xử lý ngôn ngữ tự nhiên': 'ai',
  'Robotics & Tự động hóa': 'iot',
  'Dữ liệu & Phân tích': 'data',
  'Web / Mobile': 'web',
  'An toàn thông tin': 'security',
  'Hệ nhúng & IoT': 'iot',
  'Thị giác máy tính': 'vision',
}

function hash(text: string) {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0
  return h
}

/** Ảnh bìa mặc định của bài toán / sản phẩm */
export function defaultBanner(field?: string, seed = ''): string {
  const name = (field && FIELD_BANNER[field]) || BANNERS[hash(seed || field || '') % BANNERS.length]
  return `/images/defaults/banner-${name}.svg`
}

export type AvatarKind = 'person' | 'company' | 'group'

/** Ảnh đại diện mặc định: người (6 màu theo tên), doanh nghiệp (tòa nhà), nhóm (ba người) */
export function defaultAvatar(name = '', kind: AvatarKind = 'person'): string {
  if (kind === 'company') return '/images/defaults/avatar-company.svg'
  if (kind === 'group') return '/images/defaults/avatar-group.svg'
  return `/images/defaults/avatar-${(hash(name.trim().toLowerCase()) % 6) + 1}.svg`
}
