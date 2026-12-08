import type { SelectOption } from '@/components/ui/input/select'
import type { ConnectionStatus, PostStatus, ProductKind } from '@/types'
import type { StatusTone } from '@/components/ui/badge/status-badge'
import { COLLABORATION_TYPE_LABEL } from '@/lib/constants'

/** Số mục mỗi trang của trang danh sách. U-16: 12 (lưới 3 cột = 4 hàng; Figma cũ: 6) */
export const PAGE_SIZE = 12

export const FIELDS = [
  'Trí tuệ nhân tạo',
  'Dữ liệu & Phân tích',
  'Web / Mobile',
  'An toàn thông tin',
  'Hệ nhúng & IoT',
  'Thị giác máy tính',
]

export const FIELD_OPTIONS: SelectOption[] = FIELDS.map((f) => ({ value: f, label: f }))

export const SKILLS = [
  'Machine Learning',
  'Python',
  'NLP',
  'Computer Vision',
  'Security',
  'Web',
  'Mobile',
  'IoT',
  'Data',
  'Cloud',
  'React',
  'PyTorch',
]

export const SKILL_OPTIONS: SelectOption[] = SKILLS.map((s) => ({ value: s, label: s }))

export const SORT_OPTIONS: SelectOption[] = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'views', label: 'Xem nhiều nhất' },
]

export const PROBLEM_STATE_OPTIONS: SelectOption[] = [
  { value: 'open', label: 'Đang mở' },
  { value: 'connected', label: 'Đã kết nối' },
  { value: 'expired', label: 'Đã hết hạn' },
]

/**
 * U-15: tên tiếng Việt của 3 loại nội dung (trước là Project / Product / Paper, người không quen tiếng Anh khó phân
 * biệt). Nhãn ngắn dùng trên thẻ, bảng; PRODUCT_KIND_INFO dùng ở form đăng và bộ lọc (kèm tên tiếng Anh + giải thích).
 * Nhãn của bảng Quản lý bài đăng ở chế độ BACKEND nằm ở src/lib/mappers/posts.ts: sửa ở đây thì sửa cả ở đó.
 */
export const PRODUCT_KIND_LABEL: Record<ProductKind, string> = {
  project: 'Dự án',
  product: 'Sản phẩm',
  paper: 'Bài báo',
}

export const PRODUCT_KIND_INFO: Record<ProductKind, { title: string; english: string; description: string }> = {
  project: {
    title: 'Dự án / Đồ án',
    english: 'Project',
    description: 'Đồ án môn học, khóa luận, dự án nghiên cứu hay thử nghiệm đang làm hoặc đã xong.',
  },
  product: {
    title: 'Sản phẩm hoàn thiện',
    english: 'Product',
    description: 'Ứng dụng, phần mềm, thiết bị đã chạy được, người khác dùng thử hoặc triển khai được.',
  },
  paper: {
    title: 'Bài báo khoa học',
    english: 'Paper',
    description: 'Công trình nghiên cứu đã đăng hoặc gửi đăng ở hội nghị, tạp chí khoa học.',
  },
}

export const PRODUCT_KIND_OPTIONS: SelectOption[] = (Object.keys(PRODUCT_KIND_INFO) as ProductKind[]).map(
  (k) => ({
    value: k,
    label: `${PRODUCT_KIND_INFO[k].title} (${PRODUCT_KIND_INFO[k].english})`,
  }),
)

// L-10: đúng 4 hình thức hợp tác của database (enum CollaborationType, nhãn ở src/lib/constants.ts)
export const COLLABORATION_OPTIONS: SelectOption[] = Object.values(COLLABORATION_TYPE_LABEL).map((label) => ({
  value: label,
  label,
}))

export const FACULTY_OPTIONS: SelectOption[] = [
  'Khoa học Máy tính',
  'Kỹ thuật Phần mềm',
  'Hệ thống Thông tin',
  'Mạng máy tính & Truyền thông',
  'Kỹ thuật Máy tính',
  'Công nghệ Thông tin',
  'Thiết kế Vi mạch',
].map((f) => ({ value: f, label: f }))

export const COHORT_OPTIONS: SelectOption[] = ['K2021', 'K2022', 'K2023', 'K2024', 'K2025'].map((k) => ({
  value: k,
  label: k,
}))

/* ---- Nhãn trạng thái ---- */

export const POST_STATUS: Record<PostStatus, { label: string; tone: StatusTone }> = {
  approved: { label: 'Đã duyệt', tone: 'success' },
  pending: { label: 'Chờ duyệt', tone: 'warning' },
  hidden: { label: 'Đã ẩn', tone: 'neutral' },
  rejected: { label: 'Từ chối', tone: 'danger' },
}

export const CONNECTION_STATUS: Record<ConnectionStatus, { label: string; tone: StatusTone }> = {
  pending: { label: 'Chờ phản hồi', tone: 'warning' },
  in_progress: { label: 'Đang triển khai', tone: 'success' },
  completed: { label: 'Đã hoàn thành', tone: 'neutral' },
  rejected: { label: 'Đã từ chối', tone: 'danger' },
  withdrawn: { label: 'Đã rút', tone: 'neutral' },
  cancelled: { label: 'Đã hủy', tone: 'danger' },
}

/* ---- Lý do (popup) ---- */

export const CONNECTION_REJECT_REASONS = [
  'Định hướng chưa bám sát với bài toán',
  'Nguồn lực / thời gian hiện tại chưa phù hợp',
  'Đã lựa chọn đối tác khác phù hợp hơn',
  'Lý do khác',
]

export const CONNECTION_CANCEL_REASONS = [
  'Nhóm không đáp ứng được yêu cầu kỹ thuật',
  'Tiến độ chậm so với cam kết',
  'Doanh nghiệp thay đổi ưu tiên nội bộ',
  'Hai bên không thống nhất được phạm vi công việc',
  'Lý do khác',
]

export const POST_REJECT_REASONS = [
  'Chưa đủ minh chứng thực nghiệm/thiếu số liệu',
  'Thiếu chữ ký/ý kiến xác nhận của GVHD',
  'Trùng lặp đề tài từng được nghiệm thu',
  'Định dạng hồ sơ chưa đúng quy chuẩn',
  'Lý do khác',
]
