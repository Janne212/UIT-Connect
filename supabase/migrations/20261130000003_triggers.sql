-- =====================================================================================
-- UIT CONNECT v1.1 — trigger kiểm tra chéo và đồng bộ trạng thái (mục 5 của schema_v1_1_tables.sql)
-- Trigger là chốt chặn cuối: dù ghi qua RPC hay trực tiếp, dữ liệu sai vẫn bị chặn.
-- Mã lỗi: 23514 = vi phạm ràng buộc nghiệp vụ (thông báo tiếng Việt).
-- =====================================================================================

-- ---------------------------------------------------------------- 1. NHÃN ĐÚNG NHÓM CHO TỪNG BẢNG NỐI
-- [XÁC NHẬN] nhóm nhãn hợp lệ: bài đăng = lĩnh vực/kỹ năng/ngôn ngữ lập trình/công nghệ;
--             doanh nghiệp = công nghệ/giải pháp/ngành; hồ sơ sinh viên = kỹ năng/ngôn ngữ LT/công nghệ/ngoại ngữ
create or replace function app.check_tag_kind() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_kind public."TagKind";
  v_allowed public."TagKind"[];
begin
  select t.tag_kind into v_kind from public."Tag" t where t.id = new.tag_id;
  v_allowed := case tg_table_name
    when 'PostTag'    then array['field','skill','programming_language','technology']::public."TagKind"[]
    when 'CompanyTag' then array['technology','solution','industry']::public."TagKind"[]
    when 'ProfileTag' then array['skill','programming_language','technology','foreign_language']::public."TagKind"[]
  end;
  if v_kind is null or not (v_kind = any (v_allowed)) then
    raise exception 'Nhãn không thuộc nhóm hợp lệ cho mục này' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger trg_posttag_kind    before insert or update on public."PostTag"    for each row execute function app.check_tag_kind();
create trigger trg_companytag_kind before insert or update on public."CompanyTag" for each row execute function app.check_tag_kind();
create trigger trg_profiletag_kind before insert or update on public."ProfileTag" for each row execute function app.check_tag_kind();

-- ---------------------------------------------------------------- 2. LÝ DO ĐÚNG NGỮ CẢNH
create or replace function app.check_reason_context(p_reason integer, p_context public."ReasonContext") returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_reason is not null and not exists (
       select 1 from public."ReasonOption" r where r.id = p_reason and r.reason_context = p_context and r.is_active) then
    raise exception 'Lý do không hợp lệ cho thao tác này' using errcode = '23514';
  end if;
end $$;

-- ---------------------------------------------------------------- 3. VAI TRÒ CỦA NGƯỜI ĐƯỢC THAM CHIẾU
create or replace function app.check_company_owner() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public."Profile" p where p.id = new.owner_id and p.role = 'company') then
    raise exception 'Chủ doanh nghiệp phải là tài khoản doanh nghiệp' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_company_owner before insert or update of owner_id on public."Company"
  for each row execute function app.check_company_owner();

-- ---------------------------------------------------------------- 4. DUYỆT BÀI: PostReview -> Post
create or replace function app.check_post_review() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform app.check_reason_context(new.reason_option_id, 'post_rejection');
  if new.reviewer_id is not null and not exists (
       select 1 from public."Profile" p where p.id = new.reviewer_id and p.role in ('lecturer','admin')) then
    raise exception 'Người duyệt phải là giảng viên/điều phối' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_postreview_check before insert or update on public."PostReview"
  for each row execute function app.check_post_review();

-- Post.review_status luôn là bản sao trạng thái của lần gửi duyệt mới nhất; published_at = lần duyệt đầu tiên
create or replace function app.sync_post_review_status() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v public."PostReview"%rowtype;
begin
  select * into v from public."PostReview" r where r.post_id = new.post_id order by r.submission_no desc limit 1;
  update public."Post" p
     set review_status = v.status,
         published_at  = case when v.status = 'approved' then coalesce(p.published_at, v.decided_at, now()) else p.published_at end
   where p.id = new.post_id;
  return null;
end $$;
create trigger trg_postreview_sync after insert or update of status on public."PostReview"
  for each row execute function app.sync_post_review_status();

-- ---------------------------------------------------------------- 5. SẢN PHẨM, BÀI TOÁN
create or replace function app.check_portfolio_item() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.advisor_id is not null and not exists (
       select 1 from public."Profile" p where p.id = new.advisor_id and p.role = 'lecturer') then
    raise exception 'Giảng viên hướng dẫn phải là tài khoản giảng viên' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    -- khoa gán từ khoa của người tạo bài
    select pr.faculty_id into new.faculty_id
      from public."Post" po join public."Profile" pr on pr.id = po.created_by
     where po.id = new.id;
  end if;
  return new;
end $$;
create trigger trg_item_check before insert or update on public."PortfolioItem"
  for each row execute function app.check_portfolio_item();

create or replace function app.check_business_problem() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public."Post" po join public."Company" c on c.owner_id = po.created_by
                  where po.id = new.id and c.id = new.company_id) then
    raise exception 'Bài toán phải thuộc doanh nghiệp của người đăng' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_problem_check before insert or update of company_id on public."BusinessProblem"
  for each row execute function app.check_business_problem();

-- Tác giả sản phẩm phải là thành viên ĐANG HOẠT ĐỘNG của nhóm
create or replace function app.check_item_member() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public."TeamMember" tm
                  where tm.team_id = new.team_id and tm.profile_id = new.profile_id and tm.membership_status = 'active') then
    raise exception 'Tác giả phải là thành viên đang hoạt động của nhóm' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_itemmember_check before insert or update on public."ItemMember"
  for each row execute function app.check_item_member();

-- ---------------------------------------------------------------- 6. NHÓM SINH VIÊN
-- Người tạo nhóm tự động là trưởng nhóm đang hoạt động; chỉ sinh viên được tạo nhóm
create or replace function app.add_team_leader() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public."Profile" p where p.id = new.created_by and p.role = 'student') then
    raise exception 'Chỉ sinh viên được tạo nhóm' using errcode = '23514';
  end if;
  insert into public."TeamMember" (team_id, profile_id, member_role, membership_status)
  values (new.id, new.created_by, 'leader', 'active');
  return null;
end $$;
create trigger trg_team_add_leader after insert on public."StudentTeam"
  for each row execute function app.add_team_leader();

-- Đặt joined_at / left_at / responded_at theo trạng thái; chỉ sinh viên vào nhóm
create or replace function app.team_member_status() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public."Profile" p where p.id = new.profile_id and p.role = 'student') then
    raise exception 'Chỉ tài khoản sinh viên được vào nhóm' using errcode = '23514';
  end if;
  if new.membership_status = 'active' then
    new.joined_at := coalesce(case when tg_op = 'UPDATE' and old.membership_status = 'active' then old.joined_at end, now());
    new.left_at := null;
  elsif new.membership_status = 'left' then
    new.left_at := coalesce(new.left_at, now());
    if new.joined_at is null then new.joined_at := now(); end if;
  else
    new.joined_at := null;
    new.left_at := null;
  end if;
  if new.membership_status = 'declined' then new.responded_at := coalesce(new.responded_at, now()); end if;
  return new;
end $$;
create trigger trg_teammember_status before insert or update on public."TeamMember"
  for each row execute function app.team_member_status();

-- ---------------------------------------------------------------- 7. KẾT NỐI: máy trạng thái + đồng bộ
create or replace function app.connection_state_machine() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_est integer;
  v_deadline date;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'pending' then
      raise exception 'Yêu cầu kết nối mới phải ở trạng thái chờ phản hồi' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if not ((old.status = 'pending' and new.status in ('expired','rejected','withdrawn','in_progress'))
         or (old.status = 'in_progress' and new.status in ('cancelled','completed'))) then
      raise exception 'Không thể chuyển kết nối từ % sang %', old.status, new.status using errcode = '23514';
    end if;

    if new.status in ('in_progress','rejected') then new.responded_at := coalesce(new.responded_at, now()); end if;
    if new.status in ('cancelled','completed','withdrawn') then new.ended_at := coalesce(new.ended_at, now()); end if;

    if new.status = 'in_progress' then
      select b.estimated_duration_days, b.deadline_on into v_est, v_deadline
        from public."BusinessProblem" b where b.id = new.problem_id;
      new.started_at := now();
      -- hạn hoàn thành dự kiến: theo ước lượng; nếu bài toán không có ước lượng thì theo "Thời hạn" của bài toán
      new.expected_end_at := case
        when v_est is not null then now() + make_interval(days => v_est)
        else greatest(app.end_of_day_vn(v_deadline), now() + interval '1 day') end;
    end if;

    if new.status = 'rejected' then perform app.check_reason_context(new.reason_option_id, 'connection_rejection'); end if;
    if new.status = 'cancelled' then perform app.check_reason_context(new.reason_option_id, 'connection_cancellation'); end if;

    if new.status = 'completed' and exists (
         select 1 from public."ConnectionMilestone" m where m.connection_id = new.id and m.status <> 'completed') then
      raise exception 'Cần xác nhận hoàn tất mọi mốc tiến độ trước khi hoàn thành kết nối' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger trg_cr_state before insert or update on public."ConnectionRequest"
  for each row execute function app.connection_state_machine();

-- Sau khi đổi trạng thái: đồng bộ bài toán, sinh mốc tiến độ, đóng các yêu cầu chờ khác
create or replace function app.connection_after_status() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_pcts jsonb;
  v_reason integer;
begin
  if new.status = old.status then return null; end if;

  if new.status = 'in_progress' then
    update public."BusinessProblem" set solve_status = 'in_progress' where id = new.problem_id;

    -- mốc tiến độ mặc định (SystemSetting.default_milestones, vd [50,75,100])
    select s.value into v_pcts from public."SystemSetting" s where s.setting_key = 'default_milestones';
    insert into public."ConnectionMilestone" (connection_id, seq, title, target_percent)
    select new.id, x.ord::smallint, 'Hoàn thành ' || x.pct || '%', x.pct::smallint
      from jsonb_array_elements_text(coalesce(v_pcts, '[50,75,100]'::jsonb)) with ordinality as x(pct, ord)
    on conflict do nothing;

    -- bài toán chỉ một nhóm thực hiện: các yêu cầu đang chờ khác bị từ chối tự động (người phản hồi = hệ thống)
    select r.id into v_reason from public."ReasonOption" r
     where r.reason_context = 'connection_rejection' and r.code = 'chose_other_partner';
    with closed as (
      update public."ConnectionRequest"
         set status = 'rejected', responded_by = null, reason_option_id = v_reason,
             reason_note = 'Hệ thống: bài toán đã có nhóm thực hiện.'
       where problem_id = new.problem_id and status = 'pending' and id <> new.id
      returning id, requested_by
    )
    insert into public."Notification" (recipient_id, type, title, body, link_path, connection_id)
    select c.requested_by, 'connection_rejected', 'Yêu cầu kết nối đã được đóng',
           'Bài toán đã có nhóm khác thực hiện.', '/connections/' || c.id, c.id
      from closed c;
  elsif new.status = 'completed' then
    update public."BusinessProblem" set solve_status = 'solved' where id = new.problem_id;
  elsif new.status = 'cancelled' then
    update public."BusinessProblem" set solve_status = 'open' where id = new.problem_id;
  end if;
  return null;
end $$;
create trigger trg_cr_after_status after update of status on public."ConnectionRequest"
  for each row execute function app.connection_after_status();

-- Mỗi sinh viên tối đa 1 kết nối đang thực hiện (kiểm khi kết nối chuyển in_progress)
create or replace function app.check_one_active_connection() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_name text;
begin
  if new.status = 'in_progress' and old.status <> 'in_progress' then
    select p.full_name into v_name
      from public."ConnectionParticipant" cp
      join public."Profile" p on p.id = cp.profile_id
     where cp.connection_id = new.id and cp.participant_role = 'member'
       and exists (select 1 from public."ConnectionParticipant" o
                     join public."ConnectionRequest" c on c.id = o.connection_id
                    where o.profile_id = cp.profile_id and o.participant_role = 'member'
                      and c.status = 'in_progress' and c.id <> new.id)
     limit 1;
    if v_name is not null then
      raise exception 'Sinh viên % đang thực hiện một kết nối khác', v_name using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger trg_cr_one_active before update of status on public."ConnectionRequest"
  for each row execute function app.check_one_active_connection();

-- ---------------------------------------------------------------- 8. MỐC TIẾN ĐỘ
create or replace function app.check_milestone() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_funding bigint;
  v_total bigint;
begin
  if new.status = 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
  else
    new.completed_at := null;
    new.completed_by := null;
  end if;
  -- tổng giải ngân không vượt kinh phí của bài toán
  select b.funding_amount_vnd into v_funding
    from public."ConnectionRequest" cr join public."BusinessProblem" b on b.id = cr.problem_id
   where cr.id = new.connection_id;
  select coalesce(sum(m.disbursement_amount_vnd), 0) + coalesce(new.disbursement_amount_vnd, 0) into v_total
    from public."ConnectionMilestone" m where m.connection_id = new.connection_id and m.id <> new.id;
  if v_funding is not null and v_total > v_funding then
    raise exception 'Tổng giải ngân vượt kinh phí của bài toán' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_milestone_check before insert or update on public."ConnectionMilestone"
  for each row execute function app.check_milestone();

-- ---------------------------------------------------------------- 9. TỆP ĐÍNH KÈM: MIME + dung lượng theo SystemSetting
create or replace function app.check_attachment() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_allowed jsonb;
  v_max_mb integer;
begin
  if new.storage_path is null then return new; end if;   -- liên kết ngoài
  select s.value into v_allowed from public."SystemSetting" s where s.setting_key = 'attachment_allowed_mime';
  if v_allowed is not null and not (v_allowed ? new.mime_type) then
    raise exception 'Định dạng tệp % không được phép', new.mime_type using errcode = '23514';
  end if;
  v_max_mb := case when new.post_id is not null then app.setting_int('post_attachment_max_mb', 10)
                   else app.setting_int('connection_attachment_max_mb', 20) end;
  if new.size_bytes > v_max_mb::bigint * 1024 * 1024 then
    raise exception 'Tệp vượt quá % MB', v_max_mb using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_attachment_check before insert or update on public."Attachment"
  for each row execute function app.check_attachment();

revoke execute on all functions in schema app from public, anon;
grant execute on function app.my_role(), app.is_staff(), app.is_admin(), app.my_company_id(),
  app.is_team_member(uuid), app.is_team_leader(uuid), app.can_manage_post(uuid), app.is_post_public(uuid),
  app.is_connection_party(uuid), app.end_of_day_vn(date), app.f_unaccent(text),
  app.notification_category(public."NotificationType"), app.setting_int(text, integer)
  to authenticated;
