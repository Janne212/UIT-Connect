-- =====================================================================================
-- UIT CONNECT — giai đoạn 2, bước 5: kết nối
-- (FLAW B-05, B-08 phần bỏ giới hạn, B-09, B-11, L-03, L-04, L-05, L-06, L-15, L-16, L-29)
--
-- L-15  Doanh nghiệp kết nối thẳng tới sản phẩm: problem_id được để trống; cột company_id (bắt buộc) luôn cho biết
--       doanh nghiệp của kết nối. Kết nối theo sản phẩm: chiều company_to_team, bên nhận là nhóm sở hữu sản phẩm.
-- L-04  Ba giai đoạn (cột phase): proposal_review -> execution -> closing.
--         * chấp nhận yêu cầu      -> in_progress, phase = proposal_review
--         * DN phê duyệt proposal   -> phase = execution, tạo các mốc 25/50/75/100
--         * DN từ chối proposal     -> rejected (bắt buộc lý do)
--         * trưởng nhóm / SV cá nhân báo cáo từng mốc, rồi hoàn tất giai đoạn thực hiện -> phase = closing
--         * DN hoàn thành (complete_connection, bắt buộc chấm sao) -> completed
--       Mốc tiến độ: phía sinh viên báo cáo (FLOW mục 7). Giải ngân theo mốc vẫn do doanh nghiệp ghi.
-- L-05  Hoàn thành bắt buộc đánh giá 1–5 sao (kiểm tra ở cuối giao dịch); tên sản phẩm bàn giao không bắt buộc.
-- L-06  Sửa yêu cầu đang chờ (update_connection_request): tăng revision_no, gia hạn phản hồi, báo bên nhận.
-- L-03 / B-05  "Trưởng nhóm" tính tại thời điểm thao tác. Kết nối nhóm: chỉ trưởng nhóm gửi, chấp nhận, từ chối,
--       hủy, sửa, báo cáo tiến độ; rút yêu cầu: người gửi hoặc trưởng nhóm hiện tại.
-- L-16  Hủy kết nối đang triển khai phải có tệp biên bản (Attachment loại termination_agreement).
-- L-29  Yêu cầu gửi tới nhóm: mọi thành viên đang hoạt động nhận thông báo. Các thông báo khác cho phía sinh viên
--       cũng gửi cả nhóm (giống mock: "bên còn lại nhận thông báo").
-- B-08  Bỏ giới hạn số đề xuất đang chờ (max_pending_applications); thay bằng quét spam (20261207000006).
-- B-11  Yêu cầu đang chờ của bài toán đã bị xóa không chấp nhận được nữa (mục "cần chốt" của B-11: chọn hướng an toàn).
-- =====================================================================================

-- ---------------------------------------------------------------- 1. CỘT MỚI + DỮ LIỆU CŨ
alter table public."ConnectionRequest"
  add column if not exists company_id uuid references public."Company"(id) on delete restrict,
  add column if not exists phase public."ConnectionPhase",
  add column if not exists proposal_approved_at timestamptz,
  add column if not exists revision_no smallint not null default 0,
  add column if not exists revised_at timestamptz,
  add column if not exists ended_by uuid references public."Profile"(id) on delete set null;

comment on column public."ConnectionRequest".company_id is 'Doanh nghiệp của kết nối (bài toán: công ty đăng bài; sản phẩm: công ty gửi yêu cầu)';
comment on column public."ConnectionRequest".phase is 'Giai đoạn khi đã chấp nhận: proposal_review -> execution -> closing (giữ giai đoạn cuối sau khi kết thúc)';
comment on column public."ConnectionRequest".revision_no is 'Số lần bên gửi sửa và gửi lại yêu cầu (L-06)';
comment on column public."ConnectionRequest".ended_by is 'Người rút / hủy / từ chối proposal / hoàn thành (null = hệ thống)';

-- dữ liệu cũ: không chạy trigger (không đổi updated_at, không sinh thông báo)
alter table public."ConnectionRequest" disable trigger user;
update public."ConnectionRequest" cr set company_id = bp.company_id
  from public."BusinessProblem" bp where bp.id = cr.problem_id and cr.company_id is null;
update public."ConnectionRequest"
   set phase = case when status = 'completed' then 'closing' else 'execution' end::public."ConnectionPhase",
       proposal_approved_at = coalesce(proposal_approved_at, started_at)
 where started_at is not null and phase is null;
alter table public."ConnectionRequest" enable trigger user;

alter table public."ConnectionRequest" alter column company_id set not null;
alter table public."ConnectionRequest" alter column problem_id drop not null;

alter table public."ConnectionRequest"
  drop constraint if exists ck_cr_completed,      -- L-05: tên sản phẩm bàn giao không bắt buộc
  drop constraint if exists ck_cr_started,
  drop constraint if exists ck_cr_ended,
  drop constraint if exists ck_cr_target,
  drop constraint if exists ck_cr_product,
  drop constraint if exists ck_cr_phase,
  drop constraint if exists ck_cr_proposal,
  drop constraint if exists ck_cr_revision;
alter table public."ConnectionRequest"
  add constraint ck_cr_target   check (problem_id is not null or item_id is not null),
  add constraint ck_cr_product  check (problem_id is not null or (direction = 'company_to_team' and applicant_type = 'team')),
  -- từ chối proposal (in_progress -> rejected) giữ started_at và có ended_at
  add constraint ck_cr_started  check ((started_at is not null) = (status in ('in_progress','cancelled','completed')
                                                                    or (status = 'rejected' and phase is not null))),
  add constraint ck_cr_ended    check ((ended_at is not null) = (status in ('cancelled','completed','withdrawn')
                                                                  or (status = 'rejected' and phase is not null))),
  add constraint ck_cr_phase    check ((phase is not null) = (started_at is not null)
                                       and (status <> 'completed' or coalesce(phase = 'closing', false))
                                       and (status <> 'rejected' or phase is null or phase = 'proposal_review')),
  add constraint ck_cr_proposal check ((proposal_approved_at is not null) = coalesce(phase in ('execution','closing'), false)),
  add constraint ck_cr_revision check (revision_no >= 0 and (revised_at is not null) = (revision_no > 0));

-- L-15: một doanh nghiệp chỉ có một yêu cầu đang mở (chờ / đang triển khai) với một sản phẩm
create unique index if not exists uq_cr_product_open on public."ConnectionRequest" (company_id, item_id)
  where problem_id is null and status in ('pending', 'in_progress');
create index if not exists ix_cr_company on public."ConnectionRequest" (company_id, status);
create index if not exists ix_cr_created on public."ConnectionRequest" (requested_by, created_at);   -- quét spam (B-08)

-- L-04: bốn mốc báo cáo của phía sinh viên
update public."SystemSetting"
   set value = '[25,50,75,100]',
       description = 'Các mốc tiến độ tạo khi doanh nghiệp phê duyệt proposal; trưởng nhóm / sinh viên cá nhân báo cáo theo thứ tự'
 where setting_key = 'default_milestones';

-- ---------------------------------------------------------------- 2. HÀM QUYỀN / TIỆN ÍCH
-- Doanh nghiệp suy từ company_id (trước đây suy qua bài toán)
create or replace function app.is_connection_party(p_conn uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."ConnectionRequest" cr
                 where cr.id = p_conn
                   and (cr.requested_by = auth.uid() or cr.applicant_id = auth.uid()
                        or (cr.team_id is not null and app.is_team_member(cr.team_id))
                        or app.owns_company(cr.company_id)))
      or exists (select 1 from public."ConnectionParticipant" cp
                 where cp.connection_id = p_conn and cp.profile_id = auth.uid()) $$;

-- phía doanh nghiệp của kết nối (giữ tên cũ vì policy / code đang dùng)
create or replace function app.owns_connection_problem(p_conn uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."ConnectionRequest" cr where cr.id = p_conn and app.owns_company(cr.company_id)) $$;

create or replace function app.cr_receiver(p_conn uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case when cr.direction = 'team_to_company'
              then (select c.owner_id from public."Company" c where c.id = cr.company_id)
              else coalesce(cr.applicant_id,
                            (select tm.profile_id from public."TeamMember" tm
                             where tm.team_id = cr.team_id and tm.member_role = 'leader' and tm.membership_status = 'active'))
         end
  from public."ConnectionRequest" cr where cr.id = p_conn $$;

-- Người thao tác thay phía sinh viên (B-05, L-03): kết nối cá nhân -> chính sinh viên; nhóm -> trưởng nhóm HIỆN TẠI
create or replace function app.is_conn_student_actor(p_team uuid, p_applicant uuid, p_uid uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_uid is not null and case when p_applicant is not null then p_applicant = p_uid
                                             else app.is_team_leader(p_team, p_uid) end, false) $$;

-- Người nhận thông báo của một phía. company: chủ doanh nghiệp. student: sinh viên cá nhân, hoặc mọi thành viên
-- đang hoạt động của nhóm (L-29), cùng người tham gia đã ghi nhận lúc chấp nhận (thành viên, GVHD).
create or replace function app.conn_side_recipients(p_conn uuid, p_side text) returns setof uuid
language sql stable security definer set search_path = public as $$
  select c.owner_id from public."ConnectionRequest" cr join public."Company" c on c.id = cr.company_id
   where cr.id = p_conn and p_side = 'company'
  union
  select cr.applicant_id from public."ConnectionRequest" cr
   where cr.id = p_conn and p_side = 'student' and cr.applicant_id is not null
  union
  select tm.profile_id from public."ConnectionRequest" cr
    join public."TeamMember" tm on tm.team_id = cr.team_id and tm.membership_status = 'active'
   where cr.id = p_conn and p_side = 'student'
  union
  select cp.profile_id from public."ConnectionParticipant" cp
   where cp.connection_id = p_conn and p_side = 'student' and cp.participant_role in ('member', 'advisor') $$;

-- Gửi thông báo cho cả một phía, trừ chính người thao tác
create or replace function app.notify_conn_side(
  p_conn uuid, p_side text, p_type public."NotificationType", p_title text, p_body text,
  p_dedupe text default null, p_payload jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
declare r record; v_actor uuid := auth.uid();
begin
  for r in select distinct x as profile_id from app.conn_side_recipients(p_conn, p_side) as x loop
    if r.profile_id is distinct from v_actor then
      perform app.notify(r.profile_id, p_type, p_title, p_body, null, p_conn, null, null, p_dedupe, p_payload);
    end if;
  end loop;
end $$;

-- Tiêu đề kết nối = tên bài toán, hoặc tên sản phẩm với kết nối theo sản phẩm
create or replace function app.conn_title(p_conn uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(po.title, ip.title, 'Kết nối')
    from public."ConnectionRequest" cr
    left join public."Post" po on po.id = cr.problem_id
    left join public."Post" ip on ip.id = cr.item_id
   where cr.id = p_conn $$;

-- Tên một phía: doanh nghiệp, hoặc nhóm / sinh viên cá nhân
create or replace function app.conn_party_name(p_conn uuid, p_side text) returns text
language sql stable security definer set search_path = public as $$
  select case when p_side = 'company' then coalesce(c.name, 'Doanh nghiệp')
              else coalesce(t.name, ap.full_name, 'Sinh viên') end
    from public."ConnectionRequest" cr
    left join public."Company" c on c.id = cr.company_id
    left join public."StudentTeam" t on t.id = cr.team_id
    left join public."Profile" ap on ap.id = cr.applicant_id
   where cr.id = p_conn $$;

revoke all on function app.is_conn_student_actor(uuid, uuid, uuid), app.conn_side_recipients(uuid, text),
                       app.notify_conn_side(uuid, text, public."NotificationType", text, text, text, jsonb),
                       app.conn_title(uuid), app.conn_party_name(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- 3. GỬI YÊU CẦU
create or replace function app.tg_cr_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_status public."PostReviewStatus"; v_hidden timestamptz; v_deleted timestamptz;
  v_deadline date; v_solve public."SolveStatus"; v_company uuid; v_owner uuid; v_item_team uuid; v_max_ttl integer;
begin
  if new.problem_id is not null then
    select p.review_status, p.hidden_at, p.deleted_at, bp.deadline_on, bp.solve_status, bp.company_id, c.owner_id
      into v_status, v_hidden, v_deleted, v_deadline, v_solve, v_company, v_owner
      from public."BusinessProblem" bp join public."Post" p on p.id = bp.id join public."Company" c on c.id = bp.company_id
     where bp.id = new.problem_id;
    if v_company is null then raise exception 'Không tìm thấy bài toán' using errcode = 'foreign_key_violation'; end if;
    new.company_id := v_company;
  elsif new.item_id is not null then
    -- L-15: kết nối theo sản phẩm -> nhóm sở hữu sản phẩm
    select i.team_id, p.review_status, p.hidden_at, p.deleted_at into v_item_team, v_status, v_hidden, v_deleted
      from public."PortfolioItem" i join public."Post" p on p.id = i.id where i.id = new.item_id;
    if v_item_team is null then raise exception 'Không tìm thấy sản phẩm' using errcode = 'foreign_key_violation'; end if;
    new.applicant_type := 'team';
    if new.team_id is null then new.team_id := v_item_team;
    elsif new.team_id <> v_item_team then
      raise exception 'Sản phẩm không thuộc nhóm được chọn' using errcode = 'check_violation';
    end if;
    if new.company_id is null then
      select id into new.company_id from public."Company" where owner_id = new.requested_by;
    end if;
  else
    raise exception 'Yêu cầu kết nối phải gắn với một bài toán hoặc một sản phẩm' using errcode = 'check_violation';
  end if;
  if app.is_system() then return new; end if;

  if new.requested_by is distinct from v_uid then
    raise exception 'requested_by phải là người đang đăng nhập' using errcode = 'insufficient_privilege'; end if;

  if new.problem_id is not null then
    if v_status <> 'approved' or v_hidden is not null or v_deleted is not null then
      raise exception 'Bài toán chưa mở nhận kết nối' using errcode = 'check_violation'; end if;
    if v_deadline < app.today_vn() then
      raise exception 'Bài toán đã hết hạn nhận kết nối' using errcode = 'check_violation'; end if;
    if v_solve <> 'open' then
      raise exception 'Bài toán đã có kết nối đang thực hiện hoặc đã giải quyết' using errcode = 'check_violation'; end if;
    if new.direction = 'team_to_company' then
      if app.my_role() is distinct from 'student' then
        raise exception 'Chỉ sinh viên gửi đề xuất tới bài toán' using errcode = 'insufficient_privilege'; end if;
      if new.applicant_type = 'team' then
        if not app.is_team_leader(new.team_id, v_uid) then
          raise exception 'Chỉ trưởng nhóm được đại diện nhóm gửi kết nối' using errcode = 'insufficient_privilege'; end if;
      elsif new.applicant_id is distinct from v_uid then
        raise exception 'Kết nối cá nhân phải do chính người đó gửi' using errcode = 'insufficient_privilege';
      end if;
    elsif v_uid is distinct from v_owner then
      raise exception 'Chỉ doanh nghiệp đăng bài toán mới được chủ động kết nối' using errcode = 'insufficient_privilege';
    end if;
    if new.item_id is not null and new.applicant_type = 'individual' and not exists (
         select 1 from public."PortfolioItem" i where i.id = new.item_id and app.is_team_member(i.team_id, new.applicant_id)) then
      raise exception 'Sản phẩm giới thiệu phải thuộc nhóm của người gửi' using errcode = 'check_violation'; end if;
  else
    if new.direction is distinct from 'company_to_team' or app.my_role() is distinct from 'company' then
      raise exception 'Chỉ doanh nghiệp được kết nối thẳng tới sản phẩm' using errcode = 'insufficient_privilege'; end if;
    if new.company_id is null or not app.owns_company(new.company_id) then
      raise exception 'Hãy hoàn thiện hồ sơ doanh nghiệp trước khi kết nối' using errcode = 'insufficient_privilege'; end if;
    if v_status <> 'approved' or v_hidden is not null or v_deleted is not null then
      raise exception 'Sản phẩm chưa mở nhận kết nối' using errcode = 'check_violation'; end if;
    if exists (select 1 from public."StudentTeam" where id = new.team_id and deleted_at is not null) then
      raise exception 'Nhóm sở hữu sản phẩm đã giải tán' using errcode = 'check_violation'; end if;
  end if;

  -- thời hạn phản hồi phải nằm trong các lựa chọn của SystemSetting (cộng 1 giờ cho độ lệch đồng hồ)
  select max(v::integer) into v_max_ttl from jsonb_array_elements_text(app.setting_json('connection_ttl_options_days')) as t(v);
  if new.expires_at <= now() or new.expires_at > now() + make_interval(days => coalesce(v_max_ttl, 30), hours => 1) then
    raise exception 'Thời hạn phản hồi không hợp lệ' using errcode = 'check_violation'; end if;

  new.status := 'pending'; new.responded_at := null; new.responded_by := null; new.started_at := null;
  new.expected_end_at := null; new.ended_at := null; new.ended_by := null; new.reason_option_id := null;
  new.reason_note := null; new.deliverable_name := null; new.outcome_summary := null; new.reminder_sent_at := null;
  new.phase := null; new.proposal_approved_at := null; new.revision_no := 0; new.revised_at := null;
  new.created_at := now();
  return new;
end $$;

create or replace function app.tg_cr_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_title text := app.conn_title(new.id);
begin
  if new.direction = 'team_to_company' then
    perform app.notify_conn_side(new.id, 'company', 'connection_received', 'Yêu cầu kết nối mới',
      app.conn_party_name(new.id, 'student') || ' gửi đề xuất cho bài toán "' || v_title || '".');
  else
    perform app.notify_conn_side(new.id, 'student', 'connection_received',
      case when new.problem_id is null then 'Doanh nghiệp muốn kết nối với sản phẩm của nhóm'
           else 'Lời mời kết nối từ doanh nghiệp' end,
      app.conn_party_name(new.id, 'company') || ' gửi yêu cầu kết nối tới "' || v_title || '".');
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------- 4. VÒNG ĐỜI
create or replace function app.tg_cr_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_sys boolean := app.is_system(); v_owner uuid; v_est integer; v_pdeleted timestamptz;
  v_company boolean; v_student boolean; v_receiver boolean; v_sender boolean;
begin
  if (new.problem_id, new.applicant_type, new.team_id, new.applicant_id, new.direction, new.requested_by, new.company_id)
     is distinct from (old.problem_id, old.applicant_type, old.team_id, old.applicant_id, old.direction, old.requested_by,
                       old.company_id)
     or (new.item_id is distinct from old.item_id and new.item_id is not null) then
    raise exception 'Không được đổi đối tượng của yêu cầu kết nối' using errcode = 'check_violation'; end if;

  if not v_sys then
    if new.created_at is distinct from old.created_at then
      raise exception 'Thời điểm gửi do hệ thống ghi' using errcode = 'insufficient_privilege'; end if;
    -- L-06: nội dung chỉ sửa qua update_connection_request (có kiểm tra quyền, gửi lại, thông báo)
    if (new.message, new.context_goal, new.technical_proposal, new.resources_support, new.revision_no, new.revised_at)
       is distinct from (old.message, old.context_goal, old.technical_proposal, old.resources_support, old.revision_no, old.revised_at) then
      raise exception 'Dùng chức năng Chỉnh sửa yêu cầu để sửa nội dung' using errcode = 'insufficient_privilege'; end if;
    if (new.deliverable_name, new.outcome_summary) is distinct from (old.deliverable_name, old.outcome_summary)
       and not (old.status = 'in_progress' and new.status = 'completed') then
      raise exception 'Chỉ ghi sản phẩm bàn giao khi hoàn thành kết nối' using errcode = 'check_violation'; end if;
    if (new.reason_option_id, new.reason_note) is distinct from (old.reason_option_id, old.reason_note)
       and not (new.status is distinct from old.status and new.status in ('rejected', 'cancelled')) then
      raise exception 'Chỉ ghi lý do khi từ chối hoặc hủy kết nối' using errcode = 'check_violation'; end if;
  end if;

  select c.owner_id into v_owner from public."Company" c where c.id = new.company_id;
  v_company  := coalesce(v_uid = v_owner, false);
  v_student  := app.is_conn_student_actor(new.team_id, new.applicant_id, v_uid);
  v_receiver := case when new.direction = 'team_to_company' then v_company else v_student end;
  -- L-03: rút yêu cầu nhóm = người gửi hoặc trưởng nhóm hiện tại
  v_sender   := case when new.direction = 'team_to_company' then v_student or coalesce(v_uid = new.requested_by, false)
                     else v_company end;

  if new.status = old.status then
    if not v_sys and (new.responded_at, new.responded_by, new.started_at, new.expected_end_at, new.ended_at, new.ended_by,
                      new.expires_at, new.proposal_approved_at, new.reminder_sent_at)
       is distinct from (old.responded_at, old.responded_by, old.started_at, old.expected_end_at, old.ended_at, old.ended_by,
                         old.expires_at, old.proposal_approved_at, old.reminder_sent_at) then
      raise exception 'Các mốc thời gian của vòng đời do hệ thống quản lý' using errcode = 'insufficient_privilege'; end if;
    if new.phase is distinct from old.phase then
      if new.status <> 'in_progress' then
        raise exception 'Chỉ kết nối đang triển khai mới chuyển giai đoạn' using errcode = 'check_violation'; end if;
      if old.phase = 'proposal_review' and new.phase = 'execution' then
        if not v_sys and not v_company then
          raise exception 'Chỉ doanh nghiệp được phê duyệt proposal' using errcode = 'insufficient_privilege'; end if;
        new.proposal_approved_at := now();
      elsif old.phase = 'execution' and new.phase = 'closing' then
        if not v_sys and not v_student then
          raise exception 'Chỉ trưởng nhóm (hoặc sinh viên của kết nối cá nhân) được hoàn tất giai đoạn thực hiện'
            using errcode = 'insufficient_privilege'; end if;
        if not exists (select 1 from public."ConnectionMilestone" where connection_id = new.id)
           or exists (select 1 from public."ConnectionMilestone" where connection_id = new.id and status <> 'completed') then
          raise exception 'Cần báo cáo đủ các mốc tiến độ trước khi hoàn tất giai đoạn thực hiện' using errcode = 'check_violation'; end if;
      else
        raise exception 'Không thể chuyển giai đoạn % -> %', old.phase, new.phase using errcode = 'check_violation';
      end if;
    end if;
    return new;
  end if;

  if old.status = 'pending' then
    if new.status = 'in_progress' then
      if not v_sys and not v_receiver then
        raise exception 'Chỉ bên nhận yêu cầu mới được chấp nhận' using errcode = 'insufficient_privilege'; end if;
      if new.problem_id is not null then
        select bp.estimated_duration_days, p.deleted_at into v_est, v_pdeleted
          from public."BusinessProblem" bp join public."Post" p on p.id = bp.id where bp.id = new.problem_id;
        if v_pdeleted is not null and not v_sys then
          raise exception 'Bài toán đã bị doanh nghiệp xóa, không thể chấp nhận yêu cầu' using errcode = 'check_violation'; end if;
      end if;
      new.responded_by := v_uid; new.responded_at := now(); new.started_at := now();
      new.expected_end_at := now() + make_interval(days => coalesce(v_est, app.setting_int('default_project_days', 70)));
      new.phase := 'proposal_review'; new.proposal_approved_at := null;
    elsif new.status = 'rejected' then
      if not v_sys and not v_receiver then
        raise exception 'Chỉ bên nhận yêu cầu mới được từ chối' using errcode = 'insufficient_privilege'; end if;
      new.responded_by := v_uid; new.responded_at := now(); new.phase := null;
    elsif new.status = 'expired' then
      if not v_sys then raise exception 'Trạng thái expired do hệ thống đặt' using errcode = 'insufficient_privilege'; end if;
    elsif new.status = 'withdrawn' then
      if not v_sys and not v_sender then
        raise exception 'Chỉ bên gửi (người gửi hoặc trưởng nhóm) mới được rút yêu cầu' using errcode = 'insufficient_privilege'; end if;
      new.ended_at := now(); new.ended_by := v_uid;
    else
      raise exception 'Không thể chuyển pending -> %', new.status using errcode = 'check_violation';
    end if;
  elsif old.status = 'in_progress' then
    new.phase := old.phase; new.proposal_approved_at := old.proposal_approved_at;
    if new.status = 'completed' then
      if not v_sys and not v_company then
        raise exception 'Chỉ doanh nghiệp được hoàn thành kết nối' using errcode = 'insufficient_privilege'; end if;
      if old.phase is distinct from 'closing' and not v_sys then
        raise exception 'Phía sinh viên chưa hoàn tất giai đoạn thực hiện' using errcode = 'check_violation'; end if;
      new.phase := 'closing'; new.proposal_approved_at := coalesce(old.proposal_approved_at, now());
      new.ended_at := now(); new.ended_by := v_uid;
    elsif new.status = 'rejected' then
      -- L-04: doanh nghiệp từ chối proposal
      if old.phase is distinct from 'proposal_review' then
        raise exception 'Chỉ từ chối được khi proposal đang chờ phê duyệt' using errcode = 'check_violation'; end if;
      if not v_sys and not v_company then
        raise exception 'Chỉ doanh nghiệp được từ chối proposal' using errcode = 'insufficient_privilege'; end if;
      new.ended_at := now(); new.ended_by := v_uid;
    elsif new.status = 'cancelled' then
      if not v_sys and not (v_company or v_student) then
        raise exception 'Chỉ doanh nghiệp hoặc trưởng nhóm (sinh viên của kết nối cá nhân) được hủy kết nối'
          using errcode = 'insufficient_privilege'; end if;
      -- L-16
      if not v_sys and not exists (select 1 from public."Attachment"
                                    where connection_id = new.id and attachment_kind = 'termination_agreement') then
        raise exception 'Phải đính kèm biên bản/thỏa thuận dừng hợp tác' using errcode = 'check_violation'; end if;
      new.ended_at := now(); new.ended_by := v_uid;
    else
      raise exception 'Không thể chuyển in_progress -> %', new.status using errcode = 'check_violation';
    end if;
  else
    raise exception 'Kết nối đã ở trạng thái cuối (%), không thể đổi', old.status using errcode = 'check_violation';
  end if;

  if new.status = 'rejected' and new.reason_option_id is not null and not exists (
       select 1 from public."ReasonOption" where id = new.reason_option_id and reason_context = 'connection_rejection') then
    raise exception 'Lý do không thuộc nhóm từ chối kết nối' using errcode = 'check_violation'; end if;
  if new.status = 'cancelled' and new.reason_option_id is not null and not exists (
       select 1 from public."ReasonOption" where id = new.reason_option_id and reason_context = 'connection_cancellation') then
    raise exception 'Lý do không thuộc nhóm hủy kết nối' using errcode = 'check_violation'; end if;
  return new;
end $$;

create or replace function app.tg_cr_after_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_by uuid := coalesce(auth.uid(), new.requested_by); v_prev text; v_title text; v_pct integer; v_seq integer := 0;
  v_sender text := case when new.direction = 'team_to_company' then 'student' else 'company' end;
  v_receiver text := case when new.direction = 'team_to_company' then 'company' else 'student' end;
  v_reason text;
begin
  v_title := app.conn_title(new.id);

  -- L-06: bên gửi sửa và gửi lại yêu cầu
  if new.status = 'pending' and old.status = 'pending' and new.revision_no > old.revision_no then
    perform app.notify_conn_side(new.id, v_receiver, 'connection_updated', 'Yêu cầu kết nối đã được cập nhật',
      app.conn_party_name(new.id, v_sender) || ' đã sửa và gửi lại yêu cầu "' || v_title || '".',
      'revision_' || new.id || '_' || new.revision_no);
  end if;

  -- L-04: chuyển giai đoạn
  if new.status = 'in_progress' and old.status = 'in_progress' and new.phase is distinct from old.phase then
    if new.phase = 'execution' then
      for v_pct in select val::integer from jsonb_array_elements_text(app.setting_json('default_milestones')) as t(val)
                    order by val::integer loop
        v_seq := v_seq + 1;
        insert into public."ConnectionMilestone"(connection_id, seq, title, target_percent)
        values (new.id, v_seq, 'Đạt ' || v_pct || '% tiến độ', v_pct)
        on conflict do nothing;
      end loop;
      perform app.notify_conn_side(new.id, 'student', 'connection_proposal_approved', 'Proposal đã được phê duyệt',
        'Bắt đầu giai đoạn Thực hiện cho "' || v_title || '".');
    elsif new.phase = 'closing' then
      perform app.notify_conn_side(new.id, 'company', 'connection_execution_done', 'Hoàn tất giai đoạn thực hiện',
        '"' || v_title || '" đã sẵn sàng bàn giao. Hãy xác nhận hoàn thành kết nối.');
    end if;
  end if;

  if new.status is not distinct from old.status then return null; end if;
  select label into v_reason from public."ReasonOption" where id = new.reason_option_id;

  if new.status = 'in_progress' then
    -- người tham gia (mỗi sinh viên tối đa 1 kết nối đang thực hiện: tg_participant_check)
    if new.applicant_type = 'team' then
      insert into public."ConnectionParticipant"(connection_id, profile_id, participant_role, invited_by)
      select new.id, tm.profile_id, 'member'::public."ParticipantRole", v_by
        from public."TeamMember" tm where tm.team_id = new.team_id and tm.membership_status = 'active'
      on conflict do nothing;
    else
      insert into public."ConnectionParticipant"(connection_id, profile_id, participant_role, invited_by)
      values (new.id, new.applicant_id, 'member', v_by)
      on conflict do nothing;
    end if;
    insert into public."ConnectionParticipant"(connection_id, profile_id, participant_role, invited_by)
    select new.id, c.owner_id, 'company_rep'::public."ParticipantRole", v_by
      from public."Company" c where c.id = new.company_id
    on conflict do nothing;
    insert into public."ConnectionParticipant"(connection_id, profile_id, participant_role, invited_by)
    select new.id, i.advisor_id, 'advisor'::public."ParticipantRole", v_by
      from public."PortfolioItem" i where i.id = new.item_id and i.advisor_id is not null
    on conflict do nothing;
    perform app.notify_conn_side(new.id, v_sender, 'connection_accepted', 'Yêu cầu kết nối được chấp nhận',
      '"' || v_title || '" chuyển sang giai đoạn Chờ phê duyệt proposal.');
  elsif new.status = 'rejected' then
    if old.status = 'in_progress' then
      perform app.notify_conn_side(new.id, 'student', 'connection_proposal_rejected', 'Proposal bị từ chối',
        '"' || v_title || '": ' || coalesce(v_reason, '') ||
        case when nullif(btrim(new.reason_note), '') is not null then ' — ' || new.reason_note else '' end);
    else
      perform app.notify_conn_side(new.id, v_sender, 'connection_rejected', 'Yêu cầu kết nối bị từ chối',
        '"' || v_title || '": ' || coalesce(v_reason, '') ||
        case when nullif(btrim(new.reason_note), '') is not null then ' — ' || new.reason_note else '' end);
    end if;
  elsif new.status = 'expired' then
    perform app.notify_conn_side(new.id, v_sender, 'connection_expired', 'Yêu cầu kết nối đã hết hạn phản hồi',
      '"' || v_title || '"');
  elsif new.status = 'withdrawn' then
    perform app.notify_conn_side(new.id, v_receiver, 'connection_withdrawn', 'Yêu cầu kết nối đã được rút',
      'Yêu cầu "' || v_title || '" đã được bên gửi rút lại.');
  elsif new.status = 'cancelled' then
    perform app.notify_conn_side(new.id, 'company', 'connection_cancelled', 'Kết nối đã bị hủy',
      '"' || v_title || '": ' || coalesce(v_reason, ''));
    perform app.notify_conn_side(new.id, 'student', 'connection_cancelled', 'Kết nối đã bị hủy',
      '"' || v_title || '": ' || coalesce(v_reason, ''));
  end if;
  -- completed: thông báo kèm số sao gửi khi doanh nghiệp ghi đánh giá (tg_review_conn_after)

  -- đồng bộ solve_status (chỉ kết nối theo bài toán)
  if new.problem_id is not null
     and (new.status in ('in_progress', 'completed', 'cancelled') or (new.status = 'rejected' and old.status = 'in_progress')) then
    v_prev := app.sys_on();
    update public."BusinessProblem"
       set solve_status = (case new.status when 'in_progress' then 'in_progress' when 'completed' then 'solved' else 'open' end)
                          ::public."SolveStatus"
     where id = new.problem_id;
    perform app.sys_off(v_prev);
  end if;
  return null;
end $$;

-- L-05: kết nối hoàn thành phải có đánh giá phía doanh nghiệp. Kiểm tra ở CUỐI giao dịch vì đánh giá chỉ ghi được
-- sau khi kết nối đã 'completed' (tg_review_conn_before). Bỏ qua khi hệ thống ghi (auth.uid() null: seed, sửa dữ liệu).
create or replace function app.tg_cr_completed_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not exists (
       select 1 from public."ConnectionReview" where connection_id = new.id and reviewer_side = 'company') then
    raise exception 'Hoàn thành kết nối phải kèm đánh giá đối tác (1–5 sao)' using errcode = 'check_violation';
  end if;
  return null;
end $$;
drop trigger if exists trg_cr_completed_review on public."ConnectionRequest";
create constraint trigger trg_cr_completed_review after update on public."ConnectionRequest"
  deferrable initially deferred for each row
  when (new.status = 'completed' and old.status is distinct from 'completed')
  execute function app.tg_cr_completed_review();

-- ---------------------------------------------------------------- 5. MỐC TIẾN ĐỘ (L-04)
create or replace function app.tg_milestone_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_sys boolean := app.is_system(); v_fund bigint; v_sum bigint;
  v_cr public."ConnectionRequest"; v_company boolean;
begin
  select * into v_cr from public."ConnectionRequest" where id = new.connection_id;
  if coalesce(new.disbursement_amount_vnd, 0) > 0
     and (tg_op = 'INSERT' or new.disbursement_amount_vnd is distinct from old.disbursement_amount_vnd) then
    -- L-15 (cần chốt): kết nối theo sản phẩm không có trần kinh phí -> không ghi giải ngân theo mốc
    if v_cr.problem_id is null then
      raise exception 'Kết nối theo sản phẩm không ghi giải ngân theo mốc' using errcode = 'check_violation'; end if;
    select bp.funding_amount_vnd into v_fund from public."BusinessProblem" bp where bp.id = v_cr.problem_id;
    select coalesce(sum(disbursement_amount_vnd), 0) into v_sum
      from public."ConnectionMilestone" where connection_id = new.connection_id and id is distinct from new.id;
    if new.disbursement_amount_vnd + v_sum > coalesce(v_fund, 0) then
      raise exception 'Tổng giải ngân vượt kinh phí tài trợ của bài toán' using errcode = 'check_violation'; end if;
  end if;
  if tg_op = 'INSERT' then return new; end if;

  if not v_sys then
    if (new.connection_id, new.seq, new.target_percent, new.title) is distinct from (old.connection_id, old.seq, old.target_percent, old.title) then
      raise exception 'Không được sửa cấu trúc mốc tiến độ' using errcode = 'insufficient_privilege'; end if;
    if new.status = old.status and (new.completed_at, new.completed_by) is distinct from (old.completed_at, old.completed_by) then
      raise exception 'Thời điểm hoàn tất mốc do hệ thống ghi' using errcode = 'insufficient_privilege'; end if;
    v_company := coalesce(v_uid = (select owner_id from public."Company" where id = v_cr.company_id), false);
    if new.disbursement_amount_vnd is distinct from old.disbursement_amount_vnd and not v_company then
      raise exception 'Chỉ doanh nghiệp được ghi giải ngân' using errcode = 'insufficient_privilege'; end if;
  end if;

  if new.status is distinct from old.status then
    if old.status = 'completed' then raise exception 'Mốc đã hoàn tất không thể mở lại' using errcode = 'check_violation'; end if;
    if not v_sys and not app.is_conn_student_actor(v_cr.team_id, v_cr.applicant_id, v_uid) then
      raise exception 'Chỉ trưởng nhóm (hoặc sinh viên của kết nối cá nhân) được báo cáo tiến độ'
        using errcode = 'insufficient_privilege'; end if;
    if v_cr.status <> 'in_progress' or v_cr.phase is distinct from 'execution' then
      raise exception 'Kết nối không ở giai đoạn thực hiện' using errcode = 'check_violation'; end if;
    if exists (select 1 from public."ConnectionMilestone" where connection_id = new.connection_id
                  and seq < new.seq and status <> 'completed') then
      raise exception 'Cần hoàn tất các mốc trước đó' using errcode = 'check_violation'; end if;
    new.completed_at := case when v_sys then coalesce(new.completed_at, now()) else now() end;
    new.completed_by := case when v_sys then coalesce(new.completed_by, v_uid) else v_uid end;
  end if;
  return new;
end $$;

create or replace function app.tg_milestone_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_title text;
begin
  if new.status = 'completed' and old.status <> 'completed' then
    v_title := app.conn_title(new.connection_id);
    perform app.notify_conn_side(new.connection_id, 'company', 'connection_progress', 'Cập nhật tiến độ',
      '"' || v_title || '" đã đạt ' || new.target_percent || '% tiến độ.', 'milestone_' || new.connection_id || '_' || new.target_percent);
    perform app.notify_conn_side(new.connection_id, 'student', 'connection_progress', 'Cập nhật tiến độ',
      '"' || v_title || '" đã đạt ' || new.target_percent || '% tiến độ.', 'milestone_' || new.connection_id || '_' || new.target_percent);
  end if;
  return null;
end $$;

-- phía sinh viên báo cáo mốc, doanh nghiệp ghi giải ngân: mở UPDATE cho các bên, trigger kiểm tra ai đổi cột nào
drop policy if exists ms_update on public."ConnectionMilestone";
create policy ms_update on public."ConnectionMilestone" for update to authenticated
  using (app.is_connection_party(connection_id)) with check (app.is_connection_party(connection_id));

-- ---------------------------------------------------------------- 6. ĐÁNH GIÁ & HOÀN THÀNH (L-05)
create or replace function app.tg_review_conn_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.reviewer_side = 'company' then
    perform app.notify_conn_side(new.connection_id, 'student', 'connection_completed', 'Kết nối đã hoàn thành',
      app.conn_party_name(new.connection_id, 'company') || ' xác nhận hoàn thành "' || app.conn_title(new.connection_id)
      || '" và đánh giá ' || new.rating || '/5.',
      null, jsonb_build_object('rating', new.rating));
  end if;
  return null;
end $$;
drop trigger if exists trg_review_conn_after on public."ConnectionReview";
create trigger trg_review_conn_after after insert on public."ConnectionReview"
  for each row execute function app.tg_review_conn_after();

-- Doanh nghiệp hoàn thành kết nối: đổi trạng thái + ghi đánh giá trong CÙNG giao dịch.
-- SECURITY INVOKER: RLS (cr_update, rv_insert) và trigger vẫn kiểm tra như ghi thẳng bảng.
create or replace function public.complete_connection(
  p_id uuid, p_rating integer, p_comment text default null,
  p_deliverable_name text default null, p_outcome_summary text default null) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'Điểm đánh giá phải từ 1 đến 5 sao' using errcode = 'check_violation'; end if;
  update public."ConnectionRequest"
     set status = 'completed',
         deliverable_name = nullif(btrim(p_deliverable_name), ''),
         outcome_summary = nullif(btrim(p_outcome_summary), '')
   where id = p_id;
  if not found then
    raise exception 'Không tìm thấy kết nối hoặc bạn không có quyền' using errcode = 'P0002'; end if;
  insert into public."ConnectionReview"(connection_id, reviewer_side, reviewer_id, rating, comment)
  values (p_id, 'company', auth.uid(), p_rating::smallint, nullif(btrim(p_comment), ''));
end $$;
revoke all on function public.complete_connection(uuid, integer, text, text, text) from public, anon;
grant execute on function public.complete_connection(uuid, integer, text, text, text) to authenticated;

-- ---------------------------------------------------------------- 7. SỬA YÊU CẦU ĐANG CHỜ (L-06)
-- p: { message?, context_goal?, technical_proposal?, resources_support? } (khóa không có = giữ nguyên)
create or replace function public.update_connection_request(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_cr public."ConnectionRequest"; v_uid uuid := auth.uid(); v_ok boolean; v_ttl interval; v_prev text;
begin
  select * into v_cr from public."ConnectionRequest" where id = p_id for update;
  if not found or v_uid is null or not app.is_connection_party(p_id) then
    raise exception 'Không tìm thấy yêu cầu kết nối' using errcode = 'no_data_found'; end if;
  if v_cr.status <> 'pending' then
    raise exception 'Chỉ sửa được yêu cầu đang chờ phản hồi' using errcode = 'check_violation'; end if;
  v_ok := case when v_cr.direction = 'team_to_company' then app.is_conn_student_actor(v_cr.team_id, v_cr.applicant_id, v_uid)
               else app.owns_company(v_cr.company_id) end;
  if not coalesce(v_ok, false) then
    raise exception 'Chỉ bên gửi (trưởng nhóm hoặc chính sinh viên) được sửa yêu cầu' using errcode = 'insufficient_privilege'; end if;
  -- gửi lại: thời hạn phản hồi tính lại từ bây giờ, cùng độ dài đã chọn lúc gửi
  v_ttl := greatest(v_cr.expires_at - coalesce(v_cr.revised_at, v_cr.created_at), interval '1 day');
  v_prev := app.sys_on();
  update public."ConnectionRequest"
     set message            = case when p ? 'message' then nullif(btrim(p ->> 'message'), '') else message end,
         context_goal       = case when p ? 'context_goal' then nullif(btrim(p ->> 'context_goal'), '') else context_goal end,
         technical_proposal = case when p ? 'technical_proposal' then nullif(btrim(p ->> 'technical_proposal'), '') else technical_proposal end,
         resources_support  = case when p ? 'resources_support' then nullif(btrim(p ->> 'resources_support'), '') else resources_support end,
         revision_no = revision_no + 1, revised_at = now(), expires_at = now() + v_ttl
   where id = p_id;
  perform app.sys_off(v_prev);
end $$;
revoke all on function public.update_connection_request(uuid, jsonb) from public, anon;
grant execute on function public.update_connection_request(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------- 8. VIEW
-- B-11 + L-15: nối LEFT với bài toán (có thể không có, hoặc đã ẩn / xóa); tiêu đề = bài toán hoặc sản phẩm.
-- Tiến độ tính bằng truy vấn con theo từng kết nối (không gom cả bảng như view ConnectionProgress).
drop view if exists public."ConnectionDashboard";
create view public."ConnectionDashboard" with (security_invoker = true) as
select cr.id, cr.status, cr.phase, cr.direction, cr.applicant_type,
       case when cr.problem_id is null then 'product' else 'problem' end as target,
       cr.problem_id, cr.team_id, cr.applicant_id, cr.item_id, cr.requested_by, cr.company_id,
       coalesce(po.title, ip.title) as title,
       po.title as problem_title,
       (po.deleted_at is not null) as problem_deleted,
       (po.hidden_at is not null) as problem_hidden,
       c.name as company_name, c.owner_id as company_owner_id, c.logo_url as company_logo_url,
       coalesce(t.name, ap.full_name) as applicant_name,
       ip.title as item_title,
       cr.revision_no, cr.created_at, cr.updated_at, cr.expires_at, cr.responded_at, cr.started_at,
       cr.proposal_approved_at, cr.expected_end_at, cr.ended_at, cr.ended_by,
       coalesce(pg.progress_percent, 0)::smallint as progress_percent,
       rv.rating as company_rating,
       case when cr.responded_at is not null then extract(day from cr.responded_at - cr.created_at)::int end as response_days,
       case when cr.ended_at is not null and cr.started_at is not null
            then extract(day from cr.ended_at - cr.started_at)::int end as execution_days,
       (cr.status = 'in_progress' and cr.expected_end_at < now()) as is_overdue
  from public."ConnectionRequest" cr
  join public."Company" c on c.id = cr.company_id
  left join public."Post" po on po.id = cr.problem_id
  left join public."StudentTeam" t on t.id = cr.team_id
  left join public."Profile" ap on ap.id = cr.applicant_id
  left join public."Post" ip on ip.id = cr.item_id
  left join lateral (select max(m.target_percent) filter (where m.status = 'completed') as progress_percent
                       from public."ConnectionMilestone" m where m.connection_id = cr.id) pg on true
  left join public."ConnectionReview" rv on rv.connection_id = cr.id and rv.reviewer_side = 'company';

create or replace view public."FieldInterest" with (security_invoker = true) as
select t.id as tag_id, t.name as field_name,
       count(distinct po.id) filter (where po.post_type = 'business_problem' and po.review_status = 'approved' and po.deleted_at is null) as approved_problems,
       count(distinct cr.id) filter (where cr.direction = 'company_to_team') as company_initiated_requests
  from public."Tag" t
  left join public."PostTag" pt on pt.tag_id = t.id
  left join public."Post" po on po.id = pt.post_id
  left join public."ConnectionRequest" cr on cr.problem_id = po.id or (cr.problem_id is null and cr.item_id = po.id)
 where t.tag_kind = 'field' and t.is_active
 group by t.id, t.name;

revoke all on public."ConnectionDashboard" from anon, public;
grant select on public."ConnectionDashboard" to authenticated;
