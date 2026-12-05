import type { DB } from '@/lib/db';
import { CONNECTION_BUCKET, POST_BUCKET } from '@/lib/constants';
import type { ConnectionStatus } from '@/types/backend';

const LIST_COLUMNS = `id, status, direction, applicant_type, problem_id, team_id, applicant_id, item_id, requested_by, company_id,
  company_owner_id, problem_title, company_name, applicant_name, item_title, created_at, expires_at, responded_at, started_at,
  expected_end_at, ended_at, progress_percent, response_days, execution_days, is_overdue`;

// Kết nối người xem được phép thấy (view security_invoker -> RLS: các bên liên quan + staff)
export async function listConnections(db: DB, opts: { status?: ConnectionStatus[]; limit?: number } = {}) {
  let query = db.from('ConnectionDashboard').select(LIST_COLUMNS).order('created_at', { ascending: false });
  if (opts.status?.length) query = query.in('status', opts.status);
  if (opts.limit) query = query.limit(opts.limit);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

const CONTACT = 'id, full_name, contact_email, phone, student_code';

// Chi tiết kết nối: hai bên, đề xuất, người tham gia (nguồn mục "Liên hệ"), mốc tiến độ, tệp đính kèm
export async function getConnection(db: DB, id: string) {
  const { data, error } = await db
    .from('ConnectionRequest')
    .select(`id, problem_id, applicant_type, team_id, applicant_id, item_id, direction, requested_by, message, context_goal,
             technical_proposal, resources_support, status, expires_at, responded_by, responded_at, reason_note, started_at,
             expected_end_at, ended_at, deliverable_name, outcome_summary, created_at, updated_at,
             ReasonOption(label),
             BusinessProblem(id, deadline_on, estimated_duration_days, solve_status, funding_amount_vnd,
               Post!fk_problem_post(title),
               Company(id, owner_id, name, contact_email, phone, website, representative_name, representative_title,
                       representative_email, representative_phone)),
             StudentTeam(id, name, TeamMember(member_role, membership_status, Profile!TeamMember_profile_id_fkey(${CONTACT}))),
             applicant:Profile!ConnectionRequest_applicant_id_fkey(${CONTACT}),
             ConnectionParticipant(participant_role, Profile!ConnectionParticipant_profile_id_fkey(${CONTACT})),
             ConnectionMilestone(id, seq, title, target_percent, status, completed_at, disbursement_amount_vnd),
             Attachment(id, attachment_kind, label, file_name, storage_path, mime_type, size_bytes, external_url, uploaded_by, created_at)`)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  // sản phẩm giới thiệu (kết nối cá nhân không có FK ghép nên đọc riêng)
  const item = data.item_id
    ? (await db.from('Post').select('id, post_type, title').eq('id', data.item_id).maybeSingle()).data
    : null;
  const milestones = [...data.ConnectionMilestone].sort((a, b) => a.seq - b.seq);
  const progress = milestones.filter((m) => m.status === 'completed').reduce((max, m) => Math.max(max, m.target_percent), 0);
  return { ...data, item, milestones, progress };
}

// Link tải tệp có hạn (bucket private; policy storage chỉ cho người có quyền)
export async function getAttachmentSignedUrl(db: DB, target: 'post' | 'connection', storagePath: string, expiresInSeconds = 120) {
  const bucket = target === 'post' ? POST_BUCKET : CONNECTION_BUCKET;
  const { data, error } = await db.storage.from(bucket).createSignedUrl(storagePath, expiresInSeconds);
  if (error) throw error;
  return data.signedUrl;
}
