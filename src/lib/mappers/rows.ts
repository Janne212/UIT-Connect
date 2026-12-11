// Hình dạng các dòng mà src/lib/queries/frontend.ts đọc từ PostgREST (kèm bảng nhúng) cho lớp nối frontend.
// Khai báo tay vì kiểu sinh tự động của PostgREST với bảng nhúng nhiều tầng khó dùng; mapper chỉ dựa vào các kiểu này.
import type {
  CollaborationType, ConnectionPhase, ConnectionStatus, NotificationCategory, NotificationType, PostType, ProjectForm,
  ReviewStatus, Role, SolveStatus, TagKind,
} from '@/types/backend'

export type TagRow = { sort_order: number; Tag: { name: string; tag_kind: TagKind } | null }
export type ContentRow = { content_kind: string; title: string; description: string | null; metric_value: string | null; sort_order: number }
export type ReviewRow = {
  submission_no: number
  status: ReviewStatus
  submitted_at: string
  decided_at: string | null
  reviewer_id?: string | null
  reason_note: string | null
  allow_resubmit: boolean
  ReasonOption: { label: string } | null
}
export type AttachmentRow = {
  id: string
  attachment_kind: string
  label: string | null
  file_name: string | null
  size_bytes: number | null
  is_public: boolean
  created_at: string
}
export type MemberRow = {
  profile_id: string
  member_role: 'leader' | 'member'
  membership_status: string
  joined_at: string | null
  invited_at?: string | null
  invited_by?: string | null
  expires_at?: string | null
}
export type TeamRow = {
  id: string
  name: string
  description: string | null
  team_type: string | null
  created_at: string
  deleted_at?: string | null
  TeamMember: MemberRow[]
}

export type PostBaseRow = {
  id: string
  post_type: PostType
  post_code: string
  title: string
  summary: string
  description?: string | null
  created_by: string
  review_status: ReviewStatus
  published_at: string | null
  hidden_at: string | null
  deleted_at: string | null
  view_count: number
  created_at: string
  PostTag?: TagRow[]
  PostContentItem?: ContentRow[]
  PostReview?: ReviewRow[]
  Attachment?: AttachmentRow[]
}

export type CompanyRefRow = { id: string; owner_id: string; name: string; logo_url?: string | null }

export type ProblemRow = PostBaseRow & {
  BusinessProblem: {
    company_id: string
    collaboration_type: CollaborationType
    deadline_on: string
    team_size_min: number
    team_size_max: number
    funding_amount_vnd: number | null
    estimated_duration_days: number | null
    solve_status: SolveStatus
    extra?: unknown
    Company: CompanyRefRow | null
  }
}

export type ItemRow = PostBaseRow & {
  PortfolioItem: {
    team_id: string | null   // NULL = sản phẩm cá nhân của người đăng (U-03)
    project_form: ProjectForm | null
    cover_image_url: string | null
    started_on: string | null
    finished_on: string | null
    links: unknown
    Faculty: { code: string; name: string } | null
    advisor: { id: string; full_name: string; academic_title: string | null } | null
    StudentTeam: { id: string; name: string; TeamMember: MemberRow[] } | null
  }
}

export type ProfileRow = {
  id: string
  role: Role
  full_name: string
  avatar_url: string | null
  headline: string | null
  bio: string | null
  major: string | null
  cohort: string | null
  academic_title: string | null
  github_url: string | null
  portfolio_url: string | null
  contact_email?: string | null
  phone?: string | null
  Faculty: { code: string; name: string } | null
  ProfileTag?: { level_label: string | null; sort_order: number; Tag: { name: string; tag_kind: TagKind } | null }[]
  ProfileExperience?: {
    id: string
    activity_name: string
    organization: string | null
    description: string | null
    started_on: string
    ended_on: string | null
    sort_order: number
  }[]
  ProfileAchievement?: { id: string; title: string; achieved_year: number; description: string | null; sort_order: number }[]
}

export type CompanyRow = {
  id: string
  owner_id: string
  name: string
  short_description: string | null
  contact_email: string
  phone: string | null
  website: string | null
  description: string | null
  logo_url: string | null
  partner_since_year: number | null
  representative_name: string | null
  representative_email: string | null
  representative_phone: string | null
  representative_website: string | null
  extra: unknown
  created_at: string
}

export type ConnectionRow = {
  id: string
  problem_id: string | null
  item_id: string | null
  company_id: string
  applicant_type: 'team' | 'individual'
  team_id: string | null
  applicant_id: string | null
  direction: 'team_to_company' | 'company_to_team'
  requested_by: string
  message: string | null
  context_goal: string | null
  technical_proposal: string | null
  resources_support: string | null
  team_info: string | null
  status: ConnectionStatus
  phase: ConnectionPhase | null
  reason_note: string | null
  ended_by: string | null
  deliverable_name: string | null
  outcome_summary: string | null
  revision_no: number
  created_at: string
  updated_at: string
  expires_at: string
  ReasonOption: { label: string } | null
  Company: CompanyRefRow | null
  problem: { id: string; Post: { title: string } | null } | null
  item: { id: string; Post: { title: string } | null } | null
  ConnectionMilestone: { target_percent: number; status: string }[]
  ConnectionReview: { reviewer_side: 'company' | 'team'; rating: number; comment: string | null }[]
  Attachment: { id: string; attachment_kind: string; file_name: string | null; label: string | null; size_bytes: number | null }[]
  ConnectionMail: {
    id: string
    kind: 'request' | 'accept' | 'reject'
    sender_id: string
    body: string
    recipient_ids: string[]
    status: 'not_required' | 'pending' | 'sent' | 'failed'
    sent_at: string | null
    created_at: string
  }[]
}

export type NotificationRow = {
  id: string
  recipient_id: string
  type: NotificationType
  category: NotificationCategory
  title: string
  body: string | null
  link_path: string | null
  read_at: string | null
  created_at: string
}
