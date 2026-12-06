import type {
  CollaborationType, ConnectionStatus, MembershipStatus, PostType, ProjectForm, ReviewStatus, Role, SolveStatus, TagKind,
} from '@/types/backend';

export const ROLE_LABEL: Record<Role, string> = {
  student: 'Sinh viên',
  company: 'Doanh nghiệp',
  lecturer: 'Giảng viên / Điều phối',
  admin: 'Quản trị viên',
};

export const POST_TYPE_LABEL: Record<PostType, string> = {
  business_problem: 'Bài toán',
  project: 'Project',
  product: 'Product',
  paper: 'Paper',
};

// Trạng thái duyệt bài đăng (bảng theo dõi publish: chờ duyệt / hết hạn / bị từ chối / đã đăng)
export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  pending_review: 'Chờ duyệt',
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

export const MEMBERSHIP_STATUS_LABEL: Record<MembershipStatus, string> = {
  invited: 'Đang mời',
  active: 'Thành viên',
  declined: 'Đã từ chối lời mời',
  revoked: 'Đã thu hồi lời mời',
  expired: 'Lời mời hết hạn',
  left: 'Đã rời nhóm',
};

// [XÁC NHẬN] nhãn tiếng Việt của các enum đánh dấu [XÁC NHẬN] trong schema
export const COLLABORATION_TYPE_LABEL: Record<CollaborationType, string> = {
  research_funded: 'Nghiên cứu có tài trợ',
  research_unfunded: 'Nghiên cứu không tài trợ',
  internship: 'Thực tập',
  other: 'Khác',
};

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
export const DEFAULT_POST_MAX_MB = 10;
export const DEFAULT_CONNECTION_MAX_MB = 20;
export const PAGE_SIZE = 12;
