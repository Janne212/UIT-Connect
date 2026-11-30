-- =====================================================================================
-- UIT CONNECT — schema_v1_1_logic.sql   (chạy SAU schema_v1_1_tables.sql)
-- Gồm: hàm tiện ích, trigger nghiệp vụ, RPC, hàm định kỳ (pg_cron), grant và RLS.
-- Yêu cầu: PostgreSQL 15+, Supabase (có sẵn schema auth, auth.uid(), role anon / authenticated).
--
-- Quy ước kỹ thuật
--  * auth.uid() IS NULL  => lệnh do hệ thống chạy (service_role, cron, migration) => bỏ qua kiểm tra quyền người dùng.
--  * Cờ phiên 'app.sys' = '1' (set_config ... is_local) => hàm SECURITY DEFINER của hệ thống được phép ghi cột bị khóa.
--  * Hàm SECURITY DEFINER đều đặt search_path = public và gọi hàm khác bằng tên đầy đủ app.*.
--  * Các đường dẫn link_path trong Notification là giả định ('/connections/<id>'...) [XÁC NHẬN] với frontend.
-- =====================================================================================

-- ---------------------------------------------------------------- 0. THAM SỐ BỔ SUNG
insert into public."SystemSetting" (setting_key, value, description) values
  ('max_pending_applications',      '2',  'Số đề xuất (pending) tối đa của một sinh viên cùng lúc (FAQ: tối đa 2 bài toán)'),
  ('default_project_days',          '70', 'Số ngày thực hiện dự kiến khi bài toán không khai báo estimated_duration_days (10 tuần)'),
  ('problem_deadline_reminder_days','7',  'Nhắc doanh nghiệp khi bài toán còn N ngày nhận kết nối')
on conflict (setting_key) do nothing;

-- ---------------------------------------------------------------- 1. HÀM TIỆN ÍCH
create or replace function app.sys_on() returns text language plpgsql as $$
declare v_prev text := coalesce(current_setting('app.sys', true), '');
begin perform set_config('app.sys', '1', true); return v_prev; end $$;

create or replace function app.sys_off(p_prev text) returns void language plpgsql as $$
begin perform set_config('app.sys', coalesce(p_prev, ''), true); end $$;

create or replace function app.is_system() returns boolean language sql as $$
  select auth.uid() is null or coalesce(current_setting('app.sys', true), '') = '1' $$;

create or replace function app.setting_json(p_key text) returns jsonb language sql stable as $$
  select value from public."SystemSetting" where setting_key = p_key $$;

create or replace function app.my_role() returns public."UserRole"
language sql stable security definer set search_path = public as $$
  select role from public."Profile" where id = auth.uid() $$;

create or replace function app.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('lecturer','admin') from public."Profile" where id = auth.uid()), false) $$;

create or replace function app.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public."Profile" where id = auth.uid()), false) $$;

create or replace function app.is_team_member(p_team uuid, p_profile uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."TeamMember"
                 where team_id = p_team and profile_id = p_profile and membership_status = 'active') $$;

create or replace function app.is_team_leader(p_team uuid, p_profile uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."TeamMember"
                 where team_id = p_team and profile_id = p_profile
                   and member_role = 'leader' and membership_status = 'active') $$;

create or replace function app.owns_company(p_company uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."Company" where id = p_company and owner_id = auth.uid()) $$;

create or replace function app.owns_problem(p_problem uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."BusinessProblem" bp join public."Company" c on c.id = bp.company_id
                 where bp.id = p_problem and c.owner_id = auth.uid()) $$;

create or replace function app.owns_post(p_post uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."Post" where id = p_post and created_by = auth.uid()) $$;

create or replace function app.is_connection_party(p_conn uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."ConnectionRequest" cr
                 where cr.id = p_conn
                   and (cr.requested_by = auth.uid() or cr.applicant_id = auth.uid()
                        or (cr.team_id is not null and app.is_team_member(cr.team_id))
                        or app.owns_problem(cr.problem_id)))
      or exists (select 1 from public."ConnectionParticipant" cp
                 where cp.connection_id = p_conn and cp.profile_id = auth.uid()) $$;

create or replace function app.owns_connection_problem(p_conn uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."ConnectionRequest" cr
                 where cr.id = p_conn and app.owns_problem(cr.problem_id)) $$;

-- bên nhận yêu cầu: doanh nghiệp (team_to_company) hoặc trưởng nhóm / cá nhân (company_to_team)
create or replace function app.cr_receiver(p_conn uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case when cr.direction = 'team_to_company'
              then (select c.owner_id from public."BusinessProblem" bp join public."Company" c on c.id = bp.company_id
                    where bp.id = cr.problem_id)
              else coalesce(cr.applicant_id,
                            (select tm.profile_id from public."TeamMember" tm
                             where tm.team_id = cr.team_id and tm.member_role = 'leader' and tm.membership_status = 'active'))
         end
  from public."ConnectionRequest" cr where cr.id = p_conn $$;

create or replace function app.notify(
  p_recipient uuid, p_type public."NotificationType", p_title text, p_body text default null,
  p_link text default null, p_conn uuid default null, p_post uuid default null,
  p_team uuid default null, p_dedupe text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_recipient is null then return; end if;
  insert into public."Notification"(recipient_id, type, title, body, link_path, connection_id, post_id, team_id, dedupe_key, email_status)
  values (p_recipient, p_type, p_title, p_body, p_link, p_conn, p_post, p_team, p_dedupe,
          case when p_type in ('team_invitation_accepted','team_member_joined','system')
               then 'not_required' else 'pending' end::public."EmailStatus")
  on conflict do nothing;
end $$;

-- ---------------------------------------------------------------- 2. TRIGGER TỔNG QUÁT
create or replace function app.tg_set_updated_at() returns trigger language plpgsql as $$
begin
  if (to_jsonb(new) - array['updated_at','view_count','search_tsv'])
     is distinct from (to_jsonb(old) - array['updated_at','view_count','search_tsv']) then
    new.updated_at := now();
  end if;
  return new;
end $$;

create trigger trg_profile_updated  before update on public."Profile"       for each row execute function app.tg_set_updated_at();
create trigger trg_setting_updated  before update on public."SystemSetting" for each row execute function app.tg_set_updated_at();
create trigger trg_company_updated  before update on public."Company"       for each row execute function app.tg_set_updated_at();
create trigger trg_team_updated     before update on public."StudentTeam"   for each row execute function app.tg_set_updated_at();
create trigger trg_post_updated     before update on public."Post"          for each row execute function app.tg_set_updated_at();
create trigger trg_cr_updated       before update on public."ConnectionRequest" for each row execute function app.tg_set_updated_at();

-- nhãn đúng nhóm: ProfileTag / CompanyTag / PostTag
create or replace function app.tg_check_tag_kind() returns trigger language plpgsql as $$
declare v_kind text;
begin
  select tag_kind::text into v_kind from public."Tag" where id = new.tag_id;
  if not (v_kind = any (string_to_array(tg_argv[0], ','))) then
    raise exception 'Nhãn nhóm "%" không hợp lệ cho %, chỉ chấp nhận: %', v_kind, tg_table_name, tg_argv[0]
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger trg_profiletag_kind before insert or update on public."ProfileTag"
  for each row execute function app.tg_check_tag_kind('skill,programming_language,technology,foreign_language');
create trigger trg_companytag_kind before insert or update on public."CompanyTag"
  for each row execute function app.tg_check_tag_kind('field,technology,solution,industry');
create trigger trg_posttag_kind before insert or update on public."PostTag"
  for each row execute function app.tg_check_tag_kind('field,skill,programming_language,technology');

-- cờ chỉ giảng viên / quản trị được đặt
create or replace function app.tg_staff_only_flag() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_col text := tg_argv[0];
  v_new boolean := coalesce((to_jsonb(new) ->> v_col)::boolean, false);
  v_old boolean := false;
begin
  if tg_op = 'UPDATE' then v_old := coalesce((to_jsonb(old) ->> v_col)::boolean, false); end if;
  if v_new is distinct from v_old and not app.is_system() and not app.is_staff() then
    raise exception 'Chỉ giảng viên hoặc quản trị viên được đặt %', v_col using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;

create trigger trg_achievement_featured before insert or update on public."ProfileAchievement"
  for each row execute function app.tg_staff_only_flag('is_featured');
create trigger trg_cr_showcase before insert or update on public."ConnectionRequest"
  for each row execute function app.tg_staff_only_flag('is_showcase');
create trigger trg_review_featured before insert or update on public."ConnectionReview"
  for each row execute function app.tg_staff_only_flag('is_featured');

-- ---------------------------------------------------------------- 3. TÀI KHOẢN
-- Đăng ký (màn 2, 3): tạo Profile (+ Company) từ metadata của auth.users. Không cho tự chọn lecturer/admin.
create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_meta  jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_email text  := lower(coalesce(new.email, ''));
  v_role  public."UserRole" := case when v_meta ->> 'role' = 'company' then 'company' else 'student' end;
  v_code  text  := case when v_email ~ '^[0-9]{6,12}@gm\.uit\.edu\.vn$' then split_part(v_email, '@', 1) end;
  v_ok    boolean := coalesce((v_meta ->> 'accepted_terms')::boolean, false);
  v_name  text;
begin
  v_name := coalesce(nullif(btrim(v_meta ->> 'full_name'), ''), nullif(btrim(v_meta ->> 'company_name'), ''),
                     nullif(split_part(v_email, '@', 1), ''), 'Người dùng');
  insert into public."Profile"(id, role, full_name, faculty_id, major, cohort, student_code, contact_email, phone,
                               terms_version_accepted, privacy_version_accepted, consented_at)
  values (new.id, v_role, v_name,
          (select f.id from public."Faculty" f
            where f.code = v_meta ->> 'faculty_code' or lower(f.name) = lower(v_meta ->> 'faculty_name') limit 1),
          nullif(v_meta ->> 'major', ''), nullif(v_meta ->> 'cohort', ''),
          case when v_role = 'student' then v_code end,
          nullif(v_email, ''), nullif(v_meta ->> 'phone', ''),
          case when v_ok then app.setting_json('terms_version') #>> '{}' end,
          case when v_ok then app.setting_json('privacy_version') #>> '{}' end,
          case when v_ok then now() end);
  if v_role = 'company' and nullif(btrim(v_meta ->> 'company_name'), '') is not null then
    insert into public."Company"(owner_id, name, contact_email, phone, website)
    values (new.id, btrim(v_meta ->> 'company_name'), v_email, nullif(v_meta ->> 'phone', ''),
            nullif(v_meta ->> 'website', ''));
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function app.handle_new_user();

create or replace function app.tg_profile_guard() returns trigger language plpgsql as $$
begin
  if not app.is_system() and not app.is_admin() then
    if (new.role, new.student_code, new.is_active) is distinct from (old.role, old.student_code, old.is_active) then
      raise exception 'Không được tự đổi role, MSSV hoặc trạng thái tài khoản' using errcode = 'insufficient_privilege';
    end if;
  end if;
  return new;
end $$;
create trigger trg_profile_guard before update on public."Profile" for each row execute function app.tg_profile_guard();

create or replace function app.tg_company_owner_role() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public."Profile" where id = new.owner_id and role = 'company') then
    raise exception 'Chủ doanh nghiệp phải là tài khoản có role = company' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger trg_company_owner before insert or update of owner_id on public."Company"
  for each row execute function app.tg_company_owner_role();

-- ---------------------------------------------------------------- 4. NHÓM SINH VIÊN
create or replace function app.tg_team_before_insert() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public."Profile" where id = new.created_by and role = 'student') then
    raise exception 'Chỉ sinh viên được tạo nhóm' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger trg_team_before_insert before insert on public."StudentTeam" for each row execute function app.tg_team_before_insert();

-- người tạo tự động là trưởng nhóm
create or replace function app.tg_team_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_prev text := app.sys_on();
begin
  insert into public."TeamMember"(team_id, profile_id, member_role, membership_status, joined_at)
  values (new.id, new.created_by, 'leader', 'active', now());
  perform app.sys_off(v_prev);
  return null;
end $$;
create trigger trg_team_after_insert after insert on public."StudentTeam" for each row execute function app.tg_team_after_insert();

create or replace function app.tg_teammember_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sys boolean := app.is_system();
  v_ok  boolean;
begin
  if tg_op = 'INSERT' then
    if new.membership_status = 'invited' then
      if not exists (select 1 from public."Profile" where id = new.profile_id and role = 'student') then
        raise exception 'Chỉ mời được tài khoản sinh viên' using errcode = 'check_violation';
      end if;
      if not v_sys and not app.is_team_leader(new.team_id, v_uid) then
        raise exception 'Chỉ trưởng nhóm được mời thành viên' using errcode = 'insufficient_privilege';
      end if;
      new.member_role  := 'member';
      new.invited_by   := coalesce(new.invited_by, v_uid);
      new.invited_at   := coalesce(new.invited_at, now());
      new.expires_at   := coalesce(new.expires_at, new.invited_at + make_interval(days => app.setting_int('team_invite_ttl_days', 7)));
    elsif new.membership_status = 'active' then
      if not v_sys then
        raise exception 'Chỉ vào nhóm bằng lời mời hoặc mã tham gia' using errcode = 'insufficient_privilege';
      end if;
      new.joined_at := coalesce(new.joined_at, now());
    elsif not v_sys then
      raise exception 'Trạng thái ban đầu không hợp lệ' using errcode = 'check_violation';
    end if;
    return new;
  end if;

  -- UPDATE
  if (new.team_id, new.profile_id) is distinct from (old.team_id, old.profile_id) then
    raise exception 'Không được đổi nhóm hoặc người dùng của dòng thành viên' using errcode = 'check_violation';
  end if;
  if new.membership_status is distinct from old.membership_status then
    v_ok := case old.membership_status
              when 'invited' then new.membership_status in ('active','declined','revoked','expired')
              when 'active'  then new.membership_status = 'left'
              else new.membership_status in ('invited','active') end;
    if not v_ok then
      raise exception 'Không thể chuyển trạng thái thành viên % -> %', old.membership_status, new.membership_status
        using errcode = 'check_violation';
    end if;
    if old.member_role = 'leader' and new.membership_status = 'left' then
      raise exception 'Hãy chuyển quyền trưởng nhóm trước khi rời nhóm' using errcode = 'check_violation';
    end if;
    if not v_sys then
      if old.membership_status = 'invited' and new.membership_status in ('active','declined') then
        if v_uid is distinct from new.profile_id then raise exception 'Chỉ người được mời mới phản hồi lời mời' using errcode = 'insufficient_privilege'; end if;
      elsif new.membership_status = 'revoked' or (new.membership_status = 'invited') then
        if not app.is_team_leader(new.team_id, v_uid) then raise exception 'Chỉ trưởng nhóm được thu hồi/mời lại' using errcode = 'insufficient_privilege'; end if;
      elsif new.membership_status = 'left' then
        if v_uid is distinct from new.profile_id and not app.is_team_leader(new.team_id, v_uid) then
          raise exception 'Không có quyền cho thành viên rời nhóm' using errcode = 'insufficient_privilege'; end if;
      else
        raise exception 'Thao tác này chỉ do hệ thống thực hiện' using errcode = 'insufficient_privilege';
      end if;
    end if;
    case new.membership_status
      when 'invited' then
        new.invited_by := coalesce(v_uid, new.invited_by); new.invited_at := now();
        new.expires_at := now() + make_interval(days => app.setting_int('team_invite_ttl_days', 7));
        new.responded_at := null; new.joined_at := null; new.left_at := null; new.member_role := 'member';
      when 'active'   then new.joined_at := now(); new.left_at := null;
                           if old.membership_status = 'invited' then new.responded_at := now(); end if;
      when 'declined' then new.responded_at := now();
      when 'left'     then new.left_at := now();
      else null;
    end case;
  elsif new.member_role is distinct from old.member_role and not v_sys then
    raise exception 'Dùng transfer_team_leadership() để chuyển quyền trưởng nhóm' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger trg_teammember_before before insert or update on public."TeamMember"
  for each row execute function app.tg_teammember_before();

create or replace function app.tg_teammember_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_team text; v_name text; v_leader uuid;
begin
  select name into v_team from public."StudentTeam" where id = new.team_id;
  select full_name into v_name from public."Profile" where id = new.profile_id;
  if new.membership_status = 'invited' and (tg_op = 'INSERT' or old.membership_status <> 'invited') then
    perform app.notify(new.profile_id, 'team_invitation_received', 'Lời mời vào nhóm ' || v_team,
                       'Bạn được mời tham gia nhóm ' || v_team, '/teams/' || new.team_id, null, null, new.team_id);
  elsif new.membership_status = 'active' and tg_op = 'UPDATE' and old.membership_status <> 'active' then
    if old.membership_status = 'invited' then
      perform app.notify(new.invited_by, 'team_invitation_accepted', v_name || ' đã nhận lời mời',
                         v_name || ' đã tham gia nhóm ' || v_team, '/teams/' || new.team_id, null, null, new.team_id);
    else
      select profile_id into v_leader from public."TeamMember"
       where team_id = new.team_id and member_role = 'leader' and membership_status = 'active';
      perform app.notify(v_leader, 'team_member_joined', v_name || ' đã tham gia nhóm',
                         v_name || ' vào nhóm ' || v_team || ' bằng mã tham gia', '/teams/' || new.team_id, null, null, new.team_id);
    end if;
  elsif new.membership_status = 'active' and tg_op = 'INSERT' and new.member_role = 'member' then
    select profile_id into v_leader from public."TeamMember"
     where team_id = new.team_id and member_role = 'leader' and membership_status = 'active';
    perform app.notify(v_leader, 'team_member_joined', v_name || ' đã tham gia nhóm',
                       v_name || ' vào nhóm ' || v_team || ' bằng mã tham gia', '/teams/' || new.team_id, null, null, new.team_id);
  end if;
  return null;
end $$;
create trigger trg_teammember_notify after insert or update on public."TeamMember"
  for each row execute function app.tg_teammember_notify();

create or replace function app.tg_itemmember_check() returns trigger language plpgsql as $$
begin
  if not app.is_team_member(new.team_id, new.profile_id) then
    raise exception 'Tác giả phải là thành viên đang hoạt động của nhóm' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger trg_itemmember_check before insert on public."ItemMember" for each row execute function app.tg_itemmember_check();

create or replace function app.tg_achievement_team() returns trigger language plpgsql as $$
begin
  if new.team_id is not null and not exists (
       select 1 from public."TeamMember" where team_id = new.team_id and profile_id = new.profile_id
                                          and membership_status in ('active','left')) then
    raise exception 'Chỉ gắn thành tích với nhóm mà bạn từng là thành viên' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger trg_achievement_team before insert or update of team_id on public."ProfileAchievement"
  for each row execute function app.tg_achievement_team();

-- ---------------------------------------------------------------- 5. BÀI ĐĂNG & DUYỆT BÀI
create or replace function app.tg_post_before_insert() returns trigger language plpgsql as $$
declare v_role public."UserRole";
begin
  select role into v_role from public."Profile" where id = new.created_by;
  if v_role is null or v_role not in ('company','student') or (new.post_type = 'business_problem') <> (v_role = 'company') then
    raise exception 'Doanh nghiệp chỉ đăng bài toán; sinh viên chỉ đăng project/product/paper' using errcode = 'check_violation';
  end if;
  if not app.is_system() then
    new.review_status := 'pending_review'; new.published_at := null; new.view_count := 0;
  end if;
  return new;
end $$;
create trigger trg_post_before_insert before insert on public."Post" for each row execute function app.tg_post_before_insert();

create or replace function app.tg_post_guard() returns trigger language plpgsql as $$
begin
  if not app.is_system() and
     (new.post_type, new.post_code, new.created_by, new.review_status, new.published_at, new.view_count)
     is distinct from (old.post_type, old.post_code, old.created_by, old.review_status, old.published_at, old.view_count) then
    raise exception 'Không được sửa loại bài, mã bài, chủ bài, trạng thái duyệt hoặc lượt xem' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger trg_post_guard before update on public."Post" for each row execute function app.tg_post_guard();

-- mỗi bài mới tự có lượt duyệt số 1
create or replace function app.tg_post_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public."PostReview"(post_id, submission_no, submitted_by) values (new.id, 1, new.created_by);
  return null;
end $$;
create trigger trg_post_after_insert after insert on public."Post" for each row execute function app.tg_post_after_insert();

create or replace function app.tg_review_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_max smallint; v_status public."PostReviewStatus"; v_allow boolean; v_uid uuid := auth.uid(); v_role public."UserRole";
begin
  if tg_op = 'INSERT' then
    select max(submission_no) into v_max from public."PostReview" where post_id = new.post_id;
    if v_max is not null then
      select status, allow_resubmit into v_status, v_allow
        from public."PostReview" where post_id = new.post_id and submission_no = v_max;
      if v_status = 'pending_review' then raise exception 'Bài đang chờ duyệt' using errcode = 'check_violation'; end if;
      if v_status = 'approved' then raise exception 'Bài đã được duyệt' using errcode = 'check_violation'; end if;
      if v_status = 'rejected' and not v_allow then
        raise exception 'Giảng viên không cho phép gửi duyệt lại' using errcode = 'check_violation'; end if;
    end if;
    new.submission_no := coalesce(v_max, 0) + 1;
    new.status := 'pending_review'; new.decided_at := null; new.reviewer_id := null;
    new.reason_option_id := null; new.reason_note := null;
    return new;
  end if;

  if (new.post_id, new.submission_no) is distinct from (old.post_id, old.submission_no) then
    raise exception 'Không được đổi bài hoặc số lần gửi' using errcode = 'check_violation';
  end if;
  if old.status <> 'pending_review' then
    raise exception 'Lượt duyệt đã chốt, không thể sửa' using errcode = 'check_violation';
  end if;
  if new.status <> 'pending_review' then
    new.decided_at := coalesce(new.decided_at, now());
    if new.status in ('approved','rejected') then
      if not app.is_system() then
        if not app.is_staff() then raise exception 'Chỉ giảng viên được duyệt bài' using errcode = 'insufficient_privilege'; end if;
        new.reviewer_id := v_uid;
      end if;
      select role into v_role from public."Profile" where id = new.reviewer_id;
      if new.reviewer_id is not null and v_role not in ('lecturer','admin') then
        raise exception 'Người duyệt phải là giảng viên hoặc quản trị viên' using errcode = 'check_violation'; end if;
    elsif new.status = 'expired' and not app.is_system() then
      raise exception 'Trạng thái expired do hệ thống đặt' using errcode = 'insufficient_privilege';
    end if;
    if new.reason_option_id is not null and not exists (
         select 1 from public."ReasonOption" where id = new.reason_option_id and reason_context = 'post_rejection') then
      raise exception 'Lý do không thuộc nhóm từ chối bài đăng' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
create trigger trg_review_before before insert or update on public."PostReview" for each row execute function app.tg_review_before();

create or replace function app.tg_review_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_prev text; v_title text; v_author uuid;
begin
  if new.submission_no = (select max(submission_no) from public."PostReview" where post_id = new.post_id) then
    v_prev := app.sys_on();
    update public."Post"
       set review_status = new.status,
           published_at = case when new.status = 'approved' then coalesce(published_at, new.decided_at) else published_at end
     where id = new.post_id;
    perform app.sys_off(v_prev);
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    select title, created_by into v_title, v_author from public."Post" where id = new.post_id;
    if new.status = 'approved' then
      perform app.notify(v_author, 'review_approved', 'Bài đăng đã được duyệt',
                         '"' || v_title || '" đã được giảng viên duyệt và hiển thị công khai.', '/posts/' || new.post_id, null, new.post_id);
    elsif new.status = 'rejected' then
      perform app.notify(v_author, 'review_rejected', 'Bài đăng bị từ chối',
                         'Lý do: ' || coalesce(new.reason_note, ''), '/posts/' || new.post_id, null, new.post_id);
    elsif new.status = 'expired' then
      perform app.notify(v_author, 'review_expired', 'Bài đăng quá hạn duyệt',
                         '"' || v_title || '" chưa được duyệt trong thời hạn. Hãy gửi duyệt lại.', '/posts/' || new.post_id, null, new.post_id);
    end if;
  end if;
  return null;
end $$;
create trigger trg_review_after after insert or update on public."PostReview" for each row execute function app.tg_review_after();

create or replace function app.tg_item_before() returns trigger language plpgsql as $$
declare v_creator uuid;
begin
  select created_by into v_creator from public."Post" where id = new.id;
  if not app.is_team_member(new.team_id, v_creator) then
    raise exception 'Người đăng phải là thành viên đang hoạt động của nhóm' using errcode = 'check_violation';
  end if;
  if new.faculty_id is null then
    select faculty_id into new.faculty_id from public."Profile" where id = v_creator;
  end if;
  if new.advisor_id is not null and not exists (select 1 from public."Profile" where id = new.advisor_id and role = 'lecturer') then
    raise exception 'Giảng viên hướng dẫn phải có role = lecturer' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger trg_item_before before insert or update on public."PortfolioItem" for each row execute function app.tg_item_before();

create or replace function app.tg_problem_before() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public."Post" p join public."Company" c on c.owner_id = p.created_by
                 where p.id = new.id and c.id = new.company_id) then
    raise exception 'Bài toán phải thuộc doanh nghiệp của người đăng' using errcode = 'check_violation';
  end if;
  if tg_op = 'INSERT' then
    if new.deadline_on < current_date then raise exception 'Thời hạn không được ở quá khứ' using errcode = 'check_violation'; end if;
    if not app.is_system() then new.solve_status := 'open'; end if;
  elsif new.solve_status is distinct from old.solve_status and not app.is_system() then
    raise exception 'solve_status do hệ thống cập nhật' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger trg_problem_before before insert or update on public."BusinessProblem" for each row execute function app.tg_problem_before();

-- ---------------------------------------------------------------- 6. KẾT NỐI
create or replace function app.tg_cr_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_owner uuid; v_status public."PostReviewStatus"; v_hidden timestamptz; v_deleted timestamptz;
  v_deadline date; v_solve public."SolveStatus"; v_pending int;
begin
  if app.is_system() then return new; end if;
  select p.review_status, p.hidden_at, p.deleted_at, bp.deadline_on, bp.solve_status, c.owner_id
    into v_status, v_hidden, v_deleted, v_deadline, v_solve, v_owner
    from public."BusinessProblem" bp join public."Post" p on p.id = bp.id join public."Company" c on c.id = bp.company_id
   where bp.id = new.problem_id;
  if v_status <> 'approved' or v_hidden is not null or v_deleted is not null then
    raise exception 'Bài toán chưa mở nhận kết nối' using errcode = 'check_violation'; end if;
  if v_deadline < current_date then raise exception 'Bài toán đã hết hạn nhận kết nối' using errcode = 'check_violation'; end if;
  if v_solve <> 'open' then raise exception 'Bài toán đã có kết nối đang thực hiện hoặc đã giải quyết' using errcode = 'check_violation'; end if;
  if new.requested_by is distinct from v_uid then
    raise exception 'requested_by phải là người đang đăng nhập' using errcode = 'insufficient_privilege'; end if;

  if new.direction = 'team_to_company' then
    if new.applicant_type = 'team' then
      if not app.is_team_member(new.team_id, v_uid) then
        raise exception 'Chỉ thành viên nhóm được gửi yêu cầu thay mặt nhóm' using errcode = 'insufficient_privilege'; end if;
    elsif new.applicant_id is distinct from v_uid then
      raise exception 'Kết nối cá nhân phải do chính người đó gửi' using errcode = 'insufficient_privilege';
    end if;
    if app.my_role() <> 'student' then raise exception 'Chỉ sinh viên gửi đề xuất tới bài toán' using errcode = 'insufficient_privilege'; end if;
    select count(*) into v_pending from public."ConnectionRequest"
     where requested_by = v_uid and direction = 'team_to_company' and status = 'pending';
    if v_pending >= app.setting_int('max_pending_applications', 2) then
      raise exception 'Bạn đã có % đề xuất đang chờ phản hồi (tối đa)', v_pending using errcode = 'check_violation'; end if;
  else
    if v_uid is distinct from v_owner then
      raise exception 'Chỉ doanh nghiệp đăng bài toán mới được chủ động kết nối' using errcode = 'insufficient_privilege'; end if;
  end if;
  if new.item_id is not null and new.applicant_type = 'individual' and not exists (
       select 1 from public."PortfolioItem" i where i.id = new.item_id and app.is_team_member(i.team_id, new.applicant_id)) then
    raise exception 'Sản phẩm giới thiệu phải thuộc nhóm của người gửi' using errcode = 'check_violation'; end if;

  new.status := 'pending'; new.responded_at := null; new.responded_by := null; new.started_at := null;
  new.expected_end_at := null; new.ended_at := null; new.reason_option_id := null; new.reason_note := null;
  new.deliverable_name := null; new.outcome_summary := null; new.reminder_sent_at := null;
  return new;
end $$;
create trigger trg_cr_before_insert before insert on public."ConnectionRequest" for each row execute function app.tg_cr_before_insert();

create or replace function app.tg_cr_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_title text;
begin
  select title into v_title from public."Post" where id = new.problem_id;
  perform app.notify(app.cr_receiver(new.id), 'connection_received', 'Yêu cầu kết nối mới',
                     'Có yêu cầu kết nối tới "' || v_title || '".', '/connections/' || new.id, new.id);
  return null;
end $$;
create trigger trg_cr_after_insert after insert on public."ConnectionRequest" for each row execute function app.tg_cr_after_insert();

create or replace function app.tg_cr_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_sys boolean := app.is_system(); v_owner uuid; v_est integer;
  v_company boolean; v_team boolean; v_receiver boolean;
begin
  if (new.problem_id, new.applicant_type, new.team_id, new.applicant_id, new.direction, new.requested_by)
     is distinct from (old.problem_id, old.applicant_type, old.team_id, old.applicant_id, old.direction, old.requested_by) then
    raise exception 'Không được đổi đối tượng của yêu cầu kết nối' using errcode = 'check_violation'; end if;

  if new.status = old.status then
    if not v_sys and (new.responded_at, new.responded_by, new.started_at, new.expected_end_at, new.ended_at, new.expires_at)
       is distinct from (old.responded_at, old.responded_by, old.started_at, old.expected_end_at, old.ended_at, old.expires_at) then
      raise exception 'Các mốc thời gian của vòng đời do hệ thống quản lý' using errcode = 'insufficient_privilege'; end if;
    return new;
  end if;

  select c.owner_id, bp.estimated_duration_days into v_owner, v_est
    from public."BusinessProblem" bp join public."Company" c on c.id = bp.company_id where bp.id = new.problem_id;
  v_company  := v_uid is not null and v_uid = v_owner;
  v_team     := v_uid is not null and (new.applicant_id = v_uid or (new.team_id is not null and app.is_team_leader(new.team_id, v_uid)));
  v_receiver := case when new.direction = 'team_to_company' then v_company else v_team end;

  if old.status = 'pending' then
    if new.status = 'in_progress' then
      if not v_sys and not v_receiver then raise exception 'Chỉ bên nhận yêu cầu mới được chấp nhận' using errcode = 'insufficient_privilege'; end if;
      new.responded_by := v_uid; new.responded_at := now(); new.started_at := now();
      new.expected_end_at := coalesce(new.expected_end_at,
        now() + make_interval(days => coalesce(v_est, app.setting_int('default_project_days', 70))));
    elsif new.status = 'rejected' then
      if not v_sys and not v_receiver then raise exception 'Chỉ bên nhận yêu cầu mới được từ chối' using errcode = 'insufficient_privilege'; end if;
      new.responded_by := v_uid; new.responded_at := now();
    elsif new.status = 'expired' then
      if not v_sys then raise exception 'Trạng thái expired do hệ thống đặt' using errcode = 'insufficient_privilege'; end if;
    elsif new.status = 'withdrawn' then
      if not v_sys and v_uid is distinct from new.requested_by then
        raise exception 'Chỉ người gửi mới được rút yêu cầu' using errcode = 'insufficient_privilege'; end if;
      new.ended_at := now();
    else
      raise exception 'Không thể chuyển pending -> %', new.status using errcode = 'check_violation';
    end if;
  elsif old.status = 'in_progress' then
    if new.status = 'completed' then
      if not v_sys and not v_company then raise exception 'Chỉ doanh nghiệp được hoàn thành kết nối' using errcode = 'insufficient_privilege'; end if;
      if not exists (select 1 from public."ConnectionMilestone" where connection_id = new.id)
         or exists (select 1 from public."ConnectionMilestone" where connection_id = new.id and status <> 'completed') then
        raise exception 'Cần hoàn tất mọi mốc tiến độ trước khi hoàn thành kết nối' using errcode = 'check_violation'; end if;
      new.ended_at := now();
    elsif new.status = 'cancelled' then
      if not v_sys and not (v_company or v_team) then raise exception 'Không có quyền hủy kết nối' using errcode = 'insufficient_privilege'; end if;
      new.ended_at := now();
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
create trigger trg_cr_before_update before update on public."ConnectionRequest" for each row execute function app.tg_cr_before_update();

create or replace function app.tg_cr_after_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := auth.uid(); v_prev text; v_title text; v_pct integer; v_seq integer := 0; r record;
  v_link text := '/connections/' || new.id;
begin
  if new.status is not distinct from old.status then return null; end if;
  select title into v_title from public."Post" where id = new.problem_id;

  if new.status = 'in_progress' then
    -- người tham gia (mỗi sinh viên tối đa 1 kết nối đang thực hiện: kiểm tra ở trigger ConnectionParticipant)
    if new.applicant_type = 'team' then
      insert into public."ConnectionParticipant"(connection_id, profile_id, participant_role, invited_by)
      select new.id, tm.profile_id, 'member'::public."ParticipantRole", coalesce(v_actor, new.requested_by)
        from public."TeamMember" tm where tm.team_id = new.team_id and tm.membership_status = 'active';
    else
      insert into public."ConnectionParticipant"(connection_id, profile_id, participant_role, invited_by)
      values (new.id, new.applicant_id, 'member', coalesce(v_actor, new.requested_by));
    end if;
    insert into public."ConnectionParticipant"(connection_id, profile_id, participant_role, invited_by)
    select new.id, c.owner_id, 'company_rep'::public."ParticipantRole", coalesce(v_actor, new.requested_by)
      from public."BusinessProblem" bp join public."Company" c on c.id = bp.company_id where bp.id = new.problem_id
    on conflict do nothing;
    insert into public."ConnectionParticipant"(connection_id, profile_id, participant_role, invited_by)
    select new.id, i.advisor_id, 'advisor'::public."ParticipantRole", coalesce(v_actor, new.requested_by)
      from public."PortfolioItem" i where i.id = new.item_id and i.advisor_id is not null
    on conflict do nothing;
    -- mốc tiến độ mặc định (50/75/100)
    for v_pct in select val::integer from jsonb_array_elements_text(app.setting_json('default_milestones')) as t(val) order by val::integer loop
      v_seq := v_seq + 1;
      insert into public."ConnectionMilestone"(connection_id, seq, title, target_percent)
      values (new.id, v_seq, 'Mốc ' || v_pct || '% tiến độ', v_pct);
    end loop;
    perform app.notify(new.requested_by, 'connection_accepted', 'Yêu cầu kết nối được chấp nhận',
                       '"' || v_title || '" đã chuyển sang giai đoạn thực hiện.', v_link, new.id);
  elsif new.status = 'rejected' then
    perform app.notify(new.requested_by, 'connection_rejected', 'Yêu cầu kết nối bị từ chối',
                       'Lý do: ' || coalesce(new.reason_note, ''), v_link, new.id);
  elsif new.status = 'expired' then
    perform app.notify(new.requested_by, 'connection_expired', 'Yêu cầu kết nối đã hết hạn phản hồi',
                       '"' || v_title || '"', v_link, new.id);
  elsif new.status = 'withdrawn' then
    perform app.notify(app.cr_receiver(new.id), 'connection_withdrawn', 'Yêu cầu kết nối đã được rút',
                       '"' || v_title || '"', v_link, new.id);
  elsif new.status in ('cancelled','completed') then
    for r in select profile_id from public."ConnectionParticipant"
              where connection_id = new.id and profile_id is distinct from v_actor loop
      perform app.notify(r.profile_id,
                         case when new.status = 'completed' then 'connection_completed' else 'connection_cancelled' end::public."NotificationType",
                         case when new.status = 'completed' then 'Kết nối đã hoàn thành' else 'Kết nối đã bị hủy' end,
                         '"' || v_title || '"', v_link, new.id);
    end loop;
  end if;

  if new.status in ('in_progress','completed','cancelled') then
    v_prev := app.sys_on();
    update public."BusinessProblem"
       set solve_status = (case new.status when 'in_progress' then 'in_progress' when 'completed' then 'solved' else 'open' end)::public."SolveStatus"
     where id = new.problem_id;
    perform app.sys_off(v_prev);
  end if;
  return null;
end $$;
create trigger trg_cr_after_update after update on public."ConnectionRequest" for each row execute function app.tg_cr_after_update();

-- mỗi sinh viên chỉ thực hiện 1 đề tài tại một thời điểm (FAQ)
create or replace function app.tg_participant_check() returns trigger language plpgsql as $$
declare v_name text;
begin
  if new.participant_role = 'member' and exists (
       select 1 from public."ConnectionParticipant" cp join public."ConnectionRequest" cr on cr.id = cp.connection_id
        where cp.profile_id = new.profile_id and cp.participant_role = 'member'
          and cr.status = 'in_progress' and cr.id <> new.connection_id) then
    select full_name into v_name from public."Profile" where id = new.profile_id;
    raise exception 'Sinh viên % đang tham gia một kết nối khác', v_name using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger trg_participant_check before insert on public."ConnectionParticipant" for each row execute function app.tg_participant_check();

-- mốc tiến độ: doanh nghiệp xác nhận, theo thứ tự, tổng giải ngân <= kinh phí
create or replace function app.tg_milestone_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_sys boolean := app.is_system(); v_fund bigint; v_sum bigint; v_status public."ConnectionStatus";
begin
  select bp.funding_amount_vnd, cr.status into v_fund, v_status
    from public."ConnectionRequest" cr join public."BusinessProblem" bp on bp.id = cr.problem_id where cr.id = new.connection_id;
  select coalesce(sum(disbursement_amount_vnd), 0) into v_sum
    from public."ConnectionMilestone" where connection_id = new.connection_id and id is distinct from new.id;
  if coalesce(new.disbursement_amount_vnd, 0) + v_sum > coalesce(v_fund, 0) then
    raise exception 'Tổng giải ngân vượt kinh phí tài trợ của bài toán' using errcode = 'check_violation'; end if;
  if tg_op = 'INSERT' then return new; end if;

  if not v_sys and (new.connection_id, new.seq, new.target_percent, new.title)
     is distinct from (old.connection_id, old.seq, old.target_percent, old.title) then
    raise exception 'Không được sửa cấu trúc mốc tiến độ' using errcode = 'insufficient_privilege'; end if;
  if new.status is distinct from old.status then
    if old.status = 'completed' then raise exception 'Mốc đã hoàn tất không thể mở lại' using errcode = 'check_violation'; end if;
    if not v_sys and not app.owns_connection_problem(new.connection_id) then
      raise exception 'Chỉ doanh nghiệp được xác nhận hoàn tất mốc tiến độ' using errcode = 'insufficient_privilege'; end if;
    if v_status <> 'in_progress' then raise exception 'Kết nối không ở giai đoạn thực hiện' using errcode = 'check_violation'; end if;
    if exists (select 1 from public."ConnectionMilestone" where connection_id = new.connection_id
                  and seq < new.seq and status <> 'completed') then
      raise exception 'Cần hoàn tất các mốc trước đó' using errcode = 'check_violation'; end if;
    new.completed_at := coalesce(new.completed_at, now());
    new.completed_by := coalesce(v_uid, new.completed_by);
  end if;
  return new;
end $$;
create trigger trg_milestone_before before insert or update on public."ConnectionMilestone" for each row execute function app.tg_milestone_before();

create or replace function app.tg_milestone_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; v_title text;
begin
  if new.status = 'completed' and old.status <> 'completed' then
    select p.title into v_title from public."ConnectionRequest" cr join public."Post" p on p.id = cr.problem_id where cr.id = new.connection_id;
    for r in select profile_id from public."ConnectionParticipant" where connection_id = new.connection_id loop
      perform app.notify(r.profile_id, 'connection_progress', 'Đạt mốc ' || new.target_percent || '% tiến độ',
                         '"' || v_title || '"', '/connections/' || new.connection_id, new.connection_id, null, null,
                         'milestone_' || new.target_percent);
    end loop;
  end if;
  return null;
end $$;
create trigger trg_milestone_after after update on public."ConnectionMilestone" for each row execute function app.tg_milestone_after();

create or replace function app.tg_review_conn_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public."ConnectionRequest" where id = new.connection_id and status = 'completed') then
    raise exception 'Chỉ đánh giá khi kết nối đã hoàn thành' using errcode = 'check_violation'; end if;
  if not app.is_system() and new.reviewer_id is distinct from auth.uid() then
    raise exception 'reviewer_id phải là người đang đăng nhập' using errcode = 'insufficient_privilege'; end if;
  if new.reviewer_side = 'company' then
    if not exists (select 1 from public."ConnectionParticipant"
                    where connection_id = new.connection_id and profile_id = new.reviewer_id and participant_role = 'company_rep') then
      raise exception 'Người đánh giá phía doanh nghiệp phải là đại diện kết nối' using errcode = 'check_violation'; end if;
  elsif not exists (select 1 from public."ConnectionParticipant"
                     where connection_id = new.connection_id and profile_id = new.reviewer_id and participant_role = 'member') then
    raise exception 'Người đánh giá phía nhóm phải là thành viên thực hiện' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger trg_review_conn_before before insert on public."ConnectionReview" for each row execute function app.tg_review_conn_before();

-- ---------------------------------------------------------------- 7. TỆP ĐÍNH KÈM & THÔNG BÁO
create or replace function app.tg_attachment_before() returns trigger language plpgsql as $$
declare v_mb integer;
begin
  if new.mime_type is not null and not coalesce(app.setting_json('attachment_allowed_mime') ? new.mime_type, false) then
    raise exception 'Định dạng tệp % không được phép', new.mime_type using errcode = 'check_violation'; end if;
  v_mb := app.setting_int(case when new.post_id is not null then 'post_attachment_max_mb' else 'connection_attachment_max_mb' end, 10);
  if new.size_bytes is not null and new.size_bytes > v_mb::bigint * 1024 * 1024 then
    raise exception 'Tệp vượt quá % MB', v_mb using errcode = 'check_violation'; end if;
  if not app.is_system() then new.uploaded_by := auth.uid(); end if;
  return new;
end $$;
create trigger trg_attachment_before before insert on public."Attachment" for each row execute function app.tg_attachment_before();

create or replace function app.tg_notification_guard() returns trigger language plpgsql as $$
begin
  if not app.is_system() and (to_jsonb(new) - array['read_at','category']) is distinct from (to_jsonb(old) - array['read_at','category']) then   -- category: cột sinh, chưa tính trong BEFORE trigger
    raise exception 'Người dùng chỉ được đánh dấu đã đọc' using errcode = 'insufficient_privilege'; end if;
  return new;
end $$;
create trigger trg_notification_guard before update on public."Notification" for each row execute function app.tg_notification_guard();

-- ---------------------------------------------------------------- 8. HÀM ĐỊNH KỲ (pg_cron)
create or replace function app.expire_overdue() returns jsonb
language plpgsql security definer set search_path = public as $$
declare a integer; b integer; c integer;
begin
  update public."PostReview" set status = 'expired' where status = 'pending_review' and expires_at < now();
  get diagnostics a = row_count;
  update public."ConnectionRequest" set status = 'expired' where status = 'pending' and expires_at < now();
  get diagnostics b = row_count;
  update public."TeamMember" set membership_status = 'expired' where membership_status = 'invited' and expires_at < now();
  get diagnostics c = row_count;
  return jsonb_build_object('post_reviews', a, 'connection_requests', b, 'team_invitations', c);
end $$;

create or replace function app.send_reminders() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; p record; n_over integer := 0; n_dead integer := 0;
begin
  for r in select cr.id, po.title from public."ConnectionRequest" cr join public."Post" po on po.id = cr.problem_id
            where cr.status = 'in_progress' and cr.expected_end_at < now()
              and (cr.reminder_sent_at is null
                   or cr.reminder_sent_at < now() - make_interval(days => app.setting_int('reminder_interval_days', 7))) loop
    for p in select profile_id from public."ConnectionParticipant" where connection_id = r.id loop
      perform app.notify(p.profile_id, 'connection_overdue_reminder', 'Kết nối đã quá thời gian dự kiến',
                         '"' || r.title || '"', '/connections/' || r.id, r.id);
    end loop;
    update public."ConnectionRequest" set reminder_sent_at = now() where id = r.id;
    n_over := n_over + 1;
  end loop;
  for r in select bp.id, bp.deadline_on, po.title, c.owner_id
             from public."BusinessProblem" bp join public."Post" po on po.id = bp.id join public."Company" c on c.id = bp.company_id
            where bp.solve_status = 'open' and po.review_status = 'approved' and po.deleted_at is null
              and bp.deadline_on = current_date + app.setting_int('problem_deadline_reminder_days', 7) loop
    perform app.notify(r.owner_id, 'problem_deadline_approaching', 'Bài toán sắp hết hạn nhận kết nối',
                       '"' || r.title || '" còn ' || app.setting_int('problem_deadline_reminder_days', 7) || ' ngày nhận kết nối.',
                       '/posts/' || r.id, null, r.id, null, 'deadline_' || r.deadline_on);
    n_dead := n_dead + 1;
  end loop;
  return jsonb_build_object('overdue_connections', n_over, 'deadline_problems', n_dead);
end $$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('uit_expire_overdue', '*/15 * * * *', 'select app.expire_overdue()');
    perform cron.schedule('uit_send_reminders', '0 1 * * *',    'select app.send_reminders()');
  end if;
end $$;

-- ---------------------------------------------------------------- 9. RPC (gọi từ client)
create or replace function public.join_team_by_code(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_team uuid; v_prev text;
begin
  if v_uid is null or app.my_role() <> 'student' then
    raise exception 'Chỉ sinh viên đã đăng nhập được tham gia nhóm' using errcode = 'insufficient_privilege'; end if;
  select id into v_team from public."StudentTeam" where join_code = upper(btrim(p_code)) and deleted_at is null;
  if v_team is null then raise exception 'Mã tham gia không hợp lệ' using errcode = 'no_data_found'; end if;
  v_prev := app.sys_on();
  insert into public."TeamMember"(team_id, profile_id, membership_status) values (v_team, v_uid, 'active')
  on conflict (team_id, profile_id) do update set membership_status = 'active'
    where public."TeamMember".membership_status <> 'active';
  perform app.sys_off(v_prev);
  return v_team;
end $$;

create or replace function public.get_team_join_code(p_team uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not app.is_team_leader(p_team) then raise exception 'Chỉ trưởng nhóm xem được mã tham gia' using errcode = 'insufficient_privilege'; end if;
  return (select join_code from public."StudentTeam" where id = p_team);
end $$;

create or replace function public.transfer_team_leadership(p_team uuid, p_new_leader uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_prev text;
begin
  if not app.is_team_leader(p_team, v_uid) then raise exception 'Chỉ trưởng nhóm được chuyển quyền' using errcode = 'insufficient_privilege'; end if;
  if not app.is_team_member(p_team, p_new_leader) then raise exception 'Người nhận quyền phải là thành viên đang hoạt động' using errcode = 'check_violation'; end if;
  v_prev := app.sys_on();
  update public."TeamMember" set member_role = 'member' where team_id = p_team and profile_id = v_uid;
  update public."TeamMember" set member_role = 'leader' where team_id = p_team and profile_id = p_new_leader;
  perform app.sys_off(v_prev);
end $$;

create or replace function public.increment_post_view(p_post uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_prev text := app.sys_on();
begin
  update public."Post" set view_count = view_count + 1
   where id = p_post and review_status = 'approved' and hidden_at is null and deleted_at is null;
  perform app.sys_off(v_prev);
end $$;

revoke all on function public.join_team_by_code(text), public.get_team_join_code(uuid),
                       public.transfer_team_leadership(uuid, uuid), public.increment_post_view(uuid) from public;
grant execute on function public.join_team_by_code(text), public.get_team_join_code(uuid),
                          public.transfer_team_leadership(uuid, uuid) to authenticated;
grant execute on function public.increment_post_view(uuid) to anon, authenticated;

-- ---------------------------------------------------------------- 10. GRANT
grant usage on schema public, app, extensions to anon, authenticated;   -- extensions: cột sinh Post.search_tsv gọi unaccent
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant select on public."Faculty", public."Tag", public."Company", public."CompanyTag", public."Post", public."PostTag",
                public."PostContentItem", public."PortfolioItem", public."ItemMember", public."BusinessProblem",
                public."SystemSetting", public."ProfileAchievement" to anon;
-- mã tham gia nhóm là bí mật: client không đọc cột join_code (dùng get_team_join_code)
revoke select on public."StudentTeam" from authenticated;
grant select (id, name, description, avatar_url, created_by, deleted_at, created_at, updated_at)
  on public."StudentTeam" to authenticated;

-- ---------------------------------------------------------------- 11. RLS
alter table public."Faculty"               enable row level security;
alter table public."Profile"               enable row level security;
alter table public."SystemSetting"         enable row level security;
alter table public."Tag"                   enable row level security;
alter table public."ProfileTag"            enable row level security;
alter table public."ProfileExperience"     enable row level security;
alter table public."ProfileAchievement"    enable row level security;
alter table public."Company"               enable row level security;
alter table public."CompanyTag"            enable row level security;
alter table public."StudentTeam"           enable row level security;
alter table public."TeamMember"            enable row level security;
alter table public."ReasonOption"          enable row level security;
alter table public."Post"                  enable row level security;
alter table public."PostReview"            enable row level security;
alter table public."PostTag"               enable row level security;
alter table public."PostContentItem"       enable row level security;
alter table public."PortfolioItem"         enable row level security;
alter table public."ItemMember"            enable row level security;
alter table public."BusinessProblem"       enable row level security;
alter table public."ConnectionRequest"     enable row level security;
alter table public."Attachment"            enable row level security;
alter table public."ConnectionParticipant" enable row level security;
alter table public."ConnectionMilestone"   enable row level security;
alter table public."ConnectionReview"      enable row level security;
alter table public."Notification"          enable row level security;

-- danh mục / cấu hình
create policy faculty_read  on public."Faculty"       for select to anon, authenticated using (true);
create policy setting_read  on public."SystemSetting" for select to anon, authenticated using (true);
create policy setting_write on public."SystemSetting" for all    to authenticated using (app.is_admin()) with check (app.is_admin());
create policy reason_read   on public."ReasonOption"  for select to authenticated using (is_active or app.is_admin());
create policy reason_write  on public."ReasonOption"  for all    to authenticated using (app.is_admin()) with check (app.is_admin());
create policy tag_read      on public."Tag"           for select to anon, authenticated using (true);
create policy tag_insert    on public."Tag"           for insert to authenticated with check (created_by = auth.uid());
create policy tag_staff_upd on public."Tag"           for update to authenticated using (app.is_staff()) with check (app.is_staff());
create policy tag_admin_del on public."Tag"           for delete to authenticated using (app.is_admin());

-- hồ sơ sinh viên
create policy profile_read   on public."Profile" for select to authenticated using (is_active or id = auth.uid() or app.is_staff());
create policy profile_update on public."Profile" for update to authenticated
  using (id = auth.uid() or app.is_admin()) with check (id = auth.uid() or app.is_admin());
create policy ptag_read   on public."ProfileTag" for select to authenticated using (true);
create policy ptag_write  on public."ProfileTag" for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy pexp_read   on public."ProfileExperience" for select to authenticated using (true);
create policy pexp_write  on public."ProfileExperience" for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy pach_read   on public."ProfileAchievement" for select to authenticated using (true);
create policy pach_anon   on public."ProfileAchievement" for select to anon using (is_featured);
create policy pach_write  on public."ProfileAchievement" for all to authenticated
  using (profile_id = auth.uid() or app.is_staff()) with check (profile_id = auth.uid() or app.is_staff());

-- doanh nghiệp
create policy company_read   on public."Company" for select to anon, authenticated using (true);
create policy company_insert on public."Company" for insert to authenticated with check (owner_id = auth.uid());
create policy company_update on public."Company" for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy ctag_read  on public."CompanyTag" for select to anon, authenticated using (true);
create policy ctag_write on public."CompanyTag" for all to authenticated using (app.owns_company(company_id)) with check (app.owns_company(company_id));

-- nhóm
create policy team_read   on public."StudentTeam" for select to authenticated using (deleted_at is null or app.is_team_member(id) or app.is_staff());
create policy team_insert on public."StudentTeam" for insert to authenticated with check (created_by = auth.uid());
create policy team_update on public."StudentTeam" for update to authenticated
  using (app.is_team_leader(id) or app.is_admin()) with check (app.is_team_leader(id) or app.is_admin());
create policy tm_read   on public."TeamMember" for select to authenticated
  using (membership_status = 'active' or profile_id = auth.uid() or app.is_team_leader(team_id) or app.is_staff());
create policy tm_insert on public."TeamMember" for insert to authenticated
  with check (membership_status = 'invited' and invited_by = auth.uid() and app.is_team_leader(team_id));
create policy tm_update on public."TeamMember" for update to authenticated
  using (profile_id = auth.uid() or app.is_team_leader(team_id)) with check (profile_id = auth.uid() or app.is_team_leader(team_id));

-- bài đăng
create policy post_read on public."Post" for select to anon, authenticated using (
  (review_status = 'approved' and hidden_at is null and deleted_at is null) or created_by = auth.uid() or app.is_staff());
create policy post_insert on public."Post" for insert to authenticated with check (created_by = auth.uid());
create policy post_update on public."Post" for update to authenticated
  using (created_by = auth.uid() or app.is_staff()) with check (created_by = auth.uid() or app.is_staff());
create policy review_read   on public."PostReview" for select to authenticated using (app.owns_post(post_id) or app.is_staff());
create policy review_insert on public."PostReview" for insert to authenticated with check (submitted_by = auth.uid() and app.owns_post(post_id));
create policy review_update on public."PostReview" for update to authenticated using (app.is_staff()) with check (app.is_staff());

create policy ptags_read  on public."PostTag" for select to anon, authenticated using (exists (select 1 from public."Post" p where p.id = post_id));
create policy ptags_write on public."PostTag" for all to authenticated
  using (app.owns_post(post_id) or app.is_staff()) with check (app.owns_post(post_id) or app.is_staff());
create policy pci_read  on public."PostContentItem" for select to anon, authenticated using (exists (select 1 from public."Post" p where p.id = post_id));
create policy pci_write on public."PostContentItem" for all to authenticated
  using (app.owns_post(post_id) or app.is_staff()) with check (app.owns_post(post_id) or app.is_staff());
create policy item_read   on public."PortfolioItem" for select to anon, authenticated using (exists (select 1 from public."Post" p where p.id = id));
create policy item_insert on public."PortfolioItem" for insert to authenticated with check (app.owns_post(id) and app.is_team_member(team_id));
create policy item_update on public."PortfolioItem" for update to authenticated
  using (app.owns_post(id) or app.is_team_leader(team_id) or app.is_staff())
  with check (app.owns_post(id) or app.is_team_leader(team_id) or app.is_staff());
create policy im_read  on public."ItemMember" for select to anon, authenticated using (exists (select 1 from public."Post" p where p.id = item_id));
create policy im_write on public."ItemMember" for all to authenticated
  using (app.owns_post(item_id) or app.is_team_leader(team_id)) with check (app.owns_post(item_id) or app.is_team_leader(team_id));
create policy bp_read   on public."BusinessProblem" for select to anon, authenticated using (exists (select 1 from public."Post" p where p.id = id));
create policy bp_insert on public."BusinessProblem" for insert to authenticated with check (app.owns_post(id));
create policy bp_update on public."BusinessProblem" for update to authenticated
  using (app.owns_post(id) or app.is_staff()) with check (app.owns_post(id) or app.is_staff());

-- kết nối
create policy cr_read   on public."ConnectionRequest" for select to authenticated using (app.is_staff() or app.is_connection_party(id));
create policy cr_insert on public."ConnectionRequest" for insert to authenticated with check (requested_by = auth.uid());
create policy cr_update on public."ConnectionRequest" for update to authenticated
  using (app.is_staff() or app.is_connection_party(id)) with check (app.is_staff() or app.is_connection_party(id));
create policy att_read on public."Attachment" for select to authenticated using (
  (post_id is not null and exists (select 1 from public."Post" p where p.id = post_id))
  or (connection_id is not null and app.is_connection_party(connection_id)));
create policy att_insert on public."Attachment" for insert to authenticated with check (
  uploaded_by = auth.uid() and ((post_id is not null and app.owns_post(post_id))
                                or (connection_id is not null and app.is_connection_party(connection_id))));
create policy att_delete on public."Attachment" for delete to authenticated using (uploaded_by = auth.uid() or app.is_staff());
create policy cp_read on public."ConnectionParticipant" for select to authenticated using (app.is_connection_party(connection_id) or app.is_staff());
create policy ms_read   on public."ConnectionMilestone" for select to authenticated using (app.is_connection_party(connection_id) or app.is_staff());
create policy ms_update on public."ConnectionMilestone" for update to authenticated
  using (app.owns_connection_problem(connection_id)) with check (app.owns_connection_problem(connection_id));
create policy rv_read   on public."ConnectionReview" for select to authenticated
  using (is_public or app.is_connection_party(connection_id) or app.is_staff());
create policy rv_insert on public."ConnectionReview" for insert to authenticated with check (reviewer_id = auth.uid());
create policy rv_update on public."ConnectionReview" for update to authenticated
  using (reviewer_id = auth.uid() or app.is_staff()) with check (reviewer_id = auth.uid() or app.is_staff());

-- thông báo: mỗi người chỉ thấy/đánh dấu thông báo của mình; chỉ hệ thống được tạo
create policy notif_read   on public."Notification" for select to authenticated using (recipient_id = auth.uid());
create policy notif_update on public."Notification" for update to authenticated using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy notif_delete on public."Notification" for delete to authenticated using (recipient_id = auth.uid());
