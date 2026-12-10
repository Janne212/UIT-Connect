-- =====================================================================================
-- UIT CONNECT — vai trò quản trị viên (L-13). Quyết định của nhóm ngày 10/12/2026: admin là người nắm quyền cao nhất.
--
-- Trước: frontend không có vai trò admin (admin dùng giao diện giảng viên); tạo / nâng quyền, khóa tài khoản, sửa MSSV
-- chỉ làm được bằng SQL.
-- Nay: admin có trang Quản trị (/admin) với danh sách tài khoản (kèm email đăng nhập) và các thao tác qua RPC:
--   admin_list_accounts   tìm theo tên / email / MSSV / tên doanh nghiệp, lọc vai trò và trạng thái, phân trang
--   admin_update_account  đổi vai trò (sinh viên / giảng viên / admin), khóa / mở khóa, sửa MSSV (L-22)
-- Luật (database kiểm tra):
--   * chỉ admin đang hoạt động gọi được; không tự đổi vai trò, không tự khóa mình (nên luôn còn ít nhất 1 admin đang
--     hoạt động: người gọi);
--   * tài khoản doanh nghiệp gắn với hồ sơ "Company" nên không đổi qua lại với vai trò khác;
--   * sinh viên còn ở trong nhóm (đang tham gia / được mời) hoặc còn kết nối cá nhân đang chờ / đang thực hiện thì
--     không đổi sang giảng viên / admin;
--   * MSSV chỉ có ở tài khoản sinh viên (đổi vai trò khác thì xóa MSSV), 6–12 chữ số, không trùng.
-- is_staff() / is_admin() chỉ đúng với tài khoản đang hoạt động: giảng viên / admin bị khóa mất quyền ngay, không đợi
-- token hết hạn.
-- =====================================================================================

create or replace function app.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('lecturer','admin') and is_active from public."Profile" where id = auth.uid()), false) $$;

create or replace function app.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' and is_active from public."Profile" where id = auth.uid()), false) $$;

-- ---------------------------------------------------------------- 1. DANH SÁCH TÀI KHOẢN
create or replace function public.admin_list_accounts(
  p_query text default null, p_role text default null, p_status text default null,
  p_limit integer default 20, p_offset integer default 0)
returns table (id uuid, email text, full_name text, role public."UserRole", is_active boolean, signup_pending boolean,
               student_code text, faculty_name text, major text, company_name text, created_at timestamptz,
               last_sign_in_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_q text := nullif(lower(app.f_unaccent(btrim(coalesce(p_query, '')))), '');
begin
  if not app.is_admin() then
    raise exception 'Chỉ quản trị viên được xem danh sách tài khoản' using errcode = 'insufficient_privilege';
  end if;
  return query
  select p.id, u.email::text, p.full_name, p.role, p.is_active, p.signup_pending, p.student_code, f.name, p.major, c.name,
         p.created_at, u.last_sign_in_at, count(*) over ()
    from public."Profile" p
    join auth.users u on u.id = p.id
    left join public."Faculty" f on f.id = p.faculty_id
    left join public."Company" c on c.owner_id = p.id
   where (nullif(p_role, '') is null or p.role::text = p_role)
     and (nullif(p_status, '') is null
          or (p_status = 'active' and p.is_active and not p.signup_pending)
          or (p_status = 'locked' and not p.is_active)
          or (p_status = 'pending' and p.signup_pending))
     and (v_q is null
          or strpos(lower(app.f_unaccent(p.full_name)), v_q) > 0
          or strpos(lower(u.email::text), v_q) > 0
          or strpos(coalesce(p.student_code, ''), v_q) > 0
          or strpos(lower(app.f_unaccent(coalesce(c.name, ''))), v_q) > 0)
   order by p.created_at desc, p.id
   limit least(greatest(coalesce(p_limit, 20), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0);
end $$;
revoke all on function public.admin_list_accounts(text, text, text, integer, integer) from public, anon;
grant execute on function public.admin_list_accounts(text, text, text, integer, integer) to authenticated;

-- ---------------------------------------------------------------- 2. ĐỔI VAI TRÒ / KHÓA / MSSV
-- p: { role?: 'student' | 'lecturer' | 'admin', is_active?: boolean, student_code?: text ('' = xóa) }
create or replace function public.admin_update_account(p_user uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me     uuid := auth.uid();
  v_old    public."Profile";
  v_role   public."UserRole";
  v_active boolean;
  v_code   text;
begin
  if not app.is_admin() then
    raise exception 'Chỉ quản trị viên được thực hiện thao tác này' using errcode = 'insufficient_privilege';
  end if;
  select * into v_old from public."Profile" where id = p_user for update;
  if v_old.id is null then
    raise exception 'Không tìm thấy tài khoản' using errcode = 'no_data_found';
  end if;
  if p ? 'role' and coalesce(p ->> 'role', '') not in ('student', 'company', 'lecturer', 'admin') then
    raise exception 'Vai trò không hợp lệ' using errcode = 'check_violation';
  end if;
  v_role   := coalesce(nullif(p ->> 'role', '')::public."UserRole", v_old.role);
  v_active := coalesce((p ->> 'is_active')::boolean, v_old.is_active);
  v_code   := case when p ? 'student_code' then nullif(btrim(p ->> 'student_code'), '') else v_old.student_code end;

  if p_user = v_me and (v_role <> v_old.role or not v_active) then
    raise exception 'Không thể tự đổi vai trò hoặc tự khóa tài khoản của chính mình' using errcode = 'check_violation';
  end if;
  if v_role <> v_old.role then
    if v_old.role = 'company' or v_role = 'company' then
      raise exception 'Không đổi được vai trò giữa doanh nghiệp và các vai trò khác (tài khoản doanh nghiệp gắn với hồ sơ doanh nghiệp)'
        using errcode = 'check_violation';
    end if;
    if v_old.signup_pending then
      raise exception 'Tài khoản chưa hoàn tất đăng ký nên chưa đổi được vai trò' using errcode = 'check_violation';
    end if;
    if v_old.role = 'student' and (
         exists (select 1 from public."TeamMember" m where m.profile_id = p_user and m.membership_status in ('active', 'invited'))
      or exists (select 1 from public."ConnectionRequest" c where c.applicant_id = p_user and c.status in ('pending', 'in_progress'))) then
      raise exception 'Sinh viên còn ở trong nhóm hoặc còn kết nối đang mở: cần rời nhóm và kết thúc kết nối trước khi đổi vai trò'
        using errcode = 'check_violation';
    end if;
  end if;
  if v_role <> 'student' then
    v_code := null;
  elsif v_code is not null and v_code !~ '^[0-9]{6,12}$' then
    raise exception 'MSSV gồm 6–12 chữ số' using errcode = 'check_violation';
  end if;
  if v_code is not null and exists (select 1 from public."Profile" o where o.student_code = v_code and o.id <> p_user) then
    raise exception 'MSSV này đã thuộc tài khoản khác' using errcode = 'unique_violation';
  end if;

  update public."Profile" set role = v_role, is_active = v_active, student_code = v_code where id = p_user;
end $$;
revoke all on function public.admin_update_account(uuid, jsonb) from public, anon;
grant execute on function public.admin_update_account(uuid, jsonb) to authenticated;
