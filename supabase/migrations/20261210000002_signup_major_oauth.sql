-- =====================================================================================
-- UIT CONNECT — đăng ký tài khoản: người đại diện doanh nghiệp (L-08), ngành -> khoa (L-09),
-- đăng nhập Google / Apple (L-14). Quyết định của nhóm ngày 10/12/2026 (docs/TRANG-THAI.md mục 20).
--
-- L-08  Form đăng ký doanh nghiệp có thêm "Họ tên người đại diện": Profile.full_name = người đại diện (trước đây lớp
--       nối ghi tên doanh nghiệp vào full_name), Company.representative_name = người đại diện.
-- L-09  Danh mục ngành của UIT ("Major"), mỗi ngành thuộc một khoa. Sinh viên chọn ngành, trigger trg_profile_major tự
--       gán khoa (Profile.faculty_id) theo ngành; ngành không có trong danh mục bị từ chối. Thẻ / trang sản phẩm vẫn
--       hiện khoa (PortfolioItem.faculty_id lấy từ khoa của người đăng), chi tiết hồ sơ sinh viên hiện ngành.
-- L-14  Tài khoản tạo mới bằng Google / Apple (raw_app_meta_data.provider khác 'email', metadata không có role) chưa
--       chọn vai trò và chưa đồng ý điều khoản: Profile.signup_pending = true, JWT có claim signup_pending. Người dùng
--       hoàn tất ở /register/complete -> RPC complete_signup (Sinh viên / Doanh nghiệp, thông tin bắt buộc, đồng ý
--       điều khoản). Email đã có tài khoản thì Supabase nối danh tính vào tài khoản cũ, không qua bước này.
--       Chỉ hệ thống / admin đổi được signup_pending (tg_profile_guard).
-- =====================================================================================

-- ---------------------------------------------------------------- 1. DANH MỤC NGÀNH (L-09)
create table if not exists public."Major" (
  id          integer generated always as identity primary key,
  code        text not null unique check (code ~ '^[A-Z]{2,8}$'),
  name        text not null unique check (char_length(btrim(name)) between 2 and 120),
  faculty_id  integer not null references public."Faculty"(id) on delete restrict,
  sort_order  smallint not null default 0,
  is_active   boolean not null default true
);
create index if not exists ix_major_faculty on public."Major" (faculty_id);

-- Ngành -> khoa theo danh mục khoa của schema v1.1 (bảng "Faculty") và bộ dữ liệu mock (supabase/seed/02_bulk_lib.sql).
-- Thêm / đổi ngành: migration mới, đồng thời sửa MAJORS trong src/constants/options.ts.
insert into public."Major" (code, name, faculty_id, sort_order)
select v.code, v.name, f.id, v.ord
  from (values
    ('KHMT',  'Khoa học Máy tính',                     'CS',  1),
    ('TTNT',  'Trí tuệ Nhân tạo',                      'CS',  2),
    ('KTPM',  'Kỹ thuật Phần mềm',                     'SE',  3),
    ('HTTT',  'Hệ thống Thông tin',                    'IS',  4),
    ('TMDT',  'Thương mại Điện tử',                    'IS',  5),
    ('KHDL',  'Khoa học Dữ liệu',                      'IS',  6),
    ('MMTT',  'Mạng máy tính và Truyền thông dữ liệu', 'NC',  7),
    ('ATTT',  'An toàn Thông tin',                     'NC',  8),
    ('KTMT',  'Kỹ thuật Máy tính',                     'FCE', 9),
    ('CNTT',  'Công nghệ Thông tin',                   'FIT', 10),
    ('TTDPT', 'Truyền thông Đa phương tiện',           'FIT', 11),
    ('TKVM',  'Thiết kế Vi mạch',                      'FCE', 12)   -- trường có 6 khoa (U-44): ngành thuộc khoa Kỹ thuật Máy tính
  ) as v(code, name, fac, ord)
  join public."Faculty" f on f.code = v.fac
on conflict (code) do nothing;

alter table public."Major" enable row level security;
revoke all on public."Major" from anon, authenticated;
grant select on public."Major" to anon, authenticated;
grant insert, update, delete on public."Major" to authenticated;
drop policy if exists major_read on public."Major";
drop policy if exists major_admin_insert on public."Major";
drop policy if exists major_admin_update on public."Major";
drop policy if exists major_admin_delete on public."Major";
create policy major_read on public."Major" for select to anon, authenticated using (true);
create policy major_admin_insert on public."Major" for insert to authenticated with check ((select app.is_admin()));
create policy major_admin_update on public."Major" for update to authenticated
  using ((select app.is_admin())) with check ((select app.is_admin()));
create policy major_admin_delete on public."Major" for delete to authenticated using ((select app.is_admin()));

-- Chọn ngành -> khoa theo ngành. Nhận tên ngành (không phân biệt hoa thường) hoặc mã ngành; lưu lại đúng tên trong danh
-- mục. Sửa riêng khoa khi đã có ngành thì khoa vẫn theo ngành.
create or replace function app.tg_profile_major() returns trigger language plpgsql as $$
declare v_major public."Major";
begin
  if new.major is null or btrim(new.major) = '' then
    new.major := null;
    return new;
  end if;
  if tg_op = 'UPDATE' and new.major is not distinct from old.major and new.faculty_id is not distinct from old.faculty_id then
    return new;
  end if;
  select * into v_major from public."Major" m
   where m.is_active and (lower(m.name) = lower(btrim(new.major)) or m.code = upper(btrim(new.major)))
   limit 1;
  if v_major.id is null then
    raise exception 'Ngành "%" không có trong danh mục', btrim(new.major) using errcode = 'check_violation';
  end if;
  new.major := v_major.name;
  new.faculty_id := v_major.faculty_id;
  return new;
end $$;

drop trigger if exists trg_profile_major on public."Profile";
create trigger trg_profile_major before insert or update of major, faculty_id on public."Profile"
  for each row execute function app.tg_profile_major();

-- ---------------------------------------------------------------- 2. CHỜ HOÀN TẤT ĐĂNG KÝ (L-14)
alter table public."Profile" add column if not exists signup_pending boolean not null default false;

-- Chỉ admin hoặc hệ thống đổi được role, MSSV, trạng thái tài khoản và cờ chờ hoàn tất đăng ký (L-14)
create or replace function app.tg_profile_guard() returns trigger language plpgsql as $$
begin
  if not app.is_system() and not app.is_admin() then
    if (new.role, new.student_code, new.is_active, new.signup_pending)
       is distinct from (old.role, old.student_code, old.is_active, old.signup_pending) then
      raise exception 'Không được tự đổi role, MSSV hoặc trạng thái tài khoản' using errcode = 'insufficient_privilege';
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- 3. TẠO HỒ SƠ KHI ĐĂNG KÝ (L-08, L-09, L-14)
-- Thay bản của 20261130000002. Giữ nguyên: không cho tự chọn lecturer / admin, MSSV tự điền với email trường,
-- đồng ý điều khoản theo phiên bản trong SystemSetting.
create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_meta     jsonb   := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_email    text    := lower(coalesce(new.email, ''));
  v_provider text    := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
  -- L-14: tạo bằng Google / Apple, không qua form đăng ký nên chưa có vai trò -> chờ hoàn tất đăng ký
  v_pending  boolean := v_provider <> 'email' and not (v_meta ? 'role');
  v_role     public."UserRole" := case when v_meta ->> 'role' = 'company' then 'company' else 'student' end;
  v_code     text    := case when v_email ~ '^[0-9]{6,12}@gm\.uit\.edu\.vn$' then split_part(v_email, '@', 1) end;
  v_ok       boolean := not v_pending and coalesce((v_meta ->> 'accepted_terms')::boolean, false);
  v_company  text    := nullif(btrim(v_meta ->> 'company_name'), '');
  v_rep      text;
  v_name     text;
begin
  v_name := coalesce(nullif(btrim(v_meta ->> 'full_name'), ''), nullif(btrim(v_meta ->> 'name'), ''), v_company,
                     nullif(split_part(v_email, '@', 1), ''), 'Người dùng');
  insert into public."Profile"(id, role, full_name, avatar_url, faculty_id, major, cohort, student_code, contact_email, phone,
                               terms_version_accepted, privacy_version_accepted, consented_at, signup_pending)
  values (new.id, v_role, left(v_name, 120),
          -- ảnh đại diện của tài khoản Google / Apple (nếu có)
          case when v_provider <> 'email' then nullif(coalesce(v_meta ->> 'avatar_url', v_meta ->> 'picture'), '') end,
          (select f.id from public."Faculty" f
            where f.code = v_meta ->> 'faculty_code' or lower(f.name) = lower(v_meta ->> 'faculty_name') limit 1),
          -- L-09: trg_profile_major đổi ngành thành khoa
          nullif(btrim(v_meta ->> 'major'), ''), nullif(v_meta ->> 'cohort', ''),
          case when v_role = 'student' then v_code end,
          nullif(v_email, ''), nullif(v_meta ->> 'phone', ''),
          case when v_ok then app.setting_json('terms_version') #>> '{}' end,
          case when v_ok then app.setting_json('privacy_version') #>> '{}' end,
          case when v_ok then now() end,
          v_pending);
  if v_role = 'company' and not v_pending and v_company is not null then
    -- L-08: người đại diện = người đăng ký (representative_name, hoặc full_name khi khác tên doanh nghiệp)
    v_rep := coalesce(nullif(btrim(v_meta ->> 'representative_name'), ''),
                      case when nullif(btrim(v_meta ->> 'full_name'), '') is distinct from v_company
                           then nullif(btrim(v_meta ->> 'full_name'), '') end);
    insert into public."Company"(owner_id, name, contact_email, phone, website, representative_name)
    values (new.id, v_company, v_email, nullif(v_meta ->> 'phone', ''), nullif(v_meta ->> 'website', ''),
            case when char_length(v_rep) between 2 and 150 then v_rep end);
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- 4. HOÀN TẤT ĐĂNG KÝ GOOGLE / APPLE (L-14)
-- p: { role: 'student' | 'company', full_name, accepted_terms, phone?,
--      student: major, cohort?;  company: company_name, website? }
-- full_name của doanh nghiệp là họ tên người đại diện (L-08).
create or replace function public.complete_signup(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid     uuid := auth.uid();
  v_p       public."Profile";
  v_role    text := p ->> 'role';
  v_name    text := nullif(btrim(p ->> 'full_name'), '');
  v_company text := nullif(btrim(p ->> 'company_name'), '');
  v_major   text := nullif(btrim(p ->> 'major'), '');
  v_phone   text := nullif(btrim(p ->> 'phone'), '');
  v_email   text;
  v_prev    text;
begin
  if v_uid is null then
    raise exception 'Vui lòng đăng nhập để tiếp tục' using errcode = 'insufficient_privilege';
  end if;
  select * into v_p from public."Profile" where id = v_uid for update;
  if v_p.id is null or not v_p.signup_pending then
    raise exception 'Tài khoản đã hoàn tất đăng ký' using errcode = 'check_violation';
  end if;
  if v_role is null or v_role not in ('student', 'company') then
    raise exception 'Hãy chọn loại tài khoản Sinh viên hoặc Doanh nghiệp' using errcode = 'check_violation';
  end if;
  if not coalesce((p ->> 'accepted_terms')::boolean, false) then
    raise exception 'Bạn cần đồng ý với quy chế hoạt động và chính sách dữ liệu' using errcode = 'check_violation';
  end if;
  if v_name is null then
    raise exception 'Vui lòng nhập %', case when v_role = 'company' then 'họ tên người đại diện' else 'họ và tên' end
      using errcode = 'check_violation';
  end if;
  if v_role = 'student' and v_major is null then
    raise exception 'Vui lòng chọn ngành' using errcode = 'check_violation';
  end if;
  if v_role = 'company' and (v_company is null or char_length(v_company) < 2) then
    raise exception 'Vui lòng nhập tên doanh nghiệp' using errcode = 'check_violation';
  end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid;

  v_prev := app.sys_on();
  update public."Profile"
     set role = v_role::public."UserRole",
         full_name = left(v_name, 120),
         major = case when v_role = 'student' then v_major end,
         faculty_id = case when v_role = 'student' then faculty_id end,
         cohort = case when v_role = 'student' then nullif(btrim(p ->> 'cohort'), '') end,
         student_code = case when v_role = 'student' then student_code end,
         phone = v_phone,
         terms_version_accepted = app.setting_json('terms_version') #>> '{}',
         privacy_version_accepted = app.setting_json('privacy_version') #>> '{}',
         consented_at = now(),
         signup_pending = false
   where id = v_uid;
  if v_role = 'company' then
    insert into public."Company"(owner_id, name, contact_email, phone, website, representative_name)
    values (v_uid, v_company, coalesce(v_email, v_p.contact_email), v_phone, nullif(btrim(p ->> 'website'), ''),
            case when char_length(v_name) between 2 and 150 then v_name end);
  end if;
  perform app.sys_off(v_prev);
end $$;
revoke all on function public.complete_signup(jsonb) from public, anon;
grant execute on function public.complete_signup(jsonb) to authenticated;

-- ---------------------------------------------------------------- 5. CLAIM signup_pending TRONG JWT (L-14)
-- Thay bản của 20261207000003. proxy.ts đọc claim để đưa tài khoản chưa hoàn tất về /register/complete.
create or replace function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable set search_path = public as $$
declare
  v_claims  jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  v_role    public."UserRole";
  v_active  boolean;
  v_pending boolean;
begin
  select p.role, p.is_active, p.signup_pending into v_role, v_active, v_pending
    from public."Profile" p where p.id = (event ->> 'user_id')::uuid;
  if v_role is null then
    v_claims := v_claims - 'user_role' - 'signup_pending';
  else
    v_claims := jsonb_set(v_claims, '{user_role}', to_jsonb(v_role::text));
    v_claims := jsonb_set(v_claims, '{user_active}', to_jsonb(coalesce(v_active, true)));
    if coalesce(v_pending, false) then
      v_claims := jsonb_set(v_claims, '{signup_pending}', 'true'::jsonb);
    else
      v_claims := v_claims - 'signup_pending';
    end if;
  end if;
  return jsonb_set(event, '{claims}', v_claims);
end $$;
grant select (signup_pending) on public."Profile" to supabase_auth_admin;
