import type { SelectOption } from '@/components/ui/input/select'
import type { ConnectionStatus, PostStatus, ProductKind } from '@/types'
import type { StatusTone } from '@/components/ui/badge/status-badge'
import { COLLABORATION_TYPE_LABEL } from '@/lib/constants'
import { FACULTIES } from './home'
import { todayVN } from '@/lib/time'

/** Số mục mỗi trang của trang danh sách. U-16: 12 (lưới 3 cột = 4 hàng; Figma cũ: 6) */
export const PAGE_SIZE = 12

/**
 * U-86: danh mục lĩnh vực (thay danh sách 18 lĩnh vực của U-83). Giao diện chỉ hiện tên; mô tả để quản lý dữ liệu
 * (docs/NGHIEP-VU.md mục 16). Lĩnh vực là danh mục cố định ở bảng "Tag" (tên không có trong bảng bị chặn khi đăng
 * bài): thêm / đổi tên thì thêm migration (20261211000003_field_catalog_v2.sql) và sửa seed cùng lúc.
 */
export const FIELD_CATALOG: { name: string; description: string }[] = [
  { name: 'Trí tuệ nhân tạo (AI)', description: 'AI, Deep Learning, Generative AI' },
  { name: 'Dữ liệu & Phân tích', description: 'Data Science, Data Analytics, Big Data' },
  { name: 'Khoa học máy tính', description: 'Algorithms, Distributed Computing' },
  { name: 'Phát triển phần mềm', description: 'Software Engineering, Software Development' },
  { name: 'Web / Mobile', description: 'Website, Web Application, Mobile Application' },
  { name: 'An toàn thông tin', description: 'Cybersecurity, Network Security' },
  { name: 'Thị giác máy tính', description: 'Computer Vision, Image Processing' },
  { name: 'Xử lý ngôn ngữ tự nhiên', description: 'NLP, Language Models' },
  { name: 'Hệ nhúng & IoT', description: 'Embedded Systems, Internet of Things' },
  { name: 'Robotics & Tự động hóa', description: 'Robotics, Autonomous Systems' },
  { name: 'Điện toán đám mây & DevOps', description: 'Cloud Computing, DevOps, Infrastructure' },
  { name: 'Blockchain & Fintech', description: 'Blockchain, Smart Contracts, Financial Technology' },
]

export const FIELDS = FIELD_CATALOG.map((f) => f.name)

export const FIELD_OPTIONS: SelectOption[] = FIELDS.map((f) => ({ value: f, label: f }))

/**
 * U-86: công nghệ / kỹ năng, chia nhóm để quản lý dữ liệu; giao diện chỉ hiện tên, theo thứ tự nhóm. Dùng cho ô
 * "Công nghệ sử dụng" (sản phẩm), "Kỹ năng mong muốn" (bài toán) và bộ lọc "Công nghệ". Người dùng vẫn gõ được công
 * nghệ ngoài danh sách (database tự tạo nhãn). Tên dạng "Tên (Viết tắt)" / "A / B" khớp cả nhãn cũ theo từng phần
 * ("NLP", "LLM", "ROS"), xem tagSlugs ở src/lib/format.ts.
 */
export const SKILL_GROUPS: { group: string; items: string[] }[] = [
  {
    group: 'AI & Machine Learning',
    items: [
      'Machine Learning',
      'Deep Learning',
      'Generative AI',
      'Large Language Models (LLM)',
      'Natural Language Processing (NLP)',
      'Computer Vision',
      'Reinforcement Learning',
      'MLOps',
    ],
  },
  {
    group: 'Programming Languages',
    items: [
      'Python',
      'Java',
      'JavaScript',
      'TypeScript',
      'C',
      'C++',
      'C#',
      'PHP',
      'Go',
      'Rust',
      'Kotlin',
      'Swift',
      'R',
      'SQL',
    ],
  },
  {
    group: 'Frameworks & Libraries',
    items: [
      'PyTorch',
      'TensorFlow',
      'Keras',
      'Scikit-learn',
      'OpenCV',
      'Hugging Face',
      'LangChain',
      'React',
      'Next.js',
      'Vue.js',
      'Angular',
      'Node.js',
      'Django',
      'FastAPI',
      'Spring Boot',
      '.NET',
      'Flutter',
      'React Native',
    ],
  },
  {
    group: 'Data & Database',
    items: [
      'Pandas',
      'NumPy',
      'Apache Spark',
      'Apache Kafka',
      'Hadoop',
      'PostgreSQL',
      'MySQL',
      'MongoDB',
      'Redis',
      'Elasticsearch',
    ],
  },
  {
    group: 'Cloud, DevOps & Infrastructure',
    items: [
      'Docker',
      'Kubernetes',
      'Git',
      'GitHub',
      'GitLab',
      'Linux',
      'AWS',
      'Microsoft Azure',
      'Google Cloud Platform',
      'CI/CD',
      'Terraform',
    ],
  },
  {
    group: 'Security & Blockchain',
    items: [
      'Network Security',
      'Ethical Hacking',
      'Penetration Testing',
      'Cryptography',
      'Solidity',
      'Ethereum',
      'Smart Contracts',
    ],
  },
  {
    group: 'Embedded, IoT & Robotics',
    items: [
      'Arduino',
      'ESP32',
      'Raspberry Pi',
      'ROS / ROS 2',
      'NVIDIA Jetson',
      'Microcontrollers',
      'PLC',
      'Computer Hardware',
    ],
  },
]

export const SKILLS = SKILL_GROUPS.flatMap((g) => g.items)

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

/**
 * L-09: ngành đào tạo của UIT và khoa quản lý ngành. Sinh viên chọn ngành, khoa tự suy ra theo ngành. Tên ngành phải
 * khớp bảng "Major" (migration 20261210000002): database kiểm tra tên ngành và tự gán khoa. Tên khoa là tên chính thức
 * của 6 khoa như trang chủ (FACULTIES, U-44); database còn tên cũ ở hai khoa (FACULTY_DB_NAME).
 */
export const MAJORS: { name: string; faculty: string }[] = [
  { name: 'Khoa học Máy tính', faculty: 'Khoa học Máy tính' },
  { name: 'Trí tuệ Nhân tạo', faculty: 'Khoa học Máy tính' },
  { name: 'Kỹ thuật Phần mềm', faculty: 'Công nghệ Phần mềm' },
  { name: 'Hệ thống Thông tin', faculty: 'Hệ thống Thông tin' },
  { name: 'Thương mại Điện tử', faculty: 'Hệ thống Thông tin' },
  { name: 'Khoa học Dữ liệu', faculty: 'Hệ thống Thông tin' },
  { name: 'Mạng máy tính và Truyền thông dữ liệu', faculty: 'Mạng máy tính & Truyền thông' },
  { name: 'An toàn Thông tin', faculty: 'Mạng máy tính & Truyền thông' },
  { name: 'Kỹ thuật Máy tính', faculty: 'Kỹ thuật Máy tính' },
  { name: 'Công nghệ Thông tin', faculty: 'Khoa học và Kỹ thuật Thông tin' },
  { name: 'Truyền thông Đa phương tiện', faculty: 'Khoa học và Kỹ thuật Thông tin' },
  { name: 'Thiết kế Vi mạch', faculty: 'Kỹ thuật Máy tính' },
]

export const MAJOR_OPTIONS: SelectOption[] = MAJORS.map((m) => ({ value: m.name, label: m.name }))

/** Khoa quản lý của một ngành (chuỗi rỗng nếu ngành không có trong danh mục) */
export const facultyOfMajor = (major: string) => MAJORS.find((m) => m.name === major)?.faculty ?? ''

/**
 * Bảng "Faculty" của database (migration 0001 của nhóm, không sửa) còn tên cũ ở hai khoa. Lớp nối tra mã khoa theo tên
 * (L-09) nên src/api/auth.ts đổi sang tên của database trước khi gửi.
 */
export const FACULTY_DB_NAME: Record<string, string> = {
  'Công nghệ Phần mềm': 'Kỹ thuật Phần mềm',
  'Khoa học và Kỹ thuật Thông tin': 'Công nghệ Thông tin',
}

/** Tên cũ / chuyên ngành → mã khoa (chuyên ngành An toàn Thông tin thuộc khoa Mạng máy tính & Truyền thông) */
const FACULTY_CODE_BY_OTHER_NAME: Record<string, string> = {
  'Kỹ thuật Phần mềm': 'SE',
  'Công nghệ Thông tin': 'ISE',
  'An toàn Thông tin': 'NC',
}

/** Mã khoa (CS, SE, IS, NC, CE, ISE như FACULTIES) theo khoa / chuyên ngành ghi trong hồ sơ sinh viên */
export function facultyCodeOf(name: string | undefined): string | undefined {
  if (!name) return undefined
  return FACULTIES.find((f) => f.name === name)?.code ?? FACULTY_CODE_BY_OTHER_NAME[name]
}

// Khóa: 6 khóa gần nhất tính theo năm hiện tại (giờ Việt Nam). Trước ghi cứng K2021–K2025 nên thiếu khóa đang học năm nhất
const THIS_YEAR = Number(todayVN().slice(0, 4))
export const COHORT_OPTIONS: SelectOption[] = Array.from({ length: 6 }, (_, i) => `K${THIS_YEAR - 5 + i}`).map((k) => ({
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
