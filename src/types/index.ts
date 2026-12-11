/**
 * Kiểu dữ liệu dùng chung cho toàn bộ frontend.
 * Khi có backend, chỉ cần giữ nguyên các kiểu này và thay phần thân hàm trong src/api/.
 */

/* ------------------------------------------------------------------ */
/* Vai trò & phiên đăng nhập                                           */
/* ------------------------------------------------------------------ */

/** student = Sinh viên | company = Doanh nghiệp | lecturer = Giảng viên */
export type Role = 'student' | 'company' | 'lecturer' | 'admin'

export interface Session {
  userId: string
  role: Role
}

export interface Account {
  id: string
  role: Role
  email: string
  /** Chỉ dùng cho dữ liệu giả. Backend thật không bao giờ trả mật khẩu về frontend. */
  password: string
  /** L-13 (dữ liệu giả): false = bị quản trị viên khóa */
  active?: boolean
  /** L-13 (dữ liệu giả): MSSV do quản trị viên sửa */
  studentCode?: string
  /** L-14 (dữ liệu giả): tài khoản tạo bằng Google / Apple */
  provider?: 'google' | 'apple'
  createdAt?: string
}

/** U-88: trang Bảo mật và riêng tư (chỉ chính chủ đọc được) */
export interface SecurityInfo {
  /** Email đăng nhập */
  email: string
  /** Email mới đang chờ xác nhận (liên kết gửi tới cả email cũ và email mới) */
  pendingEmail?: string
  /** Cách đăng nhập: 'email' (email + mật khẩu), 'google', 'apple' */
  providers: string[]
  /** Có mật khẩu (đăng ký bằng email); tài khoản chỉ dùng Google / Apple thì đặt mật khẩu qua email khôi phục */
  hasPassword: boolean
  /** Phiên bản Điều khoản / Chính sách quyền riêng tư đã đồng ý và thời điểm đồng ý (ISO) */
  termsVersion?: string
  privacyVersion?: string
  consentedAt?: string
}

/** L-13: một dòng của trang Quản trị tài khoản */
export interface AdminAccount {
  id: string
  email: string
  name: string
  role: Role
  /** false = bị khóa */
  active: boolean
  /** L-14: tạo bằng Google / Apple, chưa hoàn tất đăng ký */
  pending: boolean
  /** MSSV (chỉ sinh viên; chuỗi rỗng nếu chưa có) */
  studentCode: string
  /** SV: ngành · khoa; DN: tên doanh nghiệp; GV / admin: khoa */
  detail: string
  createdAt: string
  lastSignInAt: string | null
}

export type AdminAccountStatus = 'active' | 'locked' | 'pending'

export interface AdminAccountFilter {
  query: string
  role: Role | ''
  status: AdminAccountStatus | ''
  page: number
}

/** Thay đổi admin được làm với một tài khoản */
export interface AdminAccountPatch {
  role?: Role
  active?: boolean
  studentCode?: string
}

/* ------------------------------------------------------------------ */
/* Người dùng                                                          */
/* ------------------------------------------------------------------ */

export interface Achievement {
  /** Id trong database (backend); giữ lại khi sửa để không mất cờ "nổi bật" do giảng viên đặt */
  id?: string
  title: string
  year: string
}

export interface Experience {
  /** Id trong database (backend) */
  id?: string
  period: string
  title: string
  organization: string
  description: string
}

export interface StudentSkills {
  languages: string[]
  tools: string[]
  foreign: string[]
}

export interface Student {
  id: string
  name: string
  /** Khoa, ví dụ "Khoa học Máy tính" (L-09: suy ra từ ngành) */
  faculty: string
  /** L-09: ngành, ví dụ "Trí tuệ Nhân tạo" (tài khoản cũ có thể chưa có) */
  major?: string
  /** Khóa, ví dụ "K2024" */
  cohort: string
  /** Mô tả ngắn (trang Chỉnh sửa hồ sơ) */
  headline: string
  email: string
  phone: string
  portfolio: string
  github: string
  bio: string[]
  skills: StudentSkills
  experiences: Experience[]
  achievements: Achievement[]
  avatarUrl?: string
}

export interface CompanyRepresentative {
  name: string
  email: string
  phone: string
  website: string
}

export interface CompanyDirection {
  label: string
  title: string
  description: string
}

export interface Company {
  id: string
  name: string
  /** Chữ viết tắt hiện trên logo, ví dụ "FPT" */
  shortName: string
  /** Tên pháp lý đầy đủ (trang Chỉnh sửa hồ sơ) */
  legalName: string
  tagline: string
  email: string
  phone: string
  website: string
  about: string[]
  capabilities: { label: string; items: string[] }[]
  directions: CompanyDirection[]
  representative: CompanyRepresentative
  partnerSince: string
  logoUrl?: string
}

export interface Lecturer {
  id: string
  name: string
  /** Chữ viết tắt trên avatar, ví dụ "LH" */
  initials: string
  faculty: string
  email: string
}

/* ------------------------------------------------------------------ */
/* Bài đăng                                                            */
/* ------------------------------------------------------------------ */

/**
 * Trạng thái bài đăng (bài toán & sản phẩm):
 * pending = Chờ duyệt | approved = Đã duyệt (công khai) | rejected = Từ chối | hidden = Đã ẩn
 */
export type PostStatus = 'pending' | 'approved' | 'rejected' | 'hidden'

export interface ReviewInfo {
  /** Số lần gửi duyệt */
  submitCount: number
  submittedAt: string
  reviewedAt?: string
  reviewerId?: string
  rejectReason?: string
  rejectNote?: string
  /** Giảng viên cho phép tác giả sửa và gửi duyệt lại */
  allowResubmit?: boolean
}

export interface Attachment {
  name: string
  size: string
  /** Backend: id tệp để tải qua /attachments/<id> */
  id?: string
  /** Backend: khách tải được (true) hay chỉ thấy tên tệp (false) — B-04 */
  isPublic?: boolean
  /** Tệp chọn từ máy, chưa tải lên (form đăng bài) */
  file?: File
}

export interface Problem {
  id: string
  companyId: string
  title: string
  /** Mô tả tóm tắt (hiện trên card) */
  summary: string
  /** Mô tả vấn đề (nhiều đoạn) */
  description: string[]
  requirements: string[]
  expectedResults: string[]
  benefits: { title: string; description: string }[]
  /** Lĩnh vực, ví dụ "Trí tuệ nhân tạo (AI)" */
  field: string
  skills: string[]
  tags: string[]
  collaboration: string
  /** Hạn nhận đề xuất (YYYY-MM-DD) */
  deadline: string
  teamSize: string
  postedAt: string
  views: number
  status: PostStatus
  review: ReviewInfo
  attachments: Attachment[]
  coverUrl?: string
  /** Backend: trạng thái giải quyết (đang mở / có nhóm thực hiện / đã giải quyết) */
  solveStatus?: 'open' | 'in_progress' | 'solved'
}

export type ProductKind = 'project' | 'product' | 'paper'

export interface ProductMetric {
  value: string
  label: string
}

export interface Product {
  id: string
  kind: ProductKind
  /** Mã khoa, ví dụ "SE", "FIT" */
  faculty: string
  title: string
  summary: string
  description: string[]
  highlights: string[]
  metrics: ProductMetric[]
  field: string
  tech: string[]
  /** Nhóm sở hữu */
  groupId: string
  /** Thành viên đứng tên (id sinh viên) */
  authorIds: string[]
  advisor?: string
  githubUrl?: string
  demoUrl?: string
  /** Hình thức hợp tác mong muốn khi doanh nghiệp kết nối */
  collaboration: string
  timeline: string
  teamSize: string
  postedAt: string
  views: number
  status: PostStatus
  review: ReviewInfo
  attachments: Attachment[]
  coverUrl?: string
}

/* ------------------------------------------------------------------ */
/* Nhóm                                                                */
/* ------------------------------------------------------------------ */

export type GroupRole = 'leader' | 'member'

export interface GroupMember {
  studentId: string
  role: GroupRole
  joinedAt: string
}

export interface GroupInvite {
  studentId: string
  invitedBy: string
  sentAt: string
}

export interface Group {
  id: string
  name: string
  description: string
  /** Loại nhóm hiển thị dưới tên, ví dụ "Nhóm nghiên cứu học thuật" */
  type: string
  members: GroupMember[]
  invites: GroupInvite[]
  inviteCode: string
  createdAt: string
}

/* ------------------------------------------------------------------ */
/* Kết nối                                                             */
/* ------------------------------------------------------------------ */

/**
 * Trạng thái kết nối:
 * pending     = Chờ phản hồi (đã gửi yêu cầu, bên kia chưa trả lời)
 * in_progress = Đang triển khai (đã chấp nhận)
 * completed   = Đã hoàn thành
 * rejected    = Bị từ chối
 * withdrawn   = Người gửi đã rút yêu cầu
 * cancelled   = Đã hủy giữa chừng
 */
export type ConnectionStatus =
  'pending' | 'in_progress' | 'completed' | 'rejected' | 'withdrawn' | 'cancelled'

/**
 * Giai đoạn khi đang triển khai (theo Figma "Tiến trình"):
 * 1 = Chờ phê duyệt proposal | 2 = Thực hiện | 3 = Kết thúc
 */
export type ConnectionStage = 1 | 2 | 3

export interface ConnectionParty {
  /** Bên sinh viên: cá nhân hoặc nhóm */
  studentId?: string
  groupId?: string
}

export interface Connection {
  id: string
  /** Kết nối qua bài toán (SV gửi DN) hay qua sản phẩm (DN gửi SV) */
  target: 'problem' | 'product'
  problemId?: string
  productId?: string
  companyId: string
  student: ConnectionParty
  /** Ai là người gửi yêu cầu */
  initiator: Role
  /** Người dùng cụ thể đã bấm gửi */
  createdBy: string
  title: string
  /** Nội dung đề xuất (tab "Mô tả") */
  context: string
  proposal: string
  resources: string[]
  attachment?: Attachment
  status: ConnectionStatus
  stage: ConnectionStage
  /** Tiến độ giai đoạn Thực hiện (0-100) */
  progress: number
  createdAt: string
  updatedAt: string
  /** U-51: hạn phản hồi của yêu cầu đang chờ (thời điểm ISO); quá hạn mà bên nhận chưa phản hồi thì yêu cầu hết hạn */
  expiresAt?: string
  rejectReason?: string
  rejectNote?: string
  cancelReason?: string
  cancelNote?: string
  cancelledBy?: Role
  completion?: {
    rating: number
    /** Tên sản phẩm bàn giao (có thể trống) */
    deliverable: string
    /** Mô tả ngắn kết quả (như Abstract), hiện ở trang bài toán đã giải quyết (U-55) */
    result: string
    comment: string
    /** U-55: tệp sản phẩm hoàn thiện doanh nghiệp gửi kèm khi hoàn thành (không bắt buộc) */
    deliverableFile?: Attachment
  }
  /** Thư ngỏ của bên gửi (UC1: nội dung trong ô email; UC2: email mời của doanh nghiệp) */
  message?: string
  /** UC3: thông tin nhóm phía sinh viên gửi kèm khi đồng ý lời mời của doanh nghiệp */
  teamInfo?: string
  /** C-06: email đã gửi kèm các thao tác của kết nối (yêu cầu, đồng ý, từ chối) */
  mails?: ConnectionMail[]
}

export type ConnectionMailKind = 'request' | 'accept' | 'reject'

/** pending = chờ gửi, sent = đã gửi, failed = gửi lỗi */
export type ConnectionMailStatus = 'pending' | 'sent' | 'failed'

export interface ConnectionMail {
  id: string
  kind: ConnectionMailKind
  senderId: string
  body: string
  /** Người nhận (id người dùng; doanh nghiệp = id tài khoản doanh nghiệp) */
  recipientIds: string[]
  status: ConnectionMailStatus
  sentAt?: string
  createdAt: string
}

/**
 * Kết quả gửi email sau một thao tác kết nối: none = không có email; sent = đã gửi; failed = gửi lỗi;
 * queued = chưa gửi (máy chủ chưa cấu hình gửi email, email giữ trạng thái chờ gửi)
 */
export type ConnectionMailDelivery = 'none' | 'sent' | 'failed' | 'queued'

/* ------------------------------------------------------------------ */
/* Thông báo                                                           */
/* ------------------------------------------------------------------ */

export type NotificationCategory = 'review' | 'connection' | 'group' | 'system'

export type NotificationTone = 'success' | 'info' | 'danger' | 'warning' | 'neutral'

export interface AppNotification {
  id: string
  userId: string
  category: NotificationCategory
  /** Chữ viết tắt trong ô vuông bên trái (OK, KN, NH, TC...) */
  badge: string
  tone: NotificationTone
  title: string
  body: string
  createdAt: string
  read: boolean
  href?: string
}

/* ------------------------------------------------------------------ */
/* Trang chủ (U-41)                                                    */
/* ------------------------------------------------------------------ */

/**
 * Lượng dữ liệu của nền tảng, theo số dòng bảng Post (mọi trạng thái duyệt, không tính bài đã xóa): empty = mới lập,
 * chưa có bài nào; few = dưới HOME_FEW_POSTS (20, SystemSetting.home_few_posts); many = còn lại
 */
export type HomeScale = 'many' | 'few' | 'empty'

/** Doanh nghiệp đã hợp tác (có kết nối đang thực hiện / đã hoàn thành) */
export interface HomePartner {
  name: string
  initials: string
  /** Năm bắt đầu đồng hành */
  since: string
  logoUrl?: string
  /** Lĩnh vực hợp tác chính (chọn ảnh minh họa) */
  field: string
  /** Số kết nối đang thực hiện + đã hoàn thành */
  connections: number
  completed: number
  /** Kết quả tiêu biểu với UIT */
  highlight: string
}

/** Dự án hợp tác đã hoàn thành (kết nối hoàn thành được chấm 5 sao) */
export interface HomeShowcase {
  company: string
  companyInitials: string
  /** Thời gian thực hiện, ví dụ "10 tuần" */
  duration: string
  title: string
  description: string
  coverUrl?: string
}

export interface HomeTestimonial {
  quote: string
  name: string
  role: string
  initials: string
}

export interface HomeAchievement {
  title: string
  description: string
  meta: string
}

export interface HomeData {
  scale: HomeScale
  stats: {
    /** Bài toán đã duyệt còn mở (chưa hết hạn, chưa có kết nối) */
    problems: number
    /** Sản phẩm đã duyệt */
    products: number
    /** Kết nối đang thực hiện + đã hoàn thành */
    connections: number
    /** Số khoa (của mục "Năng lực theo từng khoa") đã có sản phẩm */
    faculties: number
  }
  partners: HomePartner[]
  showcase: HomeShowcase[]
  testimonials: HomeTestimonial[]
  achievements: HomeAchievement[]
  /** Số sản phẩm đã duyệt theo mã khoa của mục "Năng lực theo từng khoa" */
  facultyProducts: Record<string, number>
}
