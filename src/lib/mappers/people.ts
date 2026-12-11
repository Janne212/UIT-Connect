// Dòng database -> Student / Company / Lecturer / Group của frontend (src/types). Hàm thuần.
import type { Company, CompanyDirection, Group, Lecturer, Student } from '@/types'
import { dateVN } from '@/lib/time'
import { paragraphs } from './posts'
import type { CompanyRow, ProfileRow, TeamRow } from './rows'

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(-2).join('').toUpperCase()

/** "06/2026 – 09/2026" hoặc "09/2025 – NAY" (đúng định dạng dữ liệu mẫu) */
function period(start: string, end: string | null) {
  const mmYYYY = (d: string) => `${d.slice(5, 7)}/${d.slice(0, 4)}`
  return `${mmYYYY(start)} - ${end ? mmYYYY(end) : 'NAY'}`
}

export function toStudent(p: ProfileRow): Student {
  const tags = [...(p.ProfileTag ?? [])].sort((a, b) => a.sort_order - b.sort_order).filter((t) => t.Tag)
  return {
    id: p.id,
    name: p.full_name,
    faculty: p.Faculty?.name ?? p.major ?? '',
    major: p.major ?? undefined,
    cohort: p.cohort ?? '',
    headline: p.headline ?? '',
    email: p.contact_email ?? '',
    phone: p.phone ?? '',
    portfolio: p.portfolio_url ?? '',
    github: p.github_url ?? '',
    bio: paragraphs(p.bio),
    skills: {
      languages: tags.filter((t) => t.Tag!.tag_kind === 'programming_language').map((t) => t.Tag!.name),
      tools: tags
        .filter((t) => !['programming_language', 'foreign_language'].includes(t.Tag!.tag_kind))
        .map((t) => t.Tag!.name),
      foreign: tags
        .filter((t) => t.Tag!.tag_kind === 'foreign_language')
        .map((t) => (t.level_label ? `${t.Tag!.name} - ${t.level_label}` : t.Tag!.name)),
    },
    experiences: [...(p.ProfileExperience ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((e) => ({
        id: e.id,
        period: period(e.started_on, e.ended_on),
        title: e.activity_name,
        organization: e.organization ?? '',
        description: e.description ?? '',
      })),
    achievements: [...(p.ProfileAchievement ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((a) => ({ id: a.id, title: a.title, year: String(a.achieved_year) })),
    avatarUrl: p.avatar_url ?? undefined,
  }
}

export function toLecturer(p: ProfileRow): Lecturer {
  return {
    id: p.id,
    name: [p.academic_title, p.full_name].filter(Boolean).join(' '),
    initials: initials(p.full_name),
    faculty: p.Faculty?.name ?? '',
    email: p.contact_email ?? '',
  }
}

type CompanyExtra = {
  short_name?: string
  legal_name?: string
  capabilities?: { label: string; items: string[] }[]
  directions?: CompanyDirection[]
}

/** Frontend dùng id TÀI KHOẢN của doanh nghiệp (owner_id) làm Company.id, giống session.userId */
export function toCompany(c: CompanyRow): Company {
  const extra = (c.extra && typeof c.extra === 'object' ? c.extra : {}) as CompanyExtra
  return {
    id: c.owner_id,
    name: c.name,
    shortName: extra.short_name || initials(c.name).slice(0, 3),
    legalName: extra.legal_name || c.name,
    tagline: c.short_description ?? '',
    email: c.contact_email,
    phone: c.phone ?? '',
    website: c.website ?? '',
    about: paragraphs(c.description),
    capabilities: extra.capabilities ?? [],
    directions: extra.directions ?? [],
    representative: {
      name: c.representative_name ?? '',
      email: c.representative_email ?? '',
      phone: c.representative_phone ?? '',
      website: c.representative_website ?? '',
    },
    partnerSince: String(c.partner_since_year ?? c.created_at.slice(0, 4)),
    logoUrl: c.logo_url ?? undefined,
  }
}

/** Nhóm: thành viên đang hoạt động + lời mời còn hạn. inviteCode chỉ trưởng nhóm đọc được (RPC get_team_join_code). */
export function toGroup(t: TeamRow, inviteCode = ''): Group {
  const now = Date.now()
  return {
    id: t.id,
    name: t.name,
    description: t.description ?? '',
    type: t.team_type ?? 'Nhóm sinh viên',
    members: t.TeamMember.filter((m) => m.membership_status === 'active')
      .sort((a, b) => (a.member_role === b.member_role ? 0 : a.member_role === 'leader' ? -1 : 1))
      .map((m) => ({ studentId: m.profile_id, role: m.member_role, joinedAt: dateVN(m.joined_at ?? t.created_at) })),
    invites: t.TeamMember.filter(
      (m) => m.membership_status === 'invited' && (!m.expires_at || new Date(m.expires_at).getTime() > now),
    ).map((m) => ({
      studentId: m.profile_id,
      invitedBy: m.invited_by ?? '',
      sentAt: dateVN(m.invited_at ?? t.created_at),
    })),
    inviteCode,
    createdAt: dateVN(t.created_at),
  }
}
