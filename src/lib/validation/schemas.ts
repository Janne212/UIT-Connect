import { z } from 'zod';
import { COLLABORATION_TYPES } from '@/lib/constants';
import { todayVN } from '@/lib/time';

// Mỗi schema phản chiếu CHECK của supabase/migrations/20261130000001_schema_v1_1_tables.sql và các migration
// giai đoạn 2 (20261207*).
// Đổi CHECK trong DB (bằng migration mới) thì phải sửa ở đây. Database vẫn là chốt chặn cuối.

// ô trống ('' từ FormData) -> undefined để .optional() hoạt động
const blank = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optionalText = (max: number, label: string) =>
  z.preprocess(blank, z.string().trim().max(max, `${label} tối đa ${max} ký tự`).optional());
const httpUrl = (label: string) =>
  z.string().trim().regex(/^https?:\/\//i, `${label} phải bắt đầu bằng http:// hoặc https://`).max(2000);
const optionalHttpUrl = (label: string) => z.preprocess(blank, httpUrl(label).optional());
const emailField = (label: string) => z.email(`${label} không hợp lệ`).trim().max(254);
const optionalEmail = (label: string) => z.preprocess(blank, emailField(label).optional());
const optionalUuid = z.preprocess(blank, z.uuid('Mã không hợp lệ').optional());
const optionalDate = z.preprocess(blank, z.iso.date('Ngày không hợp lệ').optional());
const optionalInt = (min: number, max: number, label: string) =>
  z.preprocess(blank, z.coerce.number(`${label} phải là số`).int(`${label} phải là số nguyên`)
    .min(min, `${label} từ ${min} đến ${max}`).max(max, `${label} từ ${min} đến ${max}`).optional());
const tagIds = z.array(z.coerce.number().int().positive()).max(20, 'Tối đa 20 nhãn').default([]);

// Ô nhiều dòng -> danh sách mục nội dung; mỗi dòng "Tiêu đề | mô tả" (mô tả không bắt buộc)
const lines = (v: unknown) =>
  typeof v === 'string' ? v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean) : v;
const contentItem = z.object({
  title: z.string().trim().min(1).max(200, 'Mỗi mục tối đa 200 ký tự'),
  description: z.string().trim().max(1000, 'Mô tả mỗi mục tối đa 1000 ký tự').optional(),
});
const contentLines = z.preprocess((v) => {
  const arr = lines(v);
  if (!Array.isArray(arr)) return arr;
  return arr.map((l) => {
    if (typeof l !== 'string') return l;
    const [title, ...rest] = l.split('|');
    return { title: title.trim(), description: rest.join('|').trim() || undefined };
  });
}, z.array(contentItem).max(20, 'Tối đa 20 mục').default([]));

// Kết quả nổi bật (FLOW mục 9: chữ tự do, mỗi dòng một ý). Dòng dạng "92% | Độ chính xác | mô tả" vẫn được hiểu là
// ô số liệu (giá trị + nhãn) như dữ liệu mẫu; dòng không có "|" là một ý chữ tự do (migration 20261207000008).
const highlightLines = z.preprocess((v) => {
  const arr = lines(v);
  if (!Array.isArray(arr)) return arr;
  return arr.map((l) => {
    if (typeof l !== 'string') return l;
    const parts = l.split('|').map((s) => s.trim());
    if (parts.length < 2) return { title: l };
    const [metric, title, ...rest] = parts;
    return { metric_value: metric || undefined, title, description: rest.join(' | ') || undefined };
  });
}, z.array(contentItem.extend({
  metric_value: z.string().trim().min(1).max(30, 'Chỉ số tối đa 30 ký tự').optional(),
})).max(20).default([]));

// "Nhãn | https://…" hoặc chỉ "https://…" -> links jsonb [{type,label,url}], tối đa 10
const linkLines = z.preprocess((v) => {
  const arr = lines(v);
  if (!Array.isArray(arr)) return arr;
  return arr.map((l) => {
    if (typeof l !== 'string') return l;
    const parts = l.split('|').map((s) => s.trim());
    const url = parts.pop() ?? '';
    const label = parts.join(' | ') || url.replace(/^https?:\/\//, '').split('/')[0];
    const type = /github\.com/i.test(url) ? 'github' : /drive\.google|docs\.google/i.test(url) ? 'drive' : 'link';
    return { type, label, url };
  });
}, z.array(z.object({ type: z.string(), label: z.string().max(100), url: httpUrl('Liên kết') })).max(10, 'Tối đa 10 liên kết').default([]));

// ---------------------------------------------------------------- Tài khoản
// C-01: độ dài mật khẩu chỉ kiểm tra lúc đăng ký / đổi mật khẩu; đăng nhập chỉ bắt buộc nhập
export const loginSchema = z.object({
  email: emailField('Email'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});
export const PASSWORD_MIN = 8;
const passwordField = z.string().min(PASSWORD_MIN, `Mật khẩu tối thiểu ${PASSWORD_MIN} ký tự`).max(72, 'Mật khẩu tối đa 72 ký tự');

const phone40 = optionalText(40, 'Số điện thoại');
export const companySchema = z.object({
  name: z.string().trim().min(2, 'Tên doanh nghiệp từ 2 đến 200 ký tự').max(200, 'Tên doanh nghiệp từ 2 đến 200 ký tự'),
  short_description: optionalText(200, 'Mô tả ngắn'),
  contact_email: emailField('Email liên hệ'),
  phone: phone40,
  website: optionalHttpUrl('Website'),
  description: optionalText(5000, 'Giới thiệu doanh nghiệp'),
  logo_url: optionalHttpUrl('Logo'),
  partner_since_year: optionalInt(1990, 2100, 'Năm hợp tác'),
  representative_name: z.preprocess(blank, z.string().trim().min(2, 'Tên đại diện từ 2 đến 150 ký tự').max(150).optional()),
  representative_title: optionalText(150, 'Chức vụ đại diện'),
  representative_email: optionalEmail('Email đại diện'),
  representative_phone: phone40,
  representative_website: optionalHttpUrl('Website đại diện'),
  // Company.extra (migration 20261207000007): tên viết tắt, tên pháp lý, năng lực, định hướng hợp tác
  extra: z.object({
    short_name: optionalText(20, 'Tên viết tắt'),
    legal_name: optionalText(250, 'Tên pháp lý'),
    capabilities: z.array(z.object({
      label: z.string().trim().min(1).max(100),
      items: z.array(z.string().trim().min(1).max(200)).max(30),
    })).max(20).optional(),
    directions: z.array(z.object({
      label: z.string().trim().max(60),
      title: z.string().trim().min(1).max(200),
      description: z.string().trim().max(2000),
    })).max(20).optional(),
  }).optional(),
}).superRefine((v, ctx) => {
  // ck_company_rep: có thông tin đại diện thì phải có tên đại diện
  if (!v.representative_name && (v.representative_title || v.representative_email || v.representative_phone || v.representative_website))
    ctx.addIssue({ code: 'custom', path: ['representative_name'], message: 'Nhập tên người đại diện' });
});

// Đăng ký: metadata gửi cho trigger handle_new_user của schema logic
const registerBase = {
  full_name: z.string().trim().min(1, 'Họ tên không được trống').max(120, 'Họ tên tối đa 120 ký tự'),
  email: emailField('Email'),
  password: passwordField,
  phone: z.preprocess(blank, z.string().trim().regex(/^\+?[0-9 .()-]{8,20}$/, 'Số điện thoại 8-20 ký tự số').optional()),
  accepted_terms: z.preprocess((v) => v === 'on' || v === 'true' || v === true,
    z.literal(true, 'Bạn cần đồng ý điều khoản sử dụng và chính sách bảo mật')),
};
export const registerSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('student'),
    ...registerBase,
    faculty_code: optionalText(20, 'Khoa'),
    // L-09: bắt buộc chọn ngành; database tự gán khoa theo ngành (trg_profile_major)
    major: z.string('Vui lòng chọn ngành').trim().min(1, 'Vui lòng chọn ngành').max(120),
    cohort: optionalText(20, 'Khóa'),
  }),
  z.object({
    role: z.literal('company'),
    ...registerBase,
    // có tên doanh nghiệp thì trigger tạo luôn hồ sơ "Company"; để trống thì điền sau ở trang Hồ sơ doanh nghiệp
    company_name: z.preprocess(blank, z.string().trim().min(2, 'Tên doanh nghiệp từ 2 đến 200 ký tự').max(200).optional()),
    website: optionalHttpUrl('Website'),
  }),
], { error: 'Hãy chọn loại tài khoản Sinh viên hoặc Doanh nghiệp' });

// L-14: hoàn tất đăng ký sau khi đăng nhập lần đầu bằng Google / Apple (không có email, mật khẩu). Khóa = khóa của RPC
// complete_signup. DN: full_name là họ tên người đại diện (L-08).
export const completeSignupSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('student'),
    full_name: registerBase.full_name,
    phone: registerBase.phone,
    accepted_terms: registerBase.accepted_terms,
    major: z.string('Vui lòng chọn ngành').trim().min(1, 'Vui lòng chọn ngành').max(120),
    cohort: optionalText(20, 'Khóa'),
  }),
  z.object({
    role: z.literal('company'),
    full_name: registerBase.full_name,
    phone: registerBase.phone,
    accepted_terms: registerBase.accepted_terms,
    company_name: z.string('Vui lòng nhập tên doanh nghiệp').trim().min(2, 'Tên doanh nghiệp từ 2 đến 200 ký tự').max(200),
    website: optionalHttpUrl('Website'),
  }),
], { error: 'Hãy chọn loại tài khoản Sinh viên hoặc Doanh nghiệp' });

export const forgotPasswordSchema = z.object({ email: emailField('Email') });
export const resetPasswordSchema = z
  .object({ password: passwordField, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'Mật khẩu nhập lại không khớp', path: ['confirm'] });

// U-88: trang Bảo mật và riêng tư. Đổi mật khẩu / email phải nhập lại mật khẩu hiện tại (tài khoản Google / Apple
// chưa đặt mật khẩu thì đổi email không cần, xem changeEmailAction)
export const changePasswordSchema = z
  .object({ current: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'), password: passwordField, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'Mật khẩu nhập lại không khớp', path: ['confirm'] })
  .refine((v) => v.password !== v.current, { message: 'Mật khẩu mới phải khác mật khẩu hiện tại', path: ['password'] });
export const changeEmailSchema = z.object({ email: emailField('Email mới'), current: z.string().max(72) });

export const profileSchema = z.object({
  full_name: z.string().trim().min(1, 'Họ tên không được trống').max(120, 'Họ tên tối đa 120 ký tự'),
  avatar_url: optionalHttpUrl('Ảnh đại diện'),
  headline: optionalText(160, 'Mô tả ngắn'),
  bio: optionalText(2000, 'Giới thiệu'),
  faculty_id: optionalInt(1, 1000, 'Khoa'),
  major: optionalText(120, 'Chuyên ngành'),
  cohort: optionalText(20, 'Khóa'),
  academic_title: optionalText(30, 'Học hàm/học vị'),
  contact_email: optionalEmail('Email liên hệ'),
  phone: z.preprocess(blank, z.string().trim().regex(/^\+?[0-9 .()-]{8,20}$/, 'Số điện thoại 8-20 ký tự số').optional()),
  github_url: optionalHttpUrl('GitHub'),
  portfolio_url: optionalHttpUrl('Portfolio'),
});

// T-04: hồ sơ sinh viên + kỹ năng + kinh nghiệm + thành tích (RPC save_student_profile, một giao dịch)
export const studentProfileSchema = z.object({
  profile: profileSchema.omit({ academic_title: true }).partial({ full_name: true }).optional(),
  skills: z.array(z.object({
    group: z.enum(['languages', 'tools', 'foreign']),
    name: z.string().trim().min(1, 'Tên kỹ năng không được trống').max(60, 'Tên kỹ năng tối đa 60 ký tự'),
    level: optionalText(40, 'Trình độ'),
  })).max(60, 'Tối đa 60 kỹ năng').optional(),
  experiences: z.array(z.object({
    id: optionalUuid,
    title: z.string().trim().min(1, 'Nhập tên hoạt động').max(200),
    organization: optionalText(200, 'Tổ chức'),
    description: optionalText(2000, 'Mô tả'),
    started_on: z.iso.date('Ngày bắt đầu không hợp lệ'),
    ended_on: optionalDate,
  })).max(30, 'Tối đa 30 kinh nghiệm').optional(),
  achievements: z.array(z.object({
    id: optionalUuid,
    title: z.string().trim().min(1, 'Nhập tên thành tích').max(200),
    year: z.coerce.number('Năm phải là số').int().min(1990, 'Năm không hợp lệ').max(2100, 'Năm không hợp lệ'),
    description: optionalText(2000, 'Mô tả'),
  })).max(30, 'Tối đa 30 thành tích').optional(),
});

// ---------------------------------------------------------------- Nhóm
export const teamSchema = z.object({
  name: z.string().trim().min(2, 'Tên nhóm từ 2 đến 100 ký tự').max(100, 'Tên nhóm từ 2 đến 100 ký tự'),
  description: optionalText(3000, 'Mô tả nhóm'),
  team_type: optionalText(60, 'Loại nhóm'),
});
export const teamMemberRefSchema = z.object({ teamId: z.uuid(), profileId: z.uuid('Hãy chọn sinh viên') });
export const joinCodeSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/, 'Mã tham gia gồm 6-40 ký tự chữ, số hoặc dấu gạch ngang'),
});
export const teamInvitationSchema = z.object({ teamId: z.uuid(), decision: z.enum(['accept', 'decline']) });

// ---------------------------------------------------------------- Bài đăng (chung)
const postBase = {
  title: z.string().trim().min(3, 'Tiêu đề từ 3 đến 250 ký tự').max(250, 'Tiêu đề từ 3 đến 250 ký tự'),
  summary: z.string().trim().min(10, 'Mô tả tóm tắt từ 10 đến 1000 ký tự').max(1000, 'Mô tả tóm tắt từ 10 đến 1000 ký tự'),
  description: z.string().trim().min(30, 'Mô tả chi tiết tối thiểu 30 ký tự').max(20000),
  tag_ids: tagIds,
};

// { fields: [tên lĩnh vực], techs: [tên kỹ năng / công nghệ] } — tối đa 20 nhãn mỗi nhóm
const tagNames = z.object({
  fields: z.array(z.string().trim().min(1).max(60)).max(20, 'Tối đa 20 lĩnh vực').default([]),
  techs: z.array(z.string().trim().min(1).max(60)).max(20, 'Tối đa 20 công nghệ / kỹ năng').default([]),
}).optional();

// L-28: trường bắt buộc giống form đăng bài (database kiểm tra lại khi bài vào lượt duyệt: app.assert_post_complete).
// Gắn nhãn bằng id (tag_ids, bộ test / lớp cũ) thì loại nhãn chỉ database biết: để database kiểm tra.
function requireTags(v: { tag_ids: number[]; tag_names?: { fields: string[]; techs: string[] } }, ctx: z.RefinementCtx, techLabel: string) {
  if (v.tag_ids.length) return;
  if (!v.tag_names?.fields.length) ctx.addIssue({ code: 'custom', path: ['tag_names', 'fields'], message: 'Hãy chọn lĩnh vực' });
  if (!v.tag_names?.techs.length) ctx.addIssue({ code: 'custom', path: ['tag_names', 'techs'], message: `Hãy chọn ít nhất một ${techLabel}` });
}

// ---------------------------------------------------------------- Project / product / paper
// L-18: tác giả = cả nhóm (không còn member_ids). L-26: GVHD gắn được cho mọi loại (không chỉ project).
// U-03: không gửi team_id = sản phẩm cá nhân (tác giả = người đăng).
export const portfolioItemSchema = z
  .object({
    ...postBase,
    post_type: z.enum(['project', 'product', 'paper'], 'Hãy chọn loại nội dung'),
    team_id: optionalUuid,
    parent_id: optionalUuid,
    project_form: z.preprocess(blank, z.enum(['graduation_project', 'course_project', 'research_project', 'other']).optional()),
    cover_image_url: optionalHttpUrl('Ảnh bìa'),
    started_on: optionalDate,
    finished_on: optionalDate,
    paper_application: optionalText(3000, 'Ứng dụng thực tiễn'),
    advisor_id: optionalUuid,
    links: linkLines,
    highlights: highlightLines,
    // nhãn theo TÊN (frontend chọn lĩnh vực / công nghệ bằng tên): RPC tìm hoặc tạo nhãn (app.ensure_tag)
    tag_names: tagNames,
    // L-02: sửa bài bị từ chối / hết hạn rồi "Lưu và gửi lại" trong cùng giao dịch
    resubmit: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.post_type === 'project' && v.parent_id)
      ctx.addIssue({ code: 'custom', path: ['parent_id'], message: 'Project không có project cha' });
    if (v.parent_id && !v.team_id)
      ctx.addIssue({ code: 'custom', path: ['parent_id'], message: 'Sản phẩm cá nhân không gắn với project của nhóm' });
    if (v.paper_application && v.post_type !== 'paper')
      ctx.addIssue({ code: 'custom', path: ['paper_application'], message: 'Ứng dụng thực tiễn chỉ dành cho paper' });
    if (v.project_form && v.post_type !== 'project')
      ctx.addIssue({ code: 'custom', path: ['project_form'], message: 'Hình thức chỉ dành cho project' });
    if (v.started_on && v.finished_on && v.finished_on < v.started_on)
      ctx.addIssue({ code: 'custom', path: ['finished_on'], message: 'Ngày kết thúc không được trước ngày bắt đầu' });
    requireTags(v, ctx, 'công nghệ sử dụng');
    if (!v.highlights.length) ctx.addIssue({ code: 'custom', path: ['highlights'], message: 'Hãy nhập kết quả nổi bật' });
  });

// ---------------------------------------------------------------- Bài toán doanh nghiệp
export const problemSchema = z
  .object({
    ...postBase,
    collaboration_type: z.enum(COLLABORATION_TYPES, 'Hãy chọn hình thức hợp tác'),
    deadline_on: z.iso.date('Hãy chọn thời hạn'),
    team_size_min: optionalInt(1, 50, 'Quy mô nhóm tối thiểu'),
    team_size_max: optionalInt(1, 50, 'Quy mô nhóm tối đa'),
    funding_amount_vnd: z.preprocess(blank, z.coerce.number('Kinh phí phải là số').int().min(0, 'Kinh phí không âm').optional()),
    estimated_duration_days: optionalInt(1, 730, 'Ước lượng thời gian'),
    extra: z.object({
      background: optionalText(5000, 'Bối cảnh'),
      constraints: optionalText(5000, 'Ràng buộc kỹ thuật'),
    }).default({}),
    requirements: contentLines,
    deliverables: contentLines,
    benefits: contentLines,
    tag_names: tagNames,
    resubmit: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    // B-09 / L-27: "hôm nay" theo giờ Việt Nam, giống app.today_vn() của database; hạn hợp lệ từ hôm nay trở đi
    if (v.deadline_on < todayVN()) ctx.addIssue({ code: 'custom', path: ['deadline_on'], message: 'Thời hạn phải từ hôm nay trở đi' });
    const min = v.team_size_min ?? 3;
    const max = v.team_size_max ?? 5;
    if (min > max) ctx.addIssue({ code: 'custom', path: ['team_size_max'], message: 'Quy mô tối đa phải ≥ tối thiểu' });
    requireTags(v, ctx, 'kỹ năng mong muốn');
    if (!v.benefits.length) ctx.addIssue({ code: 'custom', path: ['benefits'], message: 'Hãy nhập quyền lợi' });
    if (!v.deliverables.length) ctx.addIssue({ code: 'custom', path: ['deliverables'], message: 'Hãy nhập kết quả mong đợi' });
  });

export const postRefSchema = z.object({ id: z.uuid() });

// ---------------------------------------------------------------- Kiểm duyệt
export const reviewSchema = z
  .object({
    postId: z.uuid(),
    decision: z.enum(['approve', 'reject'], 'Hãy chọn Duyệt hoặc Từ chối'),
    reasonOptionId: z.preprocess(blank, z.coerce.number().int().positive().optional()),
    reasonNote: optionalText(2000, 'Ghi chú'),
    allowResubmit: z.preprocess((v) => v === 'on' || v === 'true' || v === true, z.boolean()),
  })
  .superRefine((v, ctx) => {
    if (v.decision === 'reject' && !v.reasonOptionId)
      ctx.addIssue({ code: 'custom', path: ['reasonOptionId'], message: 'Hãy chọn lý do từ chối' });
    if (v.decision === 'reject' && !v.reasonNote)
      ctx.addIssue({ code: 'custom', path: ['reasonNote'], message: 'Hãy ghi chú lý do từ chối' });
  });

// ---------------------------------------------------------------- Kết nối
// Bài toán: sinh viên gửi (cá nhân / trưởng nhóm đại diện nhóm, L-03) hoặc doanh nghiệp mời.
// L-15: doanh nghiệp kết nối thẳng tới sản phẩm -> không có problemId, có itemId; bên nhận là nhóm sở hữu sản phẩm.
export const createConnectionSchema = z
  .object({
    problemId: optionalUuid,
    applicantType: z.enum(['team', 'individual'], 'Hãy chọn kết nối theo nhóm hoặc cá nhân').default('team'),
    teamId: optionalUuid,
    applicantId: optionalUuid,
    itemId: optionalUuid,
    message: optionalText(3000, 'Thư ngỏ'),
    contextGoal: optionalText(5000, 'Bối cảnh & mục tiêu hợp tác'),
    technicalProposal: optionalText(5000, 'Đề xuất kỹ thuật'),
    resourcesSupport: optionalText(3000, 'Tài nguyên & hỗ trợ'),
    ttlDays: z.coerce.number('Hãy chọn thời hạn phản hồi').int().positive('Hãy chọn thời hạn phản hồi'),
    attachmentUrl: optionalHttpUrl('Liên kết đề xuất'),
  })
  .superRefine((v, ctx) => {
    if (!v.problemId && !v.itemId) ctx.addIssue({ code: 'custom', path: ['problemId'], message: 'Hãy chọn bài toán hoặc sản phẩm' });
    // C-05 (UC2): lời mời của doanh nghiệp gắn bài toán + sản phẩm -> bên nhận do trigger lấy theo sản phẩm, không cần teamId
    if (v.problemId && !v.itemId && v.applicantType === 'team' && !v.teamId) ctx.addIssue({ code: 'custom', path: ['teamId'], message: 'Hãy chọn nhóm' });
    if (!v.problemId && (v.message?.length ?? 0) < 10)
      ctx.addIssue({ code: 'custom', path: ['message'], message: 'Thư ngỏ gửi nhóm cần tối thiểu 10 ký tự' });
  });

// L-06: sửa nội dung yêu cầu đang chờ rồi gửi lại (bên gửi)
export const updateConnectionRequestSchema = z.object({
  id: z.uuid('Yêu cầu không hợp lệ'),
  message: optionalText(3000, 'Thư ngỏ'),
  contextGoal: optionalText(5000, 'Bối cảnh & mục tiêu hợp tác'),
  technicalProposal: optionalText(5000, 'Đề xuất kỹ thuật'),
  resourcesSupport: optionalText(3000, 'Tài nguyên & hỗ trợ'),
});

const reasonFields = {
  reasonOptionId: z.preprocess(blank, z.coerce.number().int().positive().optional()),
  reasonNote: optionalText(2000, 'Ghi chú lý do'),
};
const requireReason = (what: string) => (v: { reasonOptionId?: number; reasonNote?: string }, ctx: z.RefinementCtx) => {
  if (!v.reasonOptionId) ctx.addIssue({ code: 'custom', path: ['reasonOptionId'], message: `Hãy chọn lý do ${what}` });
  if (!v.reasonNote) ctx.addIssue({ code: 'custom', path: ['reasonNote'], message: 'Hãy ghi chú lý do' });
};

export const respondConnectionSchema = z
  .object({
    id: z.uuid('Yêu cầu không hợp lệ'), decision: z.enum(['accept', 'reject'], 'Hãy chọn Đồng ý hoặc Từ chối'), ...reasonFields,
    // UC3: thông tin nhóm gửi kèm khi đồng ý lời mời của doanh nghiệp (ConnectionRequest.team_info)
    teamInfo: optionalText(5000, 'Thông tin nhóm'),
  })
  .superRefine((v, ctx) => { if (v.decision === 'reject') requireReason('từ chối')(v, ctx); });

// UC1–UC3 (C-06): email gửi kèm thao tác kết nối (bảng ConnectionMail, ck_cm_body, ck_cm_recipients)
export const connectionMailSchema = z.object({
  mailBody: z.string('Hãy nhập nội dung email').trim()
    .min(10, 'Nội dung email cần tối thiểu 10 ký tự').max(3000, 'Nội dung email tối đa 3000 ký tự'),
  recipientIds: z.array(z.uuid('Người nhận email không hợp lệ'), 'Hãy chọn người nhận email')
    .min(1, 'Hãy chọn ít nhất một người nhận email').max(50, 'Tối đa 50 người nhận email'),
});

// UC1: mô tả cơ bản ý tưởng triển khai (lưu vào Đề xuất kỹ thuật)
export const connectionIdeaSchema = z.object({
  idea: z.string('Hãy mô tả ý tưởng triển khai').trim()
    .min(20, 'Mô tả ý tưởng triển khai cần tối thiểu 20 ký tự').max(5000, 'Mô tả ý tưởng triển khai tối đa 5000 ký tự'),
});

// L-04: doanh nghiệp phê duyệt / từ chối proposal (giai đoạn 1); từ chối bắt buộc lý do
export const proposalDecisionSchema = z
  .object({ id: z.uuid('Kết nối không hợp lệ'), decision: z.enum(['approve', 'reject'], 'Hãy chọn Phê duyệt hoặc Từ chối'), ...reasonFields })
  .superRefine((v, ctx) => { if (v.decision === 'reject') requireReason('từ chối')(v, ctx); });

// L-04: phía sinh viên báo cáo mốc kế tiếp (25/50/75/100%); đủ mốc thì "hoàn tất giai đoạn thực hiện"
export const connectionRefSchema = z.object({ id: z.uuid('Kết nối không hợp lệ') });

// L-04: doanh nghiệp ghi giải ngân theo mốc (tổng <= kinh phí của bài toán; kết nối theo sản phẩm không ghi)
export const disbursementSchema = z.object({
  milestoneId: z.uuid(),
  connectionId: z.uuid(),
  disbursementVnd: z.preprocess(blank, z.coerce.number('Số tiền phải là số').int().min(0, 'Số tiền không âm').optional()),
});

// L-05: hoàn thành bắt buộc chấm sao 1–5; tên sản phẩm bàn giao không bắt buộc. L-16: hủy bắt buộc lý do (+ biên bản,
// database kiểm tra Attachment loại termination_agreement).
export const endConnectionSchema = z
  .object({
    id: z.uuid('Kết nối không hợp lệ'),
    outcome: z.enum(['completed', 'cancelled'], 'Hãy chọn Hoàn thành hoặc Dừng'),
    ...reasonFields,
    rating: z.preprocess(blank, z.coerce.number('Điểm đánh giá phải là số').int().min(1, 'Điểm đánh giá từ 1 đến 5 sao').max(5, 'Điểm đánh giá từ 1 đến 5 sao').optional()),
    comment: optionalText(2000, 'Nhận xét'),
    deliverableName: optionalText(200, 'Tên sản phẩm bàn giao'),
    outcomeSummary: optionalText(3000, 'Kết quả đạt được'),
    deliverableUrl: optionalHttpUrl('Liên kết bàn giao'),
  })
  .superRefine((v, ctx) => {
    if (v.outcome === 'cancelled') requireReason('hủy')(v, ctx);
    if (v.outcome === 'completed' && !v.rating) ctx.addIssue({ code: 'custom', path: ['rating'], message: 'Hãy chấm điểm đánh giá (1-5 sao)' });
  });

// B-08: giảng viên / admin xử lý báo cáo spam
export const spamResolveSchema = z.object({
  id: z.uuid('Báo cáo không hợp lệ'),
  status: z.enum(['dismissed', 'confirmed'], 'Hãy chọn Không phải spam hoặc Xác nhận spam'),
  note: optionalText(2000, 'Ghi chú'),
});

export const attachmentRecordSchema = z.object({
  target: z.enum(['post', 'connection']),
  targetId: z.uuid(),
  kind: z.enum(['post_file', 'proposal', 'deliverable', 'termination_agreement', 'handover_photo']),
  storagePath: z.string().min(40).max(400),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().regex(/^[a-z]+\/[a-z0-9.+-]+$/, 'Định dạng tệp không hợp lệ'),
  sizeBytes: z.coerce.number().int().min(1, 'Tệp rỗng').max(100 * 1024 * 1024),
  label: z.string().trim().max(150).optional(),
  isPublic: z.boolean().default(false),
});

// ---------------------------------------------------------------- Tìm kiếm
export const searchParamsSchema = z.object({
  q: z.preprocess(blank, z.string().max(200).optional()),
  type: z.preprocess(blank, z.enum(['project', 'product', 'paper']).optional()),
  tag: z.preprocess((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]), z.array(z.coerce.number().int().positive()).max(20)),
  page: z.preprocess(blank, z.coerce.number().int().min(1).max(1000).default(1)),
});
