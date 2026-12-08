import type { Database } from './database';

type PublicSchema = Database['public'];
export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row'];
export type Views<T extends keyof PublicSchema['Views']> = PublicSchema['Views'][T]['Row'];
export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T];

export type Role = Enums<'UserRole'>;
export type PostType = Enums<'PostType'>;
export type ItemType = Exclude<PostType, 'business_problem'>;
export type ReviewStatus = Enums<'PostReviewStatus'>;
export type SolveStatus = Enums<'SolveStatus'>;
export type ConnectionStatus = Enums<'ConnectionStatus'>;
export type ConnectionPhase = Enums<'ConnectionPhase'>;
export type SpamReportStatus = Enums<'SpamReportStatus'>;
export type NotificationType = Enums<'NotificationType'>;
export type NotificationCategory = Enums<'NotificationCategory'>;
export type RequestDirection = Enums<'RequestDirection'>;
export type ApplicantType = Enums<'ApplicantType'>;
export type TagKind = Enums<'TagKind'>;
export type CollaborationType = Enums<'CollaborationType'>;
export type ProjectForm = Enums<'ProjectForm'>;
export type ReasonContext = Enums<'ReasonContext'>;
export type MembershipStatus = Enums<'TeamMembershipStatus'>;

export type Tag = Pick<Tables<'Tag'>, 'id' | 'tag_kind' | 'name' | 'slug'>;
export type ReasonOption = Pick<Tables<'ReasonOption'>, 'id' | 'code' | 'label' | 'is_other'>;
export type ConnectionDashboardRow = Views<'ConnectionDashboard'>;
export type ModerationQueueRow = Views<'ModerationQueue'>;

// Kết quả chung của mọi Server Action dùng với useActionState
export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  id?: string;
} | null;
