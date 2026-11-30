-- =====================================================================================
-- UIT CONNECT v1.1 — tài khoản, hàm trợ giúp phân quyền, updated_at
-- Chạy SAU 20261130000001_schema_v1_1_tables.sql (bảng giữ nguyên văn, không sửa).
--
-- Mọi hàm trợ giúp dùng SECURITY DEFINER + search_path = '' để policy RLS gọi được mà
-- không bị RLS của chính bảng đó chặn (tránh đệ quy policy).
-- =====================================================================================

-- ---------------------------------------------------------------- 1. HÀM TRỢ GIÚP PHÂN QUYỀN
-- Vai trò của người đang gọi; NULL nếu chưa đăng nhập hoặc tài khoản bị khóa
create or replace function app.my_role() returns public."UserRole"
language sql stable security definer set search_path = ''
as $$ select p.role from public."Profile" p where p.id = (select auth.uid()) and p.is_active $$;

create or replace function app.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(app.my_role() in ('lecturer','admin'), false) $$;

create or replace function app.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(app.my_role() = 'admin', false) $$;

-- Doanh nghiệp của người đang gọi (1 tài khoản = 1 doanh nghiệp)
create or replace function app.my_company_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select c.id from public."Company" c where c.owner_id = (select auth.uid()) and app.my_role() = 'company' $$;

-- Thành viên ĐANG HOẠT ĐỘNG của nhóm (lời mời chưa nhận không tính)
create or replace function app.is_team_member(p_team uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select app.my_role() is not null and exists (
        select 1 from public."TeamMember" tm
         where tm.team_id = p_team and tm.profile_id = (select auth.uid()) and tm.membership_status = 'active') $$;

create or replace function app.is_team_leader(p_team uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select app.my_role() is not null and exists (
        select 1 from public."TeamMember" tm
         where tm.team_id = p_team and tm.profile_id = (select auth.uid())
           and tm.membership_status = 'active' and tm.member_role = 'leader') $$;

-- Người đang gọi có quyền quản lý bài đăng: tác giả, thành viên nhóm sở hữu sản phẩm, hoặc chủ doanh nghiệp của bài toán
create or replace function app.can_manage_post(p_post uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select app.my_role() is not null and (
          exists (select 1 from public."Post" p where p.id = p_post and p.created_by = (select auth.uid()))
       or exists (select 1 from public."PortfolioItem" i where i.id = p_post and app.is_team_member(i.team_id))
       or exists (select 1 from public."BusinessProblem" b
                    join public."Company" c on c.id = b.company_id
                   where b.id = p_post and c.owner_id = (select auth.uid()))) $$;

-- Bài đăng đang công khai (đã duyệt, không ẩn, không xóa)
create or replace function app.is_post_public(p_post uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public."Post" p
                      where p.id = p_post and p.review_status = 'approved' and p.hidden_at is null and p.deleted_at is null) $$;

-- Người đang gọi là một bên của kết nối: người gửi, ứng viên cá nhân, thành viên nhóm, chủ bài toán, người tham gia
create or replace function app.is_connection_party(p_conn uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select app.my_role() is not null and exists (
        select 1 from public."ConnectionRequest" cr
          join public."BusinessProblem" b on b.id = cr.problem_id
          join public."Company" c on c.id = b.company_id
         where cr.id = p_conn
           and (cr.requested_by = (select auth.uid())
             or cr.applicant_id = (select auth.uid())
             or c.owner_id = (select auth.uid())
             or (cr.team_id is not null and app.is_team_member(cr.team_id))
             or exists (select 1 from public."ConnectionParticipant" cp
                         where cp.connection_id = cr.id and cp.profile_id = (select auth.uid())))) $$;

-- Thời điểm cuối ngày (giờ Việt Nam) của một ngày
create or replace function app.end_of_day_vn(d date) returns timestamptz
language sql immutable parallel safe
as $$ select ((d + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh') - interval '1 second' $$;

revoke execute on all functions in schema app from public, anon;
grant usage on schema app to authenticated;
-- app.f_unaccent gọi extensions.unaccent (tìm kiếm không dấu); Supabase đã cấp sẵn, ghi lại cho chắc
grant usage on schema extensions to authenticated;
grant execute on function app.my_role(), app.is_staff(), app.is_admin(), app.my_company_id(),
  app.is_team_member(uuid), app.is_team_leader(uuid), app.can_manage_post(uuid), app.is_post_public(uuid),
  app.is_connection_party(uuid), app.end_of_day_vn(date), app.f_unaccent(text),
  app.notification_category(public."NotificationType"), app.setting_int(text, integer)
  to authenticated;

-- ---------------------------------------------------------------- 2. TẠO PROFILE KHI ĐĂNG KÝ
-- Chỉ nhận role student | company từ metadata (giá trị khác -> student). Giảng viên/admin do admin cấp.
-- MSSV sinh từ email @gm.uit.edu.vn (phần trước @ gồm 6–12 chữ số) cho tài khoản sinh viên.
create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_role public."UserRole" := case when new.raw_user_meta_data ->> 'role' = 'company' then 'company' else 'student' end;
  v_name text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  v_local text := split_part(lower(coalesce(new.email, '')), '@', 1);
  v_code text;
begin
  if v_role = 'student' and lower(coalesce(new.email, '')) like '%@gm.uit.edu.vn' and v_local ~ '^[0-9]{6,12}$' then
    v_code := v_local;
  end if;
  insert into public."Profile" (id, role, full_name, student_code)
  values (new.id, v_role, left(coalesce(v_name, split_part(coalesce(new.email, 'Người dùng'), '@', 1)), 120), v_code)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function app.handle_new_user();

-- ---------------------------------------------------------------- 3. QUẢN TRỊ TÀI KHOẢN
create or replace function public.rpc_admin_set_role(p_user uuid, p_role public."UserRole")
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not app.is_admin() then raise exception 'Chỉ quản trị viên được đổi vai trò' using errcode = '42501'; end if;
  if p_user = (select auth.uid()) then raise exception 'Không tự đổi vai trò của chính mình' using errcode = '42501'; end if;
  update public."Profile" set role = p_role,
         student_code = case when p_role = 'student' then student_code end
   where id = p_user;
  if not found then raise exception 'Không tìm thấy tài khoản' using errcode = 'P0002'; end if;
end $$;

create or replace function public.rpc_admin_set_active(p_user uuid, p_active boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not app.is_admin() then raise exception 'Chỉ quản trị viên được khóa/mở tài khoản' using errcode = '42501'; end if;
  if p_user = (select auth.uid()) then raise exception 'Không tự khóa chính mình' using errcode = '42501'; end if;
  update public."Profile" set is_active = coalesce(p_active, false) where id = p_user;
  if not found then raise exception 'Không tìm thấy tài khoản' using errcode = 'P0002'; end if;
  -- banned_until chặn đăng nhập và làm mới phiên
  update auth.users set banned_until = case when p_active then null else 'infinity'::timestamptz end where id = p_user;
end $$;

revoke execute on function public.rpc_admin_set_role(uuid, public."UserRole") from public, anon;
revoke execute on function public.rpc_admin_set_active(uuid, boolean) from public, anon;
grant execute on function public.rpc_admin_set_role(uuid, public."UserRole") to authenticated;
grant execute on function public.rpc_admin_set_active(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------- 4. updated_at TỰ ĐỘNG
create or replace function app.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['Profile','SystemSetting','Company','StudentTeam','Post','ConnectionRequest'] loop
    execute format('drop trigger if exists trg_touch_updated_at on public.%I', t);
    execute format('create trigger trg_touch_updated_at before update on public.%I
                    for each row execute function app.touch_updated_at()', t);
  end loop;
end $$;
