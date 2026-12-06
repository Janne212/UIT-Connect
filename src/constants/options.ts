import type { SelectOption } from '@/components/ui/input/select'
import type { ConnectionStatus, PostStatus, ProductKind } from '@/types'
import type { StatusTone } from '@/components/ui/badge/status-badge'

/** Số mục mỗi trang (danh sách dạng thẻ: 6, như Figma) */
export const PAGE_SIZE = 6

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

export const PRODUCT_KIND_LABEL: Record<ProductKind, string> = {
  project: 'Project',
  product: 'Product',
  paper: 'Paper',
}

export const PRODUCT_KIND_OPTIONS: SelectOption[] = (Object.keys(PRODUCT_KIND_LABEL) as ProductKind[]).map(
  (k) => ({
    value: k,
    label: PRODUCT_KIND_LABEL[k],
  }),
)

export const COLLABORATION_OPTIONS: SelectOption[] = [
  { value: 'Hợp tác nghiên cứu, có hỗ trợ kinh phí', label: 'Hợp tác nghiên cứu, có hỗ trợ kinh phí' },
  { value: 'Hợp tác nghiên cứu, không kinh phí', label: 'Hợp tác nghiên cứu, không kinh phí' },
  { value: 'Thực tập có hướng dẫn', label: 'Thực tập có hướng dẫn' },
  { value: 'Đặt hàng sản phẩm', label: 'Đặt hàng sản phẩm' },
]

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
