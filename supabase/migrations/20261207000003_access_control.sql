-- =====================================================================================
-- UIT CONNECT — giai đoạn 2, bước 3: đăng nhập và quyền đọc (FLAW B-01, B-03, B-04, B-11, B-12, L-25, L-30, T-05)
--
-- B-01  Vai trò vào JWT bằng Custom Access Token Hook (claim user_role), proxy.ts đọc claim thay cho cookie giả.
-- B-12  Lỗi: policy item_read / bp_read viết "where p.id = id"; trong truy vấn con PostgreSQL hiểu "id" là p.id
--       (bảng gần nhất), điều kiện luôn đúng -> khách và mọi tài khoản đọc được chi tiết bài chưa duyệt / đã xóa.
--       Sửa: ghi đủ tên bảng ("PortfolioItem".id, "BusinessProblem".id).
-- B-03  Khách đọc được hồ sơ, nhóm, thành viên đang hoạt động (theo CỘT được cấp), không ghi được gì.
-- B-04  Khách thấy tệp của bài công khai (không có storage_path / external_url); link tải qua RPC attachment_link:
--       tệp is_public = true ai cũng tải, tệp còn lại phải đăng nhập.
-- B-11  Các bên của kết nối đọc được bài toán / sản phẩm của kết nối kể cả khi bài đã ẩn hoặc đã xóa.
-- L-25  Sản phẩm của nhóm do trưởng nhóm HIỆN TẠI quản lý (sửa, ẩn, xóa, gửi duyệt lại); thành viên chỉ xem.
-- L-30  Tìm sinh viên theo tên (không dấu), MSSV hoặc email đăng nhập (khớp chính xác); chỉ sinh viên được gọi.
-- T-05  Bucket công khai "avatars" (≤ 1 MB, chỉ ảnh), mỗi người chỉ ghi thư mục <uid>/ của mình.
-- Policy mới gọi (select auth.uid()) / (select app.is_staff()) để PostgreSQL tính một lần cho cả câu lệnh
-- (khuyến nghị hiệu năng RLS của Supabase), không tính lại cho từng dòng.
-- =====================================================================================

-- ---------------------------------------------------------------- 1. CUSTOM ACCESS TOKEN HOOK (B-01)
-- Supabase Auth gọi hàm này mỗi lần cấp / làm mới token. Không SECURITY DEFINER: chạy bằng supabase_auth_admin,
-- role này chỉ được đọc cột id, role, is_active của Profile (grant + policy bên dưới).
create or replace function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable set search_path = public as $$
declare
  v_claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  v_role   public."UserRole";
  v_active boolean;
begin
  select p.role, p.is_active into v_role, v_active
    from public."Profile" p where p.id = (event ->> 'user_id')::uuid;
  if v_role is null then
    v_claims := v_claims - 'user_role';
  else
    v_claims := jsonb_set(v_claims, '{user_role}', to_jsonb(v_role::text));
    v_claims := jsonb_set(v_claims, '{user_active}', to_jsonb(coalesce(v_active, true)));
  end if;
  return jsonb_set(event, '{claims}', v_claims);
end $$;

grant usage on schema public to supabase_auth_admin;
-- Profile có index biểu thức app.f_unaccent(full_name) (ix_profile_search). Khi lập kế hoạch truy vấn, PostgreSQL inline
-- hàm SQL này và cần quyền USAGE trên schema extensions (extensions.unaccent). Supabase không cấp sẵn quyền đó cho
-- supabase_auth_admin -> thiếu dòng dưới thì hook lỗi "permission denied for schema extensions" và mọi lần đăng nhập
-- trả 500. Chỉ cấp USAGE (không cấp CREATE).
grant usage on schema extensions to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
grant select (id, role, is_active) on public."Profile" to supabase_auth_admin;
drop policy if exists profile_auth_admin_read on public."Profile";
create policy profile_auth_admin_read on public."Profile" as permissive for select to supabase_auth_admin using (true);

-- ---------------------------------------------------------------- 2. HÀM QUYỀN DÙNG CHUNG
-- Trưởng nhóm hiện tại của nhóm sở hữu sản phẩm (L-25)
create or replace function app.is_item_leader(p_item uuid, p_profile uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."PortfolioItem" i where i.id = p_item and app.is_team_leader(i.team_id, p_profile)) $$;

-- Thành viên đang hoạt động của nhóm sở hữu sản phẩm (xem được sản phẩm của nhóm ở mọi trạng thái)
create or replace function app.is_item_team_member(p_item uuid, p_profile uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."PortfolioItem" i where i.id = p_item and app.is_team_member(i.team_id, p_profile)) $$;

-- B-11: người gọi là một bên của kết nối gắn với bài (bài toán qua problem_id, sản phẩm qua item_id)
create or replace function app.is_problem_connection_party(p_post uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from public."ConnectionRequest" cr
     where (cr.problem_id = p_post or cr.item_id = p_post) and app.is_connection_party(cr.id)) $$;

-- L-25 + B-11: "chủ bài" = người được quản lý bài: bài toán -> doanh nghiệp đăng; project/product/paper -> trưởng nhóm
-- hiện tại của nhóm sở hữu. Bài đã xóa thì không ai quản lý nữa (nội dung đóng băng).
create or replace function app.owns_post(p_post uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public."Post" p
     where p.id = p_post and p.deleted_at is null
       and case when p.post_type = 'business_problem' then p.created_by = auth.uid()
                else app.is_item_leader(p.id) end) $$;

-- Người gọi xem được bài (giống policy post_read; dùng trong hàm SECURITY DEFINER như attachment_link)
create or replace function app.can_view_post(p_post uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public."Post" p
     where p.id = p_post
       and ((p.review_status = 'approved' and p.hidden_at is null and p.deleted_at is null)
            or (auth.uid() is not null
                and (p.created_by = auth.uid() or app.is_staff() or app.is_item_team_member(p.id)
                     or app.is_problem_connection_party(p.id))))) $$;

revoke all on function app.is_item_leader(uuid, uuid), app.is_item_team_member(uuid, uuid),
                       app.is_problem_connection_party(uuid), app.can_view_post(uuid) from public;
grant execute on function app.is_item_leader(uuid, uuid), app.is_item_team_member(uuid, uuid),
                          app.is_problem_connection_party(uuid), app.can_view_post(uuid) to anon, authenticated;

-- ---------------------------------------------------------------- 3. BÀI ĐĂNG (B-11, B-12, L-25)
drop policy if exists post_read on public."Post";
create policy post_read on public."Post" for select to anon, authenticated using (
  (review_status = 'approved' and hidden_at is null and deleted_at is null)
  or created_by = (select auth.uid())
  or (select app.is_staff())
  or ((select auth.uid()) is not null and (app.is_item_team_member(id) or app.is_problem_connection_party(id))));

drop policy if exists post_update on public."Post";
create policy post_update on public."Post" for update to authenticated
  using ((post_type = 'business_problem' and created_by = (select auth.uid()))
         or (post_type <> 'business_problem' and app.is_item_leader(id)) or (select app.is_staff()))
  with check ((post_type = 'business_problem' and created_by = (select auth.uid()))
              or (post_type <> 'business_problem' and app.is_item_leader(id)) or (select app.is_staff()));

-- B-12: ghi đủ tên bảng ở truy vấn con
drop policy if exists item_read on public."PortfolioItem";
create policy item_read on public."PortfolioItem" for select to anon, authenticated
  using (exists (select 1 from public."Post" p where p.id = "PortfolioItem".id));
drop policy if exists bp_read on public."BusinessProblem";
create policy bp_read on public."BusinessProblem" for select to anon, authenticated
  using (exists (select 1 from public."Post" p where p.id = "BusinessProblem".id));

-- L-25: chỉ trưởng nhóm đăng sản phẩm cho nhóm (lúc chèn PortfolioItem chưa có dòng nên chưa dùng được owns_post)
drop policy if exists item_insert on public."PortfolioItem";
create policy item_insert on public."PortfolioItem" for insert to authenticated
  with check (exists (select 1 from public."Post" p where p.id = "PortfolioItem".id and p.created_by = (select auth.uid()))
              and app.is_team_leader(team_id));
drop policy if exists item_update on public."PortfolioItem";
create policy item_update on public."PortfolioItem" for update to authenticated
  using (app.owns_post(id) or (select app.is_staff())) with check (app.owns_post(id) or (select app.is_staff()));

-- ---------------------------------------------------------------- 4. KHÁCH ĐỌC HỒ SƠ / NHÓM (B-03)
-- Chỉ cấp các cột công khai. Người đã đăng nhập vẫn đọc như cũ (profile_read, team_read, tm_read).
-- Supabase cấp mặc định SELECT cả bảng cho anon (default privileges của schema public): phải thu hồi quyền cả bảng
-- trước, nếu không quyền theo cột vô tác dụng và khách đọc được student_code, phone, join_code, storage_path...
revoke select on public."Profile", public."StudentTeam", public."TeamMember", public."Attachment" from anon;
grant select (id, role, full_name, avatar_url, headline, bio, faculty_id, major, cohort, academic_title,
              github_url, portfolio_url) on public."Profile" to anon;
drop policy if exists profile_anon_read on public."Profile";
create policy profile_anon_read on public."Profile" for select to anon using (is_active);

grant select (id, name, description, avatar_url, created_at) on public."StudentTeam" to anon;
drop policy if exists team_anon_read on public."StudentTeam";
create policy team_anon_read on public."StudentTeam" for select to anon using (deleted_at is null);

-- membership_status được cấp thêm để câu truy vấn dùng chung lọc 'active' cho cả khách và người đăng nhập;
-- khách vẫn chỉ thấy dòng active (policy).
grant select (team_id, profile_id, member_role, membership_status, joined_at) on public."TeamMember" to anon;
drop policy if exists tm_anon_read on public."TeamMember";
create policy tm_anon_read on public."TeamMember" for select to anon using (membership_status = 'active');

grant select on public."ProfileTag", public."ProfileExperience" to anon;
drop policy if exists ptag_anon_read on public."ProfileTag";
create policy ptag_anon_read on public."ProfileTag" for select to anon
  using (exists (select 1 from public."Profile" p where p.id = "ProfileTag".profile_id));
drop policy if exists pexp_anon_read on public."ProfileExperience";
create policy pexp_anon_read on public."ProfileExperience" for select to anon
  using (exists (select 1 from public."Profile" p where p.id = "ProfileExperience".profile_id));

-- Khách không ghi được: thu hồi quyền ghi mà Supabase cấp mặc định cho anon (RLS vốn đã chặn; đây là lớp thứ hai).
-- Bảng nội bộ khách không cần đọc: thu hồi luôn SELECT.
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke select on public."Notification", public."PostReview", public."ConnectionRequest", public."ConnectionParticipant",
                 public."ConnectionMilestone", public."ReasonOption" from anon;

-- ---------------------------------------------------------------- 5. TỆP ĐÍNH KÈM (B-04)
grant select (id, post_id, attachment_kind, label, file_name, mime_type, size_bytes, is_public, created_at)
  on public."Attachment" to anon;
drop policy if exists att_anon_read on public."Attachment";
create policy att_anon_read on public."Attachment" for select to anon
  using (post_id is not null and exists (select 1 from public."Post" p where p.id = "Attachment".post_id));

-- Link mở / tải tệp: tệp bài đăng -> người gọi xem được bài VÀ (tệp công khai HOẶC đã đăng nhập);
-- tệp kết nối -> các bên của kết nối hoặc giảng viên. Ngược lại 42501.
create or replace function public.attachment_link(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a public."Attachment";
begin
  select * into a from public."Attachment" where id = p_id;
  if not found then
    raise exception 'Không tìm thấy tệp đính kèm' using errcode = 'no_data_found';
  end if;
  if a.post_id is not null then
    if not app.can_view_post(a.post_id) then
      raise exception 'Bạn không có quyền xem tệp này' using errcode = 'insufficient_privilege';
    end if;
    if auth.uid() is null and not a.is_public then
      raise exception 'Đăng nhập để xem tệp này' using errcode = 'insufficient_privilege';
    end if;
  elsif auth.uid() is null or not (app.is_connection_party(a.connection_id) or app.is_staff()) then
    raise exception 'Bạn không có quyền xem tệp này' using errcode = 'insufficient_privilege';
  end if;
  return jsonb_build_object(
    'bucket', case when a.post_id is not null then 'post-attachments' else 'connection-attachments' end,
    'storage_path', a.storage_path, 'external_url', a.external_url, 'file_name', a.file_name,
    'mime_type', a.mime_type, 'post_id', a.post_id, 'connection_id', a.connection_id, 'is_public', a.is_public);
end $$;
revoke all on function public.attachment_link(uuid) from public;
grant execute on function public.attachment_link(uuid) to anon, authenticated;

-- Storage: khách chỉ đọc được object là tệp công khai của bài khách xem được
create or replace function app.is_public_post_file(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public."Attachment" a join public."Post" p on p.id = a.post_id
                  where a.storage_path = p_name and a.is_public
                    and p.review_status = 'approved' and p.hidden_at is null and p.deleted_at is null) $$;
revoke all on function app.is_public_post_file(text) from public;
grant execute on function app.is_public_post_file(text) to anon, authenticated;
grant execute on function app.path_uuid(text) to anon;

drop policy if exists post_files_anon_read on storage.objects;
create policy post_files_anon_read on storage.objects for select to anon
  using (bucket_id = 'post-attachments' and app.is_public_post_file(name));

-- ---------------------------------------------------------------- 6. TÌM SINH VIÊN (L-30)
-- SECURITY DEFINER để so email đăng nhập ở auth.users; KHÔNG trả email; email phải khớp chính xác
-- (không tìm theo một phần email, tránh dò danh sách email).
create or replace function public.search_students(p_query text, p_limit integer default 20)
returns table (id uuid, full_name text, student_code text, major text, cohort text, avatar_url text)
language plpgsql stable security definer set search_path = public as $$
declare v_q text := btrim(coalesce(p_query, ''));
begin
  if app.my_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được tìm sinh viên để mời vào nhóm' using errcode = 'insufficient_privilege';
  end if;
  if char_length(v_q) < 2 then return; end if;
  return query
    select p.id, p.full_name, p.student_code, p.major, p.cohort, p.avatar_url
      from public."Profile" p
     where p.role = 'student' and p.is_active
       and (p.student_code = v_q
            or lower(app.f_unaccent(p.full_name)) like
               '%' || lower(app.f_unaccent(replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_'))) || '%'
            or (position('@' in v_q) > 1
                and p.id in (select u.id from auth.users u where lower(u.email) = lower(v_q))))
     order by p.full_name
     limit least(greatest(coalesce(p_limit, 20), 1), 50);
end $$;
revoke all on function public.search_students(text, integer) from public, anon;
grant execute on function public.search_students(text, integer) to authenticated;

-- ---------------------------------------------------------------- 7. ẢNH ĐẠI DIỆN / LOGO (T-05)
insert into public."SystemSetting" (setting_key, value, description) values
  ('avatar_max_mb', '1', 'Dung lượng tối đa ảnh đại diện / logo (bucket avatars)')
on conflict (setting_key) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists avatars_read on storage.objects;
drop policy if exists avatars_insert on storage.objects;
drop policy if exists avatars_update on storage.objects;
drop policy if exists avatars_delete on storage.objects;
create policy avatars_read on storage.objects for select to anon, authenticated using (bucket_id = 'avatars');
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
