-- =====================================================================================
-- UIT CONNECT — schema_v1_1_tables.sql   (PostgreSQL 15+ / Supabase, chạy trên DB TRỐNG)
-- Phạm vi : enum + bảng + ràng buộc + index + dữ liệu khởi tạo của schema v1.1 (25 bảng).
-- Quy ước : bảng TableName (PascalCase, số ít, đặt trong "…" khi viết SQL thô);
--           cột attribute_name (snake_case); enum PascalCase, giá trị snake_case;
--           ràng buộc: pk_/fk_/uq_/ck_ ; index: ix_ / uq_.
--
-- THAY ĐỔI SO VỚI v1 (33 -> 25 bảng)
--   Gom bảng : ProblemContentItem + ItemHighlight -> PostContentItem
--              PostAttachment + ConnectionAttachment -> Attachment
--              CompanyRepresentative -> cột representative_* của Company
--              TeamInvitation -> TeamMember (membership_status + cột lời mời)
--              ProfileContact, UserConsent -> cột của Profile
--              ItemLink -> PortfolioItem.links (jsonb)
--              StatusHistory -> bỏ (dùng audit ở tầng hạ tầng: supa_audit / pgaudit)
--   Sửa luật : product/paper tồn tại độc lập hoặc thuộc 1 project (PortfolioItem.parent_id tùy chọn)
--              ConnectionStatus + 'withdrawn' (nhóm/doanh nghiệp rút yêu cầu khi còn pending)
--              Mốc tiến độ mặc định 50/75/100; doanh nghiệp là bên xác nhận hoàn tất mốc
--              Tệp đính kèm đa dạng: danh sách MIME nằm ở SystemSetting, không hard-code trong CHECK
--              Hạn duyệt / hạn phản hồi đọc từ SystemSetting qua app.setting_int()
--   Đổi tên  : key->setting_key, Tag.kind->tag_kind, ReasonOption.context->reason_context,
--              BusinessProblem.deadline_at->deadline_on
--
-- KHÔNG gồm: trigger / RLS / cron (xem danh sách cần viết ở cuối file).
-- [XÁC NHẬN] = giá trị suy ra từ UI, cần chốt với nghiệp vụ.
-- =====================================================================================

-- ---------------------------------------------------------------- 0. SCHEMA & TIỆN ÍCH
create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;
create schema if not exists app;

create or replace function app.f_unaccent(t text) returns text
language sql immutable parallel safe strict
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, t) $$;

-- ---------------------------------------------------------------- 1. ENUM
create type public."UserRole"           as enum ('student','company','lecturer','admin');
create type public."PostType"           as enum ('business_problem','project','product','paper');
create type public."PostReviewStatus"   as enum ('pending_review','approved','rejected','expired');
create type public."SolveStatus"        as enum ('open','in_progress','solved');
create type public."CollaborationType"  as enum ('research_funded','research_unfunded','internship','other');       -- [XÁC NHẬN]
create type public."ProjectForm"        as enum ('graduation_project','course_project','research_project','other'); -- [XÁC NHẬN]
create type public."RequestDirection"   as enum ('team_to_company','company_to_team');
create type public."ApplicantType"      as enum ('team','individual');
create type public."ConnectionStatus"   as enum ('pending','expired','rejected','withdrawn','in_progress','cancelled','completed');
create type public."TeamRole"           as enum ('leader','member');
create type public."TeamMembershipStatus" as enum ('invited','active','declined','revoked','expired','left');
create type public."TagKind"            as enum ('field','skill','programming_language','technology','foreign_language','solution','industry');
create type public."ContentItemKind"    as enum ('requirement','deliverable','benefit','highlight');
create type public."ReasonContext"      as enum ('post_rejection','connection_rejection','connection_cancellation');
create type public."AttachmentKind"     as enum ('post_file','proposal','deliverable','termination_agreement','handover_photo');
create type public."ParticipantRole"    as enum ('member','advisor','company_rep');
create type public."MilestoneStatus"    as enum ('pending','completed');
create type public."ReviewerSide"       as enum ('company','team');
create type public."EmailStatus"        as enum ('not_required','pending','sent','failed');
create type public."NotificationCategory" as enum ('review','connection','team','system');
create type public."NotificationType"   as enum (
  'review_submitted','review_resubmitted','review_approved','review_rejected','review_expired',
  'connection_received','connection_accepted','connection_rejected','connection_expired',
  'connection_withdrawn','connection_cancelled','connection_completed','connection_progress',
  'connection_overdue_reminder','problem_deadline_approaching',
  'team_invitation_received','team_invitation_accepted','team_member_joined',
  'system');

-- type -> category (tab "Duyệt bài / Kết nối / Nhóm / Hệ thống" ở màn Thông báo)
create or replace function app.notification_category(t public."NotificationType")
returns public."NotificationCategory"
language sql immutable parallel safe
as $$ select (case
        when t::text like 'review\_%'     then 'review'
        when t::text like 'connection\_%' or t::text = 'problem_deadline_approaching' then 'connection'
        when t::text like 'team\_%'       then 'team'
        else 'system' end)::public."NotificationCategory" $$;

-- ---------------------------------------------------------------- 2. BẢNG
-- ===== 2.1 Khoa, tài khoản, cấu hình
create table public."Faculty" (
  id          integer generated always as identity primary key,
  code        text not null unique check (code ~ '^[A-Z]{2,6}$'),            -- CS, SE, IS, NC, FCE, FIT, TL
  name        text not null check (char_length(btrim(name)) between 2 and 120),
  description text check (char_length(description) <= 300),
  sort_order  smallint not null default 0,
  is_active   boolean not null default true
);

create table public."Profile" (                      -- 1-1 với auth.users; email đăng nhập chỉ nằm ở auth.users
  id             uuid primary key references auth.users(id) on delete cascade,
  role           public."UserRole" not null default 'student',   -- chỉ đổi qua RPC admin
  full_name      text not null check (char_length(btrim(full_name)) between 1 and 120),
  avatar_url     text,
  headline       text check (char_length(headline) <= 160),      -- "Mô tả ngắn"
  bio            text check (char_length(bio) <= 2000),          -- "Giới thiệu"
  faculty_id     integer references public."Faculty"(id) on delete set null,
  major          text check (char_length(major) <= 120),
  cohort         text check (char_length(cohort) <= 20),         -- "Khóa K2024"
  student_code   text unique check (student_code ~ '^[0-9]{6,12}$'),   -- MSSV, sinh từ email @gm.uit.edu.vn
  academic_title text check (char_length(academic_title) <= 30), -- TS., ThS.
  contact_email  text check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),   -- email hiển thị công khai (màn 12, 13)
  phone          text check (phone ~ '^\+?[0-9 .()-]{8,20}$'),   -- công khai
  github_url     text check (github_url ~* '^https?://'),
  portfolio_url  text check (portfolio_url ~* '^https?://'),
  terms_version_accepted   text,                                 -- phiên bản đã đồng ý (so với SystemSetting)
  privacy_version_accepted text,
  consented_at   timestamptz,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint ck_profile_student_code check (student_code is null or role = 'student'),
  constraint ck_profile_consent check (
    (consented_at is null and terms_version_accepted is null and privacy_version_accepted is null)
    or (consented_at is not null and terms_version_accepted is not null and privacy_version_accepted is not null))
);

create table public."SystemSetting" (
  setting_key text primary key,
  value       jsonb not null,
  description text,
  updated_by  uuid references public."Profile"(id) on delete set null,
  updated_at  timestamptz not null default now()
);

-- đọc tham số số nguyên từ SystemSetting (dùng cho DEFAULT hạn duyệt / hạn phản hồi, thay cho số cứng)
create or replace function app.setting_int(p_key text, p_default integer) returns integer
language sql stable
as $$ select coalesce((select (s.value #>> '{}')::integer from public."SystemSetting" s where s.setting_key = p_key), p_default) $$;

-- ===== 2.2 Nhãn và hồ sơ sinh viên
create table public."Tag" (
  id          integer generated always as identity primary key,
  tag_kind    public."TagKind" not null,
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  slug        text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_active   boolean not null default true,
  created_by  uuid references public."Profile"(id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint uq_tag_kind_slug unique (tag_kind, slug)
);

create table public."ProfileTag" (                   -- kỹ năng sinh viên theo 3 nhóm; ngoại ngữ kèm trình độ
  profile_id  uuid    not null references public."Profile"(id) on delete cascade,
  tag_id      integer not null references public."Tag"(id) on delete restrict,
  level_label text check (char_length(level_label) <= 40),       -- vd 'IELTS 7.0'
  sort_order  smallint not null default 0,
  primary key (profile_id, tag_id)
);

create table public."ProfileExperience" (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references public."Profile"(id) on delete cascade,
  activity_name text not null check (char_length(btrim(activity_name)) between 1 and 150),
  organization  text check (char_length(organization) <= 150),
  description   text check (char_length(description) <= 1000),
  started_on    date not null,                                   -- ngày 1 của tháng
  ended_on      date,                                            -- NULL = "NAY"
  sort_order    smallint not null default 0,
  constraint ck_exp_dates check (ended_on is null or ended_on >= started_on)
);

-- ===== 2.3 Doanh nghiệp
create table public."Company" (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null unique references public."Profile"(id) on delete restrict,  -- 1 tài khoản = 1 doanh nghiệp
  name               text not null check (char_length(btrim(name)) between 2 and 200),          -- tối thiểu 2 ký tự (vd "MoMo")
  short_description  text check (char_length(short_description) <= 200),
  contact_email      text not null check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone              text check (char_length(phone) <= 40),      -- NULLABLE; UI hiển thị "(+84) …"
  website            text check (website ~* '^https?://'),
  description        text check (char_length(description) <= 5000),   -- "Giới thiệu doanh nghiệp"
  logo_url           text,
  partner_since_year smallint check (partner_since_year between 1990 and 2100),   -- "Hợp tác cùng UIT từ 2023"
  representative_name    text check (char_length(btrim(representative_name)) between 2 and 150),  -- "Đại diện kết nối" (gồm học hàm)
  representative_title   text check (char_length(representative_title) <= 150),
  representative_email   text check (representative_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  representative_phone   text check (char_length(representative_phone) <= 40),
  representative_website text check (representative_website ~* '^https?://'),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint ck_company_rep check (
    num_nonnulls(representative_title, representative_email, representative_phone, representative_website) = 0
    or representative_name is not null)
);

create table public."CompanyTag" (                   -- công nghệ chính / giải pháp chuyển đổi số / lĩnh vực dịch vụ
  company_id uuid    not null references public."Company"(id) on delete cascade,
  tag_id     integer not null references public."Tag"(id) on delete restrict,
  primary key (company_id, tag_id)
);

-- ===== 2.4 Nhóm sinh viên
create table public."StudentTeam" (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 2 and 100),
  description text check (char_length(description) <= 3000),
  avatar_url  text,
  join_code   text unique check (join_code ~ '^[A-Z0-9-]{6,40}$'),   -- vd UIT-EDUBOT-98X2; NULL = tắt link tham gia
  created_by  uuid not null references public."Profile"(id) on delete restrict,
  deleted_at  timestamptz,                                           -- xóa mềm: giữ lịch sử kết nối
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public."TeamMember" (                   -- gồm cả lời mời (membership_status = 'invited')
  team_id           uuid not null references public."StudentTeam"(id) on delete cascade,
  profile_id        uuid not null references public."Profile"(id) on delete cascade,
  member_role       public."TeamRole" not null default 'member',
  membership_status public."TeamMembershipStatus" not null default 'active',
  invited_by        uuid references public."Profile"(id) on delete restrict,   -- NULL nếu vào bằng join_code
  invited_at        timestamptz,
  expires_at        timestamptz,                                              -- = invited_at + SystemSetting.team_invite_ttl_days (7)
  responded_at      timestamptz,                                              -- lúc từ chối lời mời
  joined_at         timestamptz,                                              -- RPC/trigger đặt khi chuyển 'active'
  left_at           timestamptz,
  primary key (team_id, profile_id),
  constraint ck_tm_invited  check (membership_status <> 'invited'
                                   or (invited_by is not null and invited_at is not null and expires_at is not null)),
  constraint ck_tm_expires  check (expires_at is null or invited_at is null or expires_at > invited_at),
  constraint ck_tm_joined   check ((membership_status in ('active','left')) = (joined_at is not null)),
  constraint ck_tm_left     check ((membership_status = 'left') = (left_at is not null)),
  constraint ck_tm_declined check (membership_status <> 'declined' or responded_at is not null),
  constraint ck_tm_leader   check (member_role <> 'leader' or membership_status = 'active')   -- trưởng nhóm phải chuyển quyền trước khi rời
);

create table public."ProfileAchievement" (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references public."Profile"(id) on delete cascade,
  team_id       uuid references public."StudentTeam"(id) on delete set null,   -- thành tích của đội (Landing: "Nhóm NetGuard 2026")
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  description   text check (char_length(description) <= 1000),
  achieved_year smallint not null check (achieved_year between 1990 and 2100),
  is_featured   boolean not null default false,                  -- nhân viên chọn hiển thị Landing
  sort_order    smallint not null default 0,
  created_at    timestamptz not null default now()
);

-- ===== 2.5 Danh mục lý do
create table public."ReasonOption" (
  id             integer generated always as identity primary key,
  reason_context public."ReasonContext" not null,
  code           text not null check (code ~ '^[a-z0-9_]+$'),
  label          text not null check (char_length(btrim(label)) between 1 and 200),
  is_other       boolean not null default false,                 -- "Lý do khác"
  sort_order     smallint not null default 0,
  is_active      boolean not null default true,
  constraint uq_reason unique (reason_context, code)
);

-- ===== 2.6 Bài đăng chung (supertype) + bảng con
create sequence public.post_code_seq;

create table public."Post" (
  id                 uuid primary key default gen_random_uuid(),
  post_type          public."PostType" not null,
  post_code          text not null unique default ('P' || lpad(nextval('public.post_code_seq')::text, 6, '0')),
  title              text not null check (char_length(btrim(title)) between 3 and 250),
  summary            text not null check (char_length(btrim(summary)) between 10 and 1000),    -- "Mô tả tóm tắt"
  description        text not null check (char_length(btrim(description)) >= 30),             -- "Mô tả yêu cầu / vấn đề"
  created_by         uuid not null references public."Profile"(id) on delete restrict,
  review_status      public."PostReviewStatus" not null default 'pending_review',   -- bản sao của PostReview mới nhất
  published_at       timestamptz,                         -- lần đầu được duyệt ("Ngày đăng")
  hidden_at          timestamptz,                         -- chủ bài ẩn ("Đã ẩn")
  deleted_at         timestamptz,                         -- xóa mềm
  view_count         bigint not null default 0 check (view_count >= 0),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  search_tsv         tsvector generated always as (
                       to_tsvector('simple', app.f_unaccent(coalesce(title,'') || ' ' || coalesce(summary,'')))
                     ) stored,
  constraint uq_post_id_type unique (id, post_type),
  constraint ck_post_published check (review_status <> 'approved' or published_at is not null)
);

create table public."PostReview" (                   -- mỗi lần gửi duyệt = 1 dòng; hạn duyệt là nguồn duy nhất của SLA
  id               uuid primary key default gen_random_uuid(),
  post_id          uuid not null references public."Post"(id) on delete cascade,
  submission_no    smallint not null check (submission_no >= 1),          -- "LẦN GỬI 01"
  submitted_by     uuid not null references public."Profile"(id) on delete restrict,
  submitted_at     timestamptz not null default now(),
  expires_at       timestamptz not null
                   default (now() + make_interval(days => app.setting_int('review_sla_days', 7))),
  status           public."PostReviewStatus" not null default 'pending_review',
  reviewer_id      uuid references public."Profile"(id) on delete set null,
  decided_at       timestamptz,
  reason_option_id integer references public."ReasonOption"(id) on delete restrict,
  reason_note      text check (char_length(reason_note) <= 2000),
  allow_resubmit   boolean not null default true,                         -- "Cho phép tác giả chỉnh sửa và gửi duyệt lại"
  created_at       timestamptz not null default now(),
  constraint uq_post_review_no unique (post_id, submission_no),
  constraint ck_review_expires check (expires_at > submitted_at),
  constraint ck_review_decided check ((status = 'pending_review') = (decided_at is null)),
  constraint ck_review_reject  check (status <> 'rejected'
                                      or (reason_option_id is not null and nullif(btrim(reason_note), '') is not null))
);

create table public."PostTag" (                      -- nhãn cho mọi loại bài
  post_id    uuid    not null references public."Post"(id) on delete cascade,
  tag_id     integer not null references public."Tag"(id) on delete restrict,
  sort_order smallint not null default 0,              -- 0 = nhãn chính hiển thị đầu thẻ
  primary key (post_id, tag_id)
);

create table public."PostContentItem" (              -- yêu cầu / kết quả bàn giao / quyền lợi (bài toán) + kết quả nổi bật (sản phẩm)
  id            uuid primary key default gen_random_uuid(),
  post_id       uuid not null references public."Post"(id) on delete cascade,
  content_kind  public."ContentItemKind" not null,
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  description   text check (char_length(description) <= 1000),
  metric_value  text check (char_length(btrim(metric_value)) between 1 and 30),   -- '+18%', '63%', '40ms' (chỉ cho highlight)
  sort_order    smallint not null default 0,
  constraint ck_content_metric check ((content_kind = 'highlight') = (metric_value is not null))
);

create table public."PortfolioItem" (                -- project / product / paper (bảng con của Post)
  id                uuid primary key,
  post_type         public."PostType" not null check (post_type in ('project','product','paper')),
  team_id           uuid not null references public."StudentTeam"(id) on delete cascade,
  parent_id         uuid,                                                       -- NULL = đứng riêng; có giá trị = thuộc 1 project của cùng nhóm
  parent_post_type  public."PostType" not null default 'project' check (parent_post_type = 'project'),  -- hằng số: ép cha phải là project
  faculty_id        integer references public."Faculty"(id) on delete set null,  -- gán từ khoa của người tạo
  project_form      public."ProjectForm",                                        -- "HÌNH THỨC Project tốt nghiệp"
  cover_image_url   text,
  started_on        date,
  finished_on       date,
  paper_application text check (char_length(paper_application) <= 3000),
  advisor_id        uuid references public."Profile"(id) on delete set null,
  links             jsonb not null default '[]'::jsonb
                    check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 10),   -- [{"type","label","url"}]
  constraint fk_item_post   foreign key (id, post_type) references public."Post"(id, post_type) on delete cascade,
  constraint uq_item_id_team      unique (id, team_id),
  constraint uq_item_id_team_type unique (id, team_id, post_type),
  constraint fk_item_parent foreign key (parent_id, team_id, parent_post_type)
             references public."PortfolioItem"(id, team_id, post_type) on delete set null (parent_id),  -- cha bị xóa -> con thành độc lập
  constraint ck_item_parent_kind check (post_type <> 'project' or parent_id is null),   -- project không có cha
  constraint ck_item_no_self     check (parent_id is null or parent_id <> id),
  constraint ck_item_paper_app   check (paper_application is null or post_type = 'paper'),
  constraint ck_item_advisor     check (advisor_id is null or post_type = 'project'),
  constraint ck_item_form        check (project_form is null or post_type = 'project'),
  constraint ck_item_dates       check (started_on is null or finished_on is null or finished_on >= started_on)
);

create table public."ItemMember" (                   -- tác giả của từng sản phẩm; chỉ chọn trong thành viên nhóm
  item_id     uuid not null,
  team_id     uuid not null,
  profile_id  uuid not null,
  primary key (item_id, profile_id),
  constraint fk_im_item   foreign key (item_id, team_id)    references public."PortfolioItem"(id, team_id) on delete cascade,
  constraint fk_im_member foreign key (team_id, profile_id) references public."TeamMember"(team_id, profile_id) on delete cascade
);

create table public."BusinessProblem" (              -- bảng con của Post
  id                      uuid primary key,
  post_type               public."PostType" not null default 'business_problem' check (post_type = 'business_problem'),
  company_id              uuid not null references public."Company"(id) on delete cascade,
  collaboration_type      public."CollaborationType" not null,            -- "Hình thức hợp tác *"
  deadline_on             date not null,                                  -- "Thời hạn *" -> "Còn N ngày"
  team_size_min           smallint not null default 3 check (team_size_min >= 1),
  team_size_max           smallint not null default 5 check (team_size_max >= 1),
  funding_amount_vnd      bigint check (funding_amount_vnd >= 0),
  estimated_duration_days integer check (estimated_duration_days between 1 and 730),   -- NULLABLE: form chưa có ô nhập
  solve_status            public."SolveStatus" not null default 'open',  -- đồng bộ từ ConnectionRequest (trigger)
  extra                   jsonb not null default '{}'::jsonb check (jsonb_typeof(extra) = 'object'),
  constraint fk_problem_post foreign key (id, post_type) references public."Post"(id, post_type) on delete cascade,
  constraint ck_team_size check (team_size_min <= team_size_max)
);

-- ===== 2.7 Kết nối
create table public."ConnectionRequest" (
  id                 uuid primary key default gen_random_uuid(),
  problem_id         uuid not null references public."BusinessProblem"(id) on delete restrict,
  applicant_type     public."ApplicantType" not null default 'team',         -- "Kết nối cá nhân / theo nhóm"
  team_id            uuid references public."StudentTeam"(id) on delete restrict,
  applicant_id       uuid references public."Profile"(id) on delete restrict,   -- chỉ khi individual
  item_id            uuid,                                                    -- sản phẩm giới thiệu (tùy chọn)
  direction          public."RequestDirection" not null,
  requested_by       uuid not null references public."Profile"(id) on delete restrict,
  message            text check (char_length(message) <= 3000),
  context_goal       text check (char_length(context_goal) <= 5000),         -- "Bối cảnh & Mục tiêu hợp tác"
  technical_proposal text check (char_length(technical_proposal) <= 5000),   -- "Đề xuất kỹ thuật"
  resources_support  text check (char_length(resources_support) <= 3000),    -- "Tài nguyên & Hỗ trợ"
  status             public."ConnectionStatus" not null default 'pending',
  expires_at         timestamptz not null
                     default (now() + make_interval(days => app.setting_int('connection_default_ttl_days', 7))),
  responded_by       uuid references public."Profile"(id) on delete set null,   -- null = hệ thống
  responded_at       timestamptz,
  reason_option_id   integer references public."ReasonOption"(id) on delete restrict,   -- từ chối / hủy
  reason_note        text check (char_length(reason_note) <= 2000),
  started_at         timestamptz,
  expected_end_at    timestamptz,
  ended_at           timestamptz,
  deliverable_name   text check (char_length(deliverable_name) <= 200),      -- "Tên sản phẩm bàn giao *"
  outcome_summary    text check (char_length(outcome_summary) <= 3000),      -- "Kết quả đạt được"
  is_showcase        boolean not null default false,                         -- hiển thị ở Landing (nhân viên chọn)
  reminder_sent_at   timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint fk_cr_item foreign key (item_id, team_id)
             references public."PortfolioItem"(id, team_id) on delete set null (item_id),
  constraint ck_cr_applicant check (
             (applicant_type = 'team' and team_id is not null and applicant_id is null)
          or (applicant_type = 'individual' and applicant_id is not null and team_id is null)),
  constraint ck_cr_message   check (direction <> 'company_to_team' or char_length(btrim(coalesce(message, ''))) >= 10),
  constraint ck_cr_expires   check (expires_at > created_at),
  -- withdrawn / expired: không có responded_at; withdrawn có ended_at, không có started_at
  constraint ck_cr_responded check ((responded_at is not null) = (status in ('in_progress','rejected','cancelled','completed'))),
  constraint ck_cr_started   check ((started_at is not null)    = (status in ('in_progress','cancelled','completed'))),
  constraint ck_cr_expected  check ((expected_end_at is not null) = (started_at is not null)),
  constraint ck_cr_ended     check ((ended_at is not null)      = (status in ('cancelled','completed','withdrawn'))),
  constraint ck_cr_reason    check (status not in ('rejected','cancelled')
                                    or (reason_option_id is not null and nullif(btrim(reason_note), '') is not null)),
  constraint ck_cr_completed check (status <> 'completed' or nullif(btrim(deliverable_name), '') is not null)
);

create table public."Attachment" (                   -- tệp của bài đăng HOẶC của kết nối (đúng 1 trong 2)
  id              uuid primary key default gen_random_uuid(),
  post_id         uuid references public."Post"(id) on delete cascade,
  connection_id   uuid references public."ConnectionRequest"(id) on delete cascade,
  attachment_kind public."AttachmentKind" not null,
  label           text check (char_length(label) <= 150),                    -- "Báo cáo kết quả thử nghiệm"
  file_name       text,
  storage_path    text unique,                                               -- Supabase Storage (bucket private)
  mime_type       text check (mime_type ~ '^[a-z]+/[a-z0-9.+-]+$'),          -- danh sách cho phép: SystemSetting.attachment_allowed_mime (trigger + Storage bucket)
  size_bytes      bigint check (size_bytes between 1 and 104857600),         -- trần an toàn 100 MB; hạn mức thực theo SystemSetting (trigger)
  external_url    text check (external_url ~* '^https?://'),
  is_public       boolean not null default false,
  uploaded_by     uuid not null references public."Profile"(id) on delete restrict,
  created_at      timestamptz not null default now(),
  constraint ck_att_one_parent check (num_nonnulls(post_id, connection_id) = 1),
  constraint ck_att_kind_parent check ((attachment_kind = 'post_file') = (post_id is not null)),
  constraint ck_att_file_xor_link check (
    (storage_path is not null and file_name is not null and size_bytes is not null and mime_type is not null and external_url is null)
    or (storage_path is null and external_url is not null))
);

create table public."ConnectionParticipant" (        -- nguồn mục "Liên hệ" + ràng buộc 1 đề tài / sinh viên
  connection_id    uuid not null references public."ConnectionRequest"(id) on delete cascade,
  profile_id       uuid not null references public."Profile"(id) on delete cascade,
  participant_role public."ParticipantRole" not null,
  invited_by       uuid not null references public."Profile"(id) on delete restrict,
  notified_at      timestamptz,
  primary key (connection_id, profile_id)
);

create table public."ConnectionMilestone" (          -- mặc định 50 / 75 / 100 (SystemSetting.default_milestones)
  id                      uuid primary key default gen_random_uuid(),
  connection_id           uuid not null references public."ConnectionRequest"(id) on delete cascade,
  seq                     smallint not null check (seq >= 1),
  title                   text not null check (char_length(btrim(title)) between 1 and 150),
  target_percent          smallint not null check (target_percent between 1 and 100),
  status                  public."MilestoneStatus" not null default 'pending',
  completed_at            timestamptz,
  completed_by            uuid references public."Profile"(id) on delete set null,   -- doanh nghiệp xác nhận (trigger kiểm vai trò)
  disbursement_amount_vnd bigint check (disbursement_amount_vnd >= 0),
  created_at              timestamptz not null default now(),
  constraint uq_milestone_seq unique (connection_id, seq),
  constraint uq_milestone_percent unique (connection_id, target_percent),
  constraint ck_milestone_done check ((status = 'completed') = (completed_at is not null))
);

create table public."ConnectionReview" (             -- đánh giá hai chiều sau khi hoàn thành
  id            uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public."ConnectionRequest"(id) on delete cascade,
  reviewer_side public."ReviewerSide" not null,
  reviewer_id   uuid not null references public."Profile"(id) on delete restrict,
  rating        smallint not null check (rating between 1 and 5),
  comment       text check (char_length(comment) <= 3000),
  is_public     boolean not null default true,         -- "hiển thị công khai trên hồ sơ nhóm"
  is_featured   boolean not null default false,        -- Landing "Doanh nghiệp nói gì…"
  created_at    timestamptz not null default now(),
  constraint uq_review_side unique (connection_id, reviewer_side)
);

-- ===== 2.8 Thông báo
create table public."Notification" (                 -- vừa là chuông trong app, vừa là hàng đợi email (outbox)
  id             uuid primary key default gen_random_uuid(),
  recipient_id   uuid not null references public."Profile"(id) on delete cascade,
  type           public."NotificationType" not null,
  category       public."NotificationCategory" generated always as (app.notification_category(type)) stored,
  title          text not null,
  body           text,
  link_path      text,
  connection_id  uuid references public."ConnectionRequest"(id) on delete set null,
  post_id        uuid references public."Post"(id) on delete set null,
  team_id        uuid references public."StudentTeam"(id) on delete set null,
  payload        jsonb not null default '{}'::jsonb,
  dedupe_key     text,                                   -- chống gửi trùng (vd 'milestone_50'); NULL = không chống trùng
  read_at        timestamptz,
  email_status   public."EmailStatus" not null default 'pending',
  email_attempts smallint not null default 0,
  email_sent_at  timestamptz,
  email_error    text,
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------- 2b. VIEW (thay cho cột progress_percent đã bỏ)
create view public."ConnectionProgress" with (security_invoker = true) as
select cr.id as connection_id,
       coalesce(max(m.target_percent) filter (where m.status = 'completed'), 0)::smallint as progress_percent
from public."ConnectionRequest" cr
left join public."ConnectionMilestone" m on m.connection_id = cr.id
group by cr.id;

-- ---------------------------------------------------------------- 3. INDEX
create index ix_profile_faculty        on public."Profile" (faculty_id);
create index ix_profile_search         on public."Profile" using gin (to_tsvector('simple', app.f_unaccent(full_name)));
create index ix_profiletag_tag         on public."ProfileTag" (tag_id);
create index ix_experience_profile     on public."ProfileExperience" (profile_id, started_on desc);
create index ix_achievement_profile    on public."ProfileAchievement" (profile_id, achieved_year desc);
create index ix_achievement_team       on public."ProfileAchievement" (team_id) where team_id is not null;
create index ix_achievement_featured   on public."ProfileAchievement" (achieved_year desc) where is_featured;
create index ix_companytag_tag         on public."CompanyTag" (tag_id);

create index ix_team_created_by         on public."StudentTeam" (created_by);
create index ix_teammember_profile      on public."TeamMember" (profile_id, membership_status);
create unique index uq_team_one_leader  on public."TeamMember" (team_id)
  where member_role = 'leader' and membership_status = 'active';
create index ix_teammember_invite_expiry on public."TeamMember" (expires_at) where membership_status = 'invited';
create unique index uq_reason_one_other on public."ReasonOption" (reason_context) where is_other;

create index ix_post_catalog            on public."Post" (post_type, published_at desc)
  where review_status = 'approved' and hidden_at is null and deleted_at is null;
create index ix_post_owner              on public."Post" (created_by, created_at desc);
create index ix_post_status             on public."Post" (review_status, created_at desc);
create index ix_post_search             on public."Post" using gin (search_tsv);
create index ix_postreview_post         on public."PostReview" (post_id, submission_no desc);
create index ix_postreview_queue        on public."PostReview" (expires_at) where status = 'pending_review';
create unique index uq_postreview_one_pending on public."PostReview" (post_id) where status = 'pending_review';
create index ix_posttag_tag             on public."PostTag" (tag_id);
create index ix_postcontent_post        on public."PostContentItem" (post_id, content_kind, sort_order);

create index ix_item_team               on public."PortfolioItem" (team_id);
create index ix_item_parent             on public."PortfolioItem" (parent_id) where parent_id is not null;
create index ix_item_faculty            on public."PortfolioItem" (faculty_id);
create index ix_itemmember_member       on public."ItemMember" (team_id, profile_id);

create index ix_problem_company         on public."BusinessProblem" (company_id);
create index ix_problem_open            on public."BusinessProblem" (deadline_on) where solve_status = 'open';

create index ix_cr_team                 on public."ConnectionRequest" (team_id, status);
create index ix_cr_applicant            on public."ConnectionRequest" (applicant_id, status) where applicant_id is not null;
create index ix_cr_problem              on public."ConnectionRequest" (problem_id, status);
create index ix_cr_requested_by         on public."ConnectionRequest" (requested_by);
create index ix_cr_item                 on public."ConnectionRequest" (item_id) where item_id is not null;
create index ix_cr_expiry_scan          on public."ConnectionRequest" (expires_at) where status = 'pending';
create index ix_cr_overdue_scan         on public."ConnectionRequest" (expected_end_at) where status = 'in_progress';
create index ix_cr_showcase             on public."ConnectionRequest" (ended_at desc) where is_showcase;
create unique index uq_cr_one_active_per_problem on public."ConnectionRequest" (problem_id) where status = 'in_progress';
create unique index uq_cr_one_pending_per_team   on public."ConnectionRequest" (problem_id, team_id)
  where status = 'pending' and team_id is not null;
create unique index uq_cr_one_pending_per_person on public."ConnectionRequest" (problem_id, applicant_id)
  where status = 'pending' and applicant_id is not null;

create index ix_attachment_post         on public."Attachment" (post_id) where post_id is not null;
create index ix_attachment_connection   on public."Attachment" (connection_id) where connection_id is not null;
create index ix_participant_profile     on public."ConnectionParticipant" (profile_id);
create index ix_review_featured         on public."ConnectionReview" (created_at desc) where is_featured and is_public;

create index ix_notification_inbox      on public."Notification" (recipient_id, category, created_at desc);
create index ix_notification_unread     on public."Notification" (recipient_id) where read_at is null;
create index ix_notification_outbox     on public."Notification" (created_at) where email_status = 'pending';
create unique index uq_notification_dedupe on public."Notification" (recipient_id, type, dedupe_key)
  where dedupe_key is not null;

-- ---------------------------------------------------------------- 4. DỮ LIỆU KHỞI TẠO
insert into public."SystemSetting" (setting_key, value, description) values
  ('review_sla_days',               '7',               'Số ngày tối đa chờ giảng viên duyệt một bài đăng; quá hạn -> expired (đọc bởi PostReview.expires_at)'),
  ('team_invite_ttl_days',          '7',               'Hạn hiệu lực của lời mời vào nhóm (TeamMember.expires_at)'),
  ('connection_ttl_options_days',   '[3,7,14,30]',     'Các lựa chọn thời hạn phản hồi yêu cầu kết nối'),
  ('connection_default_ttl_days',   '7',               'Thời hạn phản hồi mặc định (ConnectionRequest.expires_at)'),
  ('reminder_interval_days',        '7',               'Chu kỳ nhắc khi dự án quá thời gian ước lượng'),
  ('post_attachment_max_mb',        '10',              'Dung lượng tối đa tệp đính kèm bài đăng (trigger kiểm tra khi thêm Attachment)'),
  ('connection_attachment_max_mb',  '20',              'Dung lượng tối đa tệp đính kèm kết nối (trigger kiểm tra khi thêm Attachment)'),
  ('attachment_allowed_mime',       '["application/pdf","image/jpeg","image/png","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","application/vnd.openxmlformats-officedocument.presentationml.presentation","application/zip"]',
                                                       'Danh sách MIME được phép tải lên; khớp allowed_mime_types của Storage bucket. Không cho phép tệp thực thi/script'),
  ('default_milestones',            '[50,75,100]',     'Các mốc tiến độ mặc định khi kết nối chuyển in_progress (3 mốc; doanh nghiệp xác nhận)'),
  ('terms_version',                 '"1.0"',           'Phiên bản Điều khoản dịch vụ hiện hành (so với Profile.terms_version_accepted)'),
  ('privacy_version',               '"1.0"',           'Phiên bản Chính sách quyền riêng tư hiện hành (so với Profile.privacy_version_accepted)')
on conflict (setting_key) do nothing;

insert into public."Faculty" (code, name, description, sort_order) values
  ('CS',  'Khoa học Máy tính',            'Trí tuệ nhân tạo, học máy, thị giác máy tính', 1),
  ('SE',  'Kỹ thuật Phần mềm',            'Quy trình phát triển, kiểm thử, ứng dụng web và di động', 2),
  ('IS',  'Hệ thống Thông tin',           'Phân tích dữ liệu, hệ thống doanh nghiệp, BI', 3),
  ('NC',  'Mạng máy tính & Truyền thông', 'An toàn thông tin, hạ tầng mạng, điện toán đám mây', 4),
  ('FCE', 'Kỹ thuật Máy tính',            'Hệ nhúng, IoT, robot và cảm biến', 5),
  ('FIT', 'Công nghệ Thông tin',          'Ứng dụng CNTT trong giáo dục, y tế, hành chính', 6),
  ('TL',  'Thiết kế Vi mạch & Phần cứng', 'Thiết kế vi mạch, tối ưu công suất, kiểm chứng', 7)
on conflict (code) do nothing;

insert into public."ReasonOption" (reason_context, code, label, is_other, sort_order) values
  ('post_rejection','insufficient_evidence',       'Chưa đủ minh chứng thực nghiệm/thiếu số liệu', false, 1),
  ('post_rejection','missing_advisor_confirmation','Thiếu chữ ký/ý kiến xác nhận của GVHD',        false, 2),
  ('post_rejection','duplicate_topic',             'Trùng lặp đề tài từng được nghiệm thu',        false, 3),
  ('post_rejection','invalid_format',              'Định dạng hồ sơ chưa đúng quy chuẩn',          false, 4),
  ('post_rejection','other',                       'Lý do khác',                                   true,  9),
  ('connection_rejection','misaligned_direction',  'Định hướng chưa bám sát với bài toán',         false, 1),
  ('connection_rejection','resource_mismatch',     'Nguồn lực / thời gian hiện tại chưa phù hợp',  false, 2),
  ('connection_rejection','chose_other_partner',   'Đã lựa chọn đối tác khác phù hợp hơn',         false, 3),
  ('connection_rejection','other',                 'Lý do khác',                                   true,  9),
  ('connection_cancellation','team_not_meeting_requirements','Nhóm không đáp ứng được yêu cầu kỹ thuật', false, 1),
  ('connection_cancellation','slow_progress',      'Tiến độ chậm so với cam kết',                  false, 2),
  ('connection_cancellation','company_changed_priority','Doanh nghiệp thay đổi ưu tiên nội bộ',   false, 3),
  ('connection_cancellation','scope_disagreement', 'Hai bên không thống nhất được phạm vi công việc', false, 4),
  ('connection_cancellation','other',              'Lý do khác',                                   true,  9)
on conflict (reason_context, code) do nothing;

insert into public."Tag" (tag_kind, name, slug) values
  ('field','Trí tuệ nhân tạo','tri-tue-nhan-tao'),
  ('field','Dữ liệu & Phân tích','du-lieu-phan-tich'),
  ('field','Web / Mobile','web-mobile'),
  ('field','An toàn thông tin','an-toan-thong-tin'),
  ('field','Hệ nhúng & IoT','he-nhung-iot'),
  ('field','Thị giác máy tính','thi-giac-may-tinh'),
  ('skill','Machine Learning','machine-learning'),
  ('skill','UI/UX','ui-ux'),
  ('programming_language','Python','python'),
  ('programming_language','C++','cpp'),
  ('programming_language','JavaScript','javascript'),
  ('programming_language','SQL','sql'),
  ('technology','PyTorch','pytorch'),
  ('technology','Docker','docker'),
  ('technology','Cloud','cloud'),
  ('technology','IoT','iot'),
  ('foreign_language','IELTS','ielts'),
  ('solution','Hyperautomation','hyperautomation'),
  ('solution','Digital Platforms','digital-platforms'),
  ('industry','Dịch vụ CNTT','dich-vu-cntt'),
  ('industry','Tài chính - Ngân hàng','tai-chinh-ngan-hang'),
  ('industry','Thương mại điện tử','thuong-mai-dien-tu'),
  ('industry','Sản xuất','san-xuat'),
  ('industry','Bán lẻ','ban-le')
on conflict do nothing;

-- ---------------------------------------------------------------- 5. CẦN VIẾT TIẾP (ngoài phạm vi file này)
-- Trigger kiểm tra chéo:
--  * ProfileTag / CompanyTag / PostTag : Tag.tag_kind phải thuộc nhóm hợp lệ của bảng nối
--  * PostReview, ConnectionRequest     : reason_option_id đúng reason_context
--  * PostReview.reviewer_id, PortfolioItem.advisor_id phải role = 'lecturer'; Company.owner_id phải role = 'company'
--  * PortfolioItem.faculty_id gán từ khoa người tạo; Post.review_status đồng bộ từ PostReview mới nhất
--  * BusinessProblem: company_id khớp công ty của Post.created_by; solve_status đồng bộ từ ConnectionRequest
--  * TeamMember: chỉ trưởng nhóm được mời; không mời người đang 'active'; set joined_at/left_at theo trạng thái
--  * ItemMember: thành viên phải đang membership_status = 'active'
--  * ConnectionRequest: chuyển 'in_progress' -> sinh ConnectionMilestone theo SystemSetting.default_milestones
--                       chỉ chuyển 'completed' khi mọi mốc đã completed; cá nhân chỉ chọn item thuộc nhóm mình
--  * ConnectionParticipant: mỗi sinh viên tối đa 1 kết nối in_progress
--  * ConnectionMilestone: chỉ doanh nghiệp (chủ bài toán) được đặt status = 'completed' (completed_by);
--                         tổng disbursement_amount_vnd <= BusinessProblem.funding_amount_vnd
--  * ConnectionReview: reviewer_side khớp bên của reviewer_id; chỉ đánh giá khi kết nối 'completed'
--  * Attachment: kiểm tra mime_type theo SystemSetting.attachment_allowed_mime và size_bytes theo post_/connection_attachment_max_mb
--  * Mọi bảng có updated_at: trigger cập nhật tự động
-- RLS (Supabase): Profile/Company public-read; Attachment/ConnectionRequest theo bên tham gia; Notification theo recipient_id.
-- Cron: hết hạn PostReview / ConnectionRequest / lời mời TeamMember; nhắc quá hạn; problem_deadline_approaching.
-- Audit: bật supa_audit/pgaudit cho Post, PostReview, ConnectionRequest, TeamMember (thay StatusHistory).
