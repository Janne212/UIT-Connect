-- =====================================================================================
-- UIT CONNECT v1.1 — RPC nhóm sinh viên và vòng đời kết nối
-- ConnectionRequest / TeamMember / ConnectionMilestone / ConnectionParticipant không có quyền ghi
-- trực tiếp: mọi thay đổi đi qua các hàm dưới đây.
-- Mã lỗi: 42501 không đủ quyền · P0001 lỗi nghiệp vụ (tiếng Việt) · P0002 không tìm thấy.
-- =====================================================================================

-- ---------------------------------------------------------------- tiện ích thông báo
create or replace function app.notify(p_recipient uuid, p_type public."NotificationType", p_title text, p_body text,
                                      p_link text, p_conn uuid default null, p_team uuid default null,
                                      p_dedupe text default null) returns void
language sql security definer set search_path = ''
as $$
  insert into public."Notification" (recipient_id, type, title, body, link_path, connection_id, team_id, dedupe_key)
  values (p_recipient, p_type, p_title, p_body, p_link, p_conn, p_team, p_dedupe)
  on conflict (recipient_id, type, dedupe_key) where dedupe_key is not null do nothing
$$;

-- Thông báo cho phía sinh viên của kết nối (cả nhóm đang hoạt động, hoặc ứng viên cá nhân)
create or replace function app.notify_student_side(p_conn uuid, p_type public."NotificationType", p_title text,
                                                   p_body text, p_dedupe text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  for v_id in
    select coalesce(cr.applicant_id, tm.profile_id)
      from public."ConnectionRequest" cr
      left join public."TeamMember" tm on tm.team_id = cr.team_id and tm.membership_status = 'active'
     where cr.id = p_conn
  loop
    perform app.notify(v_id, p_type, p_title, p_body, '/connections/' || p_conn, p_conn, null, p_dedupe);
  end loop;
end $$;

revoke execute on function app.notify(uuid, public."NotificationType", text, text, text, uuid, uuid, text),
  app.notify_student_side(uuid, public."NotificationType", text, text, text) from public, anon, authenticated;

-- =====================================================================================
-- A. NHÓM SINH VIÊN
-- =====================================================================================

-- Trưởng nhóm mời sinh viên (lời mời hết hạn sau SystemSetting.team_invite_ttl_days)
create or replace function public.rpc_invite_team_member(p_team uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_status public."TeamMembershipStatus";
  v_team text;
begin
  if not app.is_team_leader(p_team) then
    raise exception 'Chỉ trưởng nhóm được mời thành viên' using errcode = '42501';
  end if;
  if not exists (select 1 from public."Profile" p where p.id = p_profile and p.role = 'student' and p.is_active) then
    raise exception 'Chỉ mời được tài khoản sinh viên đang hoạt động' using errcode = 'P0001';
  end if;
  select tm.membership_status into v_status from public."TeamMember" tm where tm.team_id = p_team and tm.profile_id = p_profile;
  if v_status = 'active' then
    raise exception 'Sinh viên này đã ở trong nhóm' using errcode = 'P0001';
  end if;
  if v_status = 'invited' then
    raise exception 'Đã gửi lời mời cho sinh viên này, đang chờ phản hồi' using errcode = 'P0001';
  end if;

  insert into public."TeamMember" (team_id, profile_id, member_role, membership_status, invited_by, invited_at, expires_at)
  values (p_team, p_profile, 'member', 'invited', v_uid, now(),
          now() + make_interval(days => app.setting_int('team_invite_ttl_days', 7)))
  on conflict (team_id, profile_id) do update
     set member_role = 'member', membership_status = 'invited', invited_by = excluded.invited_by,
         invited_at = excluded.invited_at, expires_at = excluded.expires_at, responded_at = null;

  select t.name into v_team from public."StudentTeam" t where t.id = p_team;
  perform app.notify(p_profile, 'team_invitation_received', 'Lời mời vào nhóm',
                     'Bạn được mời tham gia nhóm “' || v_team || '”.', '/teams/' || p_team, null, p_team);
end $$;

-- Sinh viên nhận / từ chối lời mời
create or replace function public.rpc_respond_team_invitation(p_team uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_tm public."TeamMember"%rowtype;
  v_name text;
begin
  select * into v_tm from public."TeamMember" where team_id = p_team and profile_id = v_uid for update;
  if not found or v_tm.membership_status <> 'invited' then
    raise exception 'Không có lời mời đang chờ' using errcode = 'P0002';
  end if;
  if v_tm.expires_at < now() then
    raise exception 'Lời mời đã hết hạn' using errcode = 'P0001';
  end if;
  update public."TeamMember"
     set membership_status = case when p_accept then 'active' else 'declined' end::public."TeamMembershipStatus",
         responded_at = now()
   where team_id = p_team and profile_id = v_uid;

  if p_accept then
    select p.full_name into v_name from public."Profile" p where p.id = v_uid;
    perform app.notify(v_tm.invited_by, 'team_invitation_accepted', 'Thành viên mới',
                       v_name || ' đã nhận lời vào nhóm.', '/teams/' || p_team, null, p_team);
  end if;
end $$;

-- Rời nhóm (trưởng nhóm phải chuyển quyền trước)
create or replace function public.rpc_leave_team(p_team uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if app.is_team_leader(p_team) then
    raise exception 'Trưởng nhóm phải chuyển quyền trước khi rời nhóm' using errcode = 'P0001';
  end if;
  update public."TeamMember" set membership_status = 'left'
   where team_id = p_team and profile_id = (select auth.uid()) and membership_status = 'active';
  if not found then raise exception 'Bạn không ở trong nhóm này' using errcode = 'P0002'; end if;
end $$;

-- Trưởng nhóm xóa thành viên (đang hoạt động -> left) hoặc thu hồi lời mời (invited -> revoked)
create or replace function public.rpc_remove_team_member(p_team uuid, p_profile uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not app.is_team_leader(p_team) then
    raise exception 'Chỉ trưởng nhóm được xóa thành viên' using errcode = '42501';
  end if;
  if p_profile = (select auth.uid()) then
    raise exception 'Trưởng nhóm không tự xóa chính mình' using errcode = 'P0001';
  end if;
  update public."TeamMember"
     set membership_status = case membership_status when 'invited' then 'revoked' else 'left' end::public."TeamMembershipStatus"
   where team_id = p_team and profile_id = p_profile and membership_status in ('active','invited');
  if not found then raise exception 'Không tìm thấy thành viên' using errcode = 'P0002'; end if;
end $$;

-- Chuyển quyền trưởng nhóm (hạ trước, nâng sau vì uq_team_one_leader)
create or replace function public.rpc_transfer_team_leader(p_team uuid, p_new_leader uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := (select auth.uid());
begin
  if not app.is_team_leader(p_team) then
    raise exception 'Chỉ trưởng nhóm được chuyển quyền' using errcode = '42501';
  end if;
  if p_new_leader = v_uid or not exists (
       select 1 from public."TeamMember" where team_id = p_team and profile_id = p_new_leader and membership_status = 'active') then
    raise exception 'Người nhận phải là thành viên đang hoạt động khác của nhóm' using errcode = 'P0001';
  end if;
  update public."TeamMember" set member_role = 'member' where team_id = p_team and profile_id = v_uid;
  update public."TeamMember" set member_role = 'leader' where team_id = p_team and profile_id = p_new_leader;
end $$;

-- Tìm sinh viên theo tên (không dấu) hoặc MSSV để mời. SECURITY INVOKER: RLS vẫn áp dụng.
create or replace function public.rpc_search_students(p_query text, p_limit integer default 20)
returns table (id uuid, full_name text, student_code text, major text, cohort text, avatar_url text)
language sql stable security invoker set search_path = ''
as $$
  select p.id, p.full_name, p.student_code, p.major, p.cohort, p.avatar_url
    from public."Profile" p
   where p.role = 'student' and p.is_active
     and char_length(btrim(coalesce(p_query, ''))) >= 2
     and (p.student_code = btrim(p_query)
          or lower(app.f_unaccent(p.full_name)) like
             '%' || lower(app.f_unaccent(replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_'))) || '%')
   order by p.full_name
   limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;

-- =====================================================================================
-- B. KẾT NỐI
-- =====================================================================================

-- Gửi yêu cầu kết nối. Chiều do vai trò người gọi quyết định:
--   sinh viên -> team_to_company (applicant_type 'team': phải là trưởng nhóm; 'individual': chính mình)
--   doanh nghiệp (chủ bài toán) -> company_to_team (mời một nhóm hoặc một sinh viên; thư ngỏ >= 10 ký tự)
-- p: { problem_id, applicant_type: 'team'|'individual', team_id?, applicant_id? (chỉ doanh nghiệp mời cá nhân),
--      item_id?, message?, context_goal?, technical_proposal?, resources_support?, ttl_days, participant_ids?: [uuid] }
-- participant_ids: thành viên nhóm tham gia (mặc định: mọi thành viên đang hoạt động).
create or replace function public.rpc_create_connection_request(p jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role public."UserRole" := app.my_role();
  v_problem uuid := nullif(p ->> 'problem_id', '')::uuid;
  v_type public."ApplicantType" := coalesce(nullif(p ->> 'applicant_type', ''), 'team')::public."ApplicantType";
  v_team uuid := nullif(p ->> 'team_id', '')::uuid;
  v_applicant uuid := nullif(p ->> 'applicant_id', '')::uuid;
  v_item uuid := nullif(p ->> 'item_id', '')::uuid;
  v_ttl integer := nullif(p ->> 'ttl_days', '')::integer;
  v_ttls jsonb;
  v_owner uuid;
  v_title text;
  v_dir public."RequestDirection";
  v_name text;
  v_id uuid;
  v_members uuid[];
begin
  if v_role is null then
    raise exception 'Tài khoản không hoạt động' using errcode = '42501';
  end if;

  select c.owner_id, po.title into v_owner, v_title
    from public."BusinessProblem" b
    join public."Post" po on po.id = b.id
    join public."Company" c on c.id = b.company_id
   where b.id = v_problem and po.review_status = 'approved' and po.deleted_at is null and po.hidden_at is null
     and b.solve_status = 'open';
  if v_owner is null then
    raise exception 'Bài toán không còn nhận kết nối' using errcode = 'P0001';
  end if;

  if v_role = 'student' then
    v_dir := 'team_to_company';
    if v_type = 'team' then
      if v_team is null or not app.is_team_leader(v_team) then
        raise exception 'Chỉ trưởng nhóm được gửi yêu cầu kết nối theo nhóm' using errcode = '42501';
      end if;
      v_applicant := null;
    else
      v_applicant := v_uid;
      v_team := null;
    end if;
  elsif v_role = 'company' and v_owner = v_uid then
    v_dir := 'company_to_team';
    if v_type = 'team' then
      if v_team is null or not exists (select 1 from public."StudentTeam" t where t.id = v_team and t.deleted_at is null) then
        raise exception 'Không tìm thấy nhóm' using errcode = 'P0002';
      end if;
      v_applicant := null;
    else
      if v_applicant is null or not exists (select 1 from public."Profile" pr where pr.id = v_applicant and pr.role = 'student' and pr.is_active) then
        raise exception 'Không tìm thấy sinh viên' using errcode = 'P0002';
      end if;
      v_team := null;
    end if;
    if char_length(btrim(coalesce(p ->> 'message', ''))) < 10 then
      raise exception 'Thư ngỏ gửi sinh viên cần tối thiểu 10 ký tự' using errcode = 'P0001';
    end if;
  else
    raise exception 'Bạn không có quyền gửi yêu cầu cho bài toán này' using errcode = '42501';
  end if;

  select s.value into v_ttls from public."SystemSetting" s where s.setting_key = 'connection_ttl_options_days';
  if v_ttl is null or not (coalesce(v_ttls, '[3,7,14,30]'::jsonb) @> to_jsonb(v_ttl)) then
    raise exception 'Thời hạn phản hồi không hợp lệ' using errcode = 'P0001';
  end if;

  -- sản phẩm giới thiệu: đã duyệt; theo nhóm -> của chính nhóm; cá nhân -> của nhóm mà ứng viên đang tham gia
  if v_item is not null then
    if not exists (
         select 1 from public."PortfolioItem" i join public."Post" po on po.id = i.id
          where i.id = v_item and po.review_status = 'approved' and po.deleted_at is null
            and ((v_team is not null and i.team_id = v_team)
              or (v_team is null and exists (select 1 from public."TeamMember" tm
                                              where tm.team_id = i.team_id and tm.profile_id = v_applicant
                                                and tm.membership_status = 'active')))) then
      raise exception 'Sản phẩm giới thiệu không hợp lệ' using errcode = 'P0001';
    end if;
  end if;

  if exists (select 1 from public."ConnectionRequest" cr
              where cr.problem_id = v_problem and cr.status = 'pending'
                and ((v_team is not null and cr.team_id = v_team) or (v_applicant is not null and cr.applicant_id = v_applicant))) then
    raise exception 'Đã có yêu cầu đang chờ phản hồi cho bài toán này' using errcode = 'P0001';
  end if;

  insert into public."ConnectionRequest" (problem_id, applicant_type, team_id, applicant_id, item_id, direction, requested_by,
                                          message, context_goal, technical_proposal, resources_support, expires_at)
  values (v_problem, v_type, v_team, v_applicant,
          case when v_team is not null then v_item end,   -- FK (item_id, team_id) chỉ áp khi có team_id
          v_dir, v_uid,
          nullif(btrim(p ->> 'message'), ''), nullif(btrim(p ->> 'context_goal'), ''),
          nullif(btrim(p ->> 'technical_proposal'), ''), nullif(btrim(p ->> 'resources_support'), ''),
          now() + make_interval(days => v_ttl))
  returning id into v_id;
  -- cá nhân: lưu item ngoài FK ghép (team_id NULL), đã kiểm tra ở trên
  if v_team is null and v_item is not null then
    update public."ConnectionRequest" set item_id = v_item where id = v_id;
  end if;

  -- người tham gia: phía sinh viên + đại diện doanh nghiệp
  if v_team is not null then
    select array_agg(tm.profile_id) into v_members
      from public."TeamMember" tm
     where tm.team_id = v_team and tm.membership_status = 'active'
       and (p -> 'participant_ids' is null or jsonb_typeof(p -> 'participant_ids') <> 'array'
            or jsonb_array_length(p -> 'participant_ids') = 0
            or tm.profile_id::text in (select jsonb_array_elements_text(p -> 'participant_ids'))
            or tm.member_role = 'leader');
  else
    v_members := array[v_applicant];
  end if;
  insert into public."ConnectionParticipant" (connection_id, profile_id, participant_role, invited_by)
  select v_id, m, 'member'::public."ParticipantRole", v_uid from unnest(v_members) m
  union
  select v_id, v_owner, 'company_rep'::public."ParticipantRole", v_uid
  on conflict do nothing;

  -- thông báo bên nhận
  if v_dir = 'team_to_company' then
    select coalesce(t.name, pr.full_name) into v_name
      from public."ConnectionRequest" cr
      left join public."StudentTeam" t on t.id = cr.team_id
      left join public."Profile" pr on pr.id = cr.applicant_id
     where cr.id = v_id;
    perform app.notify(v_owner, 'connection_received', 'Có yêu cầu kết nối mới',
                       '“' || v_name || '” muốn thực hiện bài toán “' || v_title || '”.', '/connections/' || v_id, v_id);
  else
    perform app.notify(coalesce(v_applicant, (select tm.profile_id from public."TeamMember" tm
                                               where tm.team_id = v_team and tm.member_role = 'leader'
                                                 and tm.membership_status = 'active')),
                       'connection_received', 'Doanh nghiệp mời bạn',
                       'Lời mời thực hiện bài toán “' || v_title || '”.', '/connections/' || v_id, v_id);
  end if;
  return v_id;
end $$;

-- Bên NHẬN phản hồi. Từ chối bắt buộc lý do (connection_rejection) + ghi chú.
--   team_to_company: chủ bài toán · company_to_team: trưởng nhóm (theo nhóm) hoặc chính sinh viên (cá nhân)
create or replace function public.rpc_respond_connection(
  p_id uuid, p_accept boolean, p_reason_option_id integer, p_reason_note text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_cr public."ConnectionRequest"%rowtype;
  v_owner uuid;
  v_title text;
begin
  if p_accept is null then
    raise exception 'Hãy chọn Đồng ý hoặc Từ chối' using errcode = 'P0001';
  end if;
  select * into v_cr from public."ConnectionRequest" where id = p_id for update;
  if not found then raise exception 'Không tìm thấy yêu cầu' using errcode = 'P0002'; end if;
  select c.owner_id, po.title into v_owner, v_title
    from public."BusinessProblem" b join public."Company" c on c.id = b.company_id join public."Post" po on po.id = b.id
   where b.id = v_cr.problem_id;

  if not coalesce(app.my_role() is not null and (
           (v_cr.direction = 'team_to_company' and v_owner = v_uid)
        or (v_cr.direction = 'company_to_team' and v_cr.team_id is not null and app.is_team_leader(v_cr.team_id))
        or (v_cr.direction = 'company_to_team' and v_cr.applicant_id = v_uid)), false) then
    raise exception 'Bạn không có quyền phản hồi yêu cầu này' using errcode = '42501';
  end if;
  if v_cr.status <> 'pending' then
    raise exception 'Yêu cầu không còn ở trạng thái chờ phản hồi' using errcode = 'P0001';
  end if;
  if v_cr.expires_at < now() then
    raise exception 'Yêu cầu đã quá hạn phản hồi' using errcode = 'P0001';
  end if;
  if not p_accept and (p_reason_option_id is null or nullif(btrim(p_reason_note), '') is null) then
    raise exception 'Từ chối cần chọn lý do và ghi chú' using errcode = 'P0001';
  end if;
  if p_accept and not exists (select 1 from public."BusinessProblem" b where b.id = v_cr.problem_id and b.solve_status = 'open') then
    raise exception 'Bài toán đã có nhóm thực hiện' using errcode = 'P0001';
  end if;

  update public."ConnectionRequest"
     set status = case when p_accept then 'in_progress' else 'rejected' end::public."ConnectionStatus",
         responded_by = v_uid,
         reason_option_id = case when p_accept then null else p_reason_option_id end,
         reason_note = case when p_accept then null else nullif(btrim(p_reason_note), '') end
   where id = p_id;

  if v_cr.direction = 'team_to_company' then
    perform app.notify_student_side(p_id,
      case when p_accept then 'connection_accepted' else 'connection_rejected' end::public."NotificationType",
      case when p_accept then 'Yêu cầu kết nối được chấp nhận' else 'Yêu cầu kết nối bị từ chối' end,
      'Bài toán “' || v_title || '”.');
  else
    perform app.notify(v_owner,
      case when p_accept then 'connection_accepted' else 'connection_rejected' end::public."NotificationType",
      case when p_accept then 'Lời mời được chấp nhận' else 'Lời mời bị từ chối' end,
      'Bài toán “' || v_title || '”.', '/connections/' || p_id, p_id);
  end if;
end $$;

-- Bên GỬI rút yêu cầu khi còn chờ phản hồi
create or replace function public.rpc_withdraw_connection(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_cr public."ConnectionRequest"%rowtype;
  v_owner uuid;
begin
  select * into v_cr from public."ConnectionRequest" where id = p_id for update;
  if not found then raise exception 'Không tìm thấy yêu cầu' using errcode = 'P0002'; end if;
  select c.owner_id into v_owner from public."BusinessProblem" b join public."Company" c on c.id = b.company_id
   where b.id = v_cr.problem_id;
  if not coalesce(app.my_role() is not null and (
           v_cr.requested_by = (select auth.uid())
        or (v_cr.direction = 'team_to_company' and v_cr.team_id is not null and app.is_team_leader(v_cr.team_id))
        or (v_cr.direction = 'company_to_team' and v_owner = (select auth.uid()))), false) then
    raise exception 'Chỉ bên gửi được rút yêu cầu' using errcode = '42501';
  end if;
  if v_cr.status <> 'pending' then
    raise exception 'Chỉ rút được yêu cầu đang chờ phản hồi' using errcode = 'P0001';
  end if;
  update public."ConnectionRequest" set status = 'withdrawn' where id = p_id;

  if v_cr.direction = 'team_to_company' then
    perform app.notify(v_owner, 'connection_withdrawn', 'Yêu cầu kết nối đã được rút', null, '/connections/' || p_id, p_id);
  else
    perform app.notify_student_side(p_id, 'connection_withdrawn', 'Doanh nghiệp đã rút lời mời', null);
  end if;
end $$;

-- Doanh nghiệp xác nhận hoàn tất một mốc tiến độ (kèm số tiền giải ngân nếu có)
create or replace function public.rpc_complete_milestone(p_milestone uuid, p_disbursement_vnd bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_m public."ConnectionMilestone"%rowtype;
  v_cr public."ConnectionRequest"%rowtype;
begin
  select * into v_m from public."ConnectionMilestone" where id = p_milestone for update;
  if not found then raise exception 'Không tìm thấy mốc tiến độ' using errcode = 'P0002'; end if;
  select * into v_cr from public."ConnectionRequest" where id = v_m.connection_id;
  if app.my_role() is distinct from 'company' or not exists (
       select 1 from public."BusinessProblem" b join public."Company" c on c.id = b.company_id
        where b.id = v_cr.problem_id and c.owner_id = (select auth.uid())) then
    raise exception 'Chỉ doanh nghiệp sở hữu bài toán được xác nhận mốc tiến độ' using errcode = '42501';
  end if;
  if v_cr.status <> 'in_progress' then
    raise exception 'Kết nối không ở trạng thái đang thực hiện' using errcode = 'P0001';
  end if;
  if v_m.status = 'completed' then
    raise exception 'Mốc này đã được xác nhận' using errcode = 'P0001';
  end if;
  -- mốc phải xác nhận theo thứ tự
  if exists (select 1 from public."ConnectionMilestone" m
              where m.connection_id = v_m.connection_id and m.seq < v_m.seq and m.status <> 'completed') then
    raise exception 'Cần xác nhận các mốc trước đó trước' using errcode = 'P0001';
  end if;

  update public."ConnectionMilestone"
     set status = 'completed', completed_by = (select auth.uid()), disbursement_amount_vnd = p_disbursement_vnd
   where id = p_milestone;

  perform app.notify_student_side(v_m.connection_id, 'connection_progress', 'Cập nhật tiến độ',
    'Doanh nghiệp xác nhận mốc ' || v_m.target_percent || '%.', 'milestone_' || v_m.target_percent || '_' || v_m.connection_id);
end $$;

-- Doanh nghiệp kết thúc kết nối
--   cancelled: bắt buộc lý do (connection_cancellation) + ghi chú
--   completed: bắt buộc tên sản phẩm bàn giao, mọi mốc đã hoàn tất (trigger kiểm)
create or replace function public.rpc_end_connection(
  p_id uuid, p_outcome text, p_reason_option_id integer, p_reason_note text,
  p_deliverable_name text, p_outcome_summary text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_cr public."ConnectionRequest"%rowtype;
  v_title text;
begin
  if p_outcome is null or p_outcome not in ('completed','cancelled') then
    raise exception 'Kết quả phải là completed hoặc cancelled' using errcode = 'P0001';
  end if;
  select * into v_cr from public."ConnectionRequest" where id = p_id for update;
  if not found then raise exception 'Không tìm thấy kết nối' using errcode = 'P0002'; end if;
  select po.title into v_title
    from public."BusinessProblem" b join public."Company" c on c.id = b.company_id join public."Post" po on po.id = b.id
   where b.id = v_cr.problem_id and c.owner_id = (select auth.uid());
  if v_title is null or app.my_role() is distinct from 'company' then
    raise exception 'Chỉ doanh nghiệp sở hữu bài toán được kết thúc kết nối' using errcode = '42501';
  end if;
  if v_cr.status <> 'in_progress' then
    raise exception 'Kết nối không ở trạng thái đang thực hiện' using errcode = 'P0001';
  end if;
  if p_outcome = 'cancelled' and (p_reason_option_id is null or nullif(btrim(p_reason_note), '') is null) then
    raise exception 'Dừng kết nối cần chọn lý do và ghi chú' using errcode = 'P0001';
  end if;
  if p_outcome = 'completed' and nullif(btrim(p_deliverable_name), '') is null then
    raise exception 'Cần nhập tên sản phẩm bàn giao' using errcode = 'P0001';
  end if;
  if p_outcome = 'completed' and exists (
       select 1 from public."ConnectionMilestone" m where m.connection_id = p_id and m.status <> 'completed') then
    raise exception 'Cần xác nhận hoàn tất mọi mốc tiến độ trước khi hoàn thành kết nối' using errcode = 'P0001';
  end if;

  update public."ConnectionRequest"
     set status = p_outcome::public."ConnectionStatus",
         reason_option_id = case when p_outcome = 'cancelled' then p_reason_option_id end,
         reason_note = case when p_outcome = 'cancelled' then nullif(btrim(p_reason_note), '') else reason_note end,
         deliverable_name = case when p_outcome = 'completed' then btrim(p_deliverable_name) end,
         outcome_summary = case when p_outcome = 'completed' then nullif(btrim(p_outcome_summary), '') end
   where id = p_id;

  perform app.notify_student_side(p_id,
    case when p_outcome = 'completed' then 'connection_completed' else 'connection_cancelled' end::public."NotificationType",
    case when p_outcome = 'completed' then 'Kết nối đã hoàn thành' else 'Kết nối đã dừng' end,
    'Bài toán “' || v_title || '”.');
end $$;

-- Doanh nghiệp lùi hạn hoàn thành dự kiến (schema v1.1 không còn bảng lịch sử gia hạn)
create or replace function public.rpc_extend_connection(p_id uuid, p_new_end timestamptz) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_cr public."ConnectionRequest"%rowtype;
begin
  select * into v_cr from public."ConnectionRequest" where id = p_id for update;
  if not found then raise exception 'Không tìm thấy kết nối' using errcode = 'P0002'; end if;
  if app.my_role() is distinct from 'company' or not exists (
       select 1 from public."BusinessProblem" b join public."Company" c on c.id = b.company_id
        where b.id = v_cr.problem_id and c.owner_id = (select auth.uid())) then
    raise exception 'Chỉ doanh nghiệp sở hữu bài toán được gia hạn' using errcode = '42501';
  end if;
  if v_cr.status <> 'in_progress' then
    raise exception 'Kết nối không ở trạng thái đang thực hiện' using errcode = 'P0001';
  end if;
  if p_new_end is null or p_new_end <= v_cr.expected_end_at then
    raise exception 'Hạn mới phải sau hạn hiện tại' using errcode = 'P0001';
  end if;
  update public."ConnectionRequest" set expected_end_at = p_new_end, reminder_sent_at = null where id = p_id;
  perform app.notify_student_side(p_id, 'connection_progress', 'Thời hạn thực hiện được gia hạn', null);
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.rpc_invite_team_member(uuid, uuid)', 'public.rpc_respond_team_invitation(uuid, boolean)',
    'public.rpc_leave_team(uuid)', 'public.rpc_remove_team_member(uuid, uuid)', 'public.rpc_transfer_team_leader(uuid, uuid)',
    'public.rpc_search_students(text, integer)',
    'public.rpc_create_connection_request(jsonb)', 'public.rpc_respond_connection(uuid, boolean, integer, text)',
    'public.rpc_withdraw_connection(uuid)', 'public.rpc_complete_milestone(uuid, bigint)',
    'public.rpc_end_connection(uuid, text, integer, text, text, text)', 'public.rpc_extend_connection(uuid, timestamptz)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
