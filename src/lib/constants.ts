import type {
  CollaborationType, ConnectionPhase, ConnectionStatus, MembershipStatus, PostType, ProjectForm, ReviewStatus, Role,
  SolveStatus, TagKind,
} from '@/types/backend';

export const ROLE_LABEL: Record<Role, string> = {
  student: 'Sinh viên',
  company: 'Doanh nghiệp',
  lecturer: 'Giảng viên / Điều phối',
  admin: 'Quản trị viên',
};

export const POST_TYPE_LABEL: Record<PostType, string> = {
  business_problem: 'Bài toán',
  // U-15: tên tiếng Việt (giống src/constants/options.ts)
  project: 'Dự án',
  product: 'Sản phẩm',
  paper: 'Bài báo',
};

// Trạng thái duyệt bài đăng (bảng theo dõi publish: chờ duyệt / hết hạn / bị từ chối / đã đăng)
export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  pending: 'Chờ duyệt',
  approved: 'Đã đăng',
  rejected: 'Bị từ chối',
  expired: 'Hết hạn duyệt',
};

export const SOLVE_STATUS_LABEL: Record<SolveStatus, string> = {
  open: 'Đang mở',
  in_progress: 'Đang có nhóm thực hiện',
  solved: 'Đã giải quyết',
};

// Trạng thái yêu cầu kết nối (khớp enum ConnectionStatus)
export const CONNECTION_STATUS_LABEL: Record<ConnectionStatus, string> = {
  pending: 'Chờ phản hồi',
  expired: 'Hết hạn',
  rejected: 'Bị từ chối',
  withdrawn: 'Đã rút',
  in_progress: 'Đang thực hiện',
  cancelled: 'Đã dừng',
  completed: 'Đã hoàn thành',
};

// L-04: ba giai đoạn của kết nối đang triển khai (FLOW mục 7) — số thứ tự = ConnectionStage của frontend
export const CONNECTION_PHASE_LABEL: Record<ConnectionPhase, string> = {
  proposal_review: 'Chờ phê duyệt proposal',
  execution: 'Thực hiện',
  closing: 'Kết thúc',
};
export const CONNECTION_PHASE_STAGE: Record<ConnectionPhase, 1 | 2 | 3> = {
  proposal_review: 1,
  execution: 2,
  closing: 3,
};

export const MEMBERSHIP_STATUS_LABEL: Record<MembershipStatus, string> = {
  invited: 'Đang mời',
  active: 'Thành viên',
  declined: 'Đã từ chối lời mời',
  revoked: 'Đã thu hồi lời mời',
  expired: 'Lời mời hết hạn',
  left: 'Đã rời nhóm',
};

// L-10: hình thức hợp tác là danh sách chọn 4 giá trị. Nhãn dùng đúng câu chữ form bài toán của frontend
// (src/constants/options.ts COLLABORATION_OPTIONS lấy từ đây). [XÁC NHẬN] nhóm duyệt lại câu chữ.
export const COLLABORATION_TYPE_LABEL: Record<CollaborationType, string> = {
  research_funded: 'Hợp tác nghiên cứu, có hỗ trợ kinh phí',
  research_unfunded: 'Hợp tác nghiên cứu, không kinh phí',
  internship: 'Thực tập có hướng dẫn',
  other: 'Khác',
};
export const COLLABORATION_TYPES = Object.keys(COLLABORATION_TYPE_LABEL) as CollaborationType[];

export const PROJECT_FORM_LABEL: Record<ProjectForm, string> = {
  graduation_project: 'Project tốt nghiệp',
  course_project: 'Đồ án môn học',
  research_project: 'Nghiên cứu khoa học',
  other: 'Khác',
};

export const TAG_KIND_LABEL: Record<TagKind, string> = {
  field: 'Lĩnh vực',
  skill: 'Kỹ năng',
  programming_language: 'Ngôn ngữ lập trình',
  technology: 'Công nghệ',
  foreign_language: 'Ngoại ngữ',
  solution: 'Giải pháp',
  industry: 'Ngành',
};

// Nhóm nhãn gắn được cho bài đăng (khớp trigger app.check_tag_kind)
export const POST_TAG_KINDS: TagKind[] = ['field', 'skill', 'programming_language', 'technology'];

export const CONNECTION_STATUSES = Object.keys(CONNECTION_STATUS_LABEL) as ConnectionStatus[];
export const REVIEW_STATUSES = Object.keys(REVIEW_STATUS_LABEL) as ReviewStatus[];

export const POST_BUCKET = 'post-attachments';
export const CONNECTION_BUCKET = 'connection-attachments';
// Trần mặc định; giá trị thật đọc từ SystemSetting (post/connection_attachment_max_mb)
// L-11: tệp bài đăng theo frontend (JPG, PNG, PDF ≤ 10 MB); tệp kết nối 20 MB cho đề xuất PDF / DOCX / PPTX (C-05)
export const DEFAULT_POST_MAX_MB = 10;
export const DEFAULT_CONNECTION_MAX_MB = 20;
// U-54: hồ sơ proposal ở form tạo kết nối tối đa 10 MB (như tệp bài đăng). Database vẫn cho tệp kết nối 20 MB
// (connection_attachment_max_mb, dùng chung với biên bản hủy): hạ riêng cho proposal ở docs/TRANG-THAI.md mục 21
export const PROPOSAL_MAX_MB = 10;
export const PAGE_SIZE = 12;
// U-50: nhóm có tối đa 10 thành viên. Hiện chỉ kiểm ở giao diện + src/api (chế độ dữ liệu mẫu chặn hẳn); database chưa
// có ràng buộc (docs/TRANG-THAI.md mục 21): khi thêm SystemSetting `team_max_members` thì đọc từ đó, giá trị này là dự phòng
export const GROUP_MAX_MEMBERS = 10;
// U-51: lựa chọn thời hạn phản hồi yêu cầu kết nối, dự phòng khi chưa đọc được SystemSetting
// (connection_ttl_options_days, connection_default_ttl_days); chế độ Supabase lấy giá trị thật lúc tải dữ liệu của tôi
export const CONNECTION_TTL_OPTIONS_DAYS = [3, 7, 14, 30];
export const CONNECTION_TTL_DEFAULT_DAYS = 7;
