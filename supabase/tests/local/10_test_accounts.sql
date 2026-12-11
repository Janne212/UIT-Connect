-- Tài khoản thử cho bộ test cục bộ (CHỈ dùng trong database tạm).
-- Đăng ký qua auth.users -> trigger handle_new_user tạo "Profile"; staff được nâng vai trò bằng SQL
-- (đúng quy trình "admin đầu tiên tạo bằng SQL").

create schema if not exists test;
grant usage on schema test to anon, authenticated;

create table test.ids (name text primary key, id uuid not null);
grant select on test.ids to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', '24520001@gm.uit.edu.vn', '{"full_name":"Sinh viên A","role":"student"}'),
  ('aaaaaaaa-0000-4000-8000-000000000002', '24520002@gm.uit.edu.vn', '{"full_name":"Sinh viên B","role":"student"}'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'a2@gmail.com',           '{"full_name":"Sinh viên A2","role":"student"}'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'c@test.local',           '{"full_name":"Doanh nghiệp C","role":"company"}'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'c2@test.local',          '{"full_name":"Doanh nghiệp C2","role":"company"}'),
  ('aaaaaaaa-0000-4000-8000-000000000006', 'l@test.local',           '{"full_name":"Giảng viên L"}'),
  ('aaaaaaaa-0000-4000-8000-000000000007', 'q@test.local',           '{"full_name":"Quản trị Q"}'),
  -- tự xưng admin qua user_metadata -> phải thành student
  ('aaaaaaaa-0000-4000-8000-000000000008', 'x@test.local',           '{"full_name":"Kẻ tự xưng","role":"admin"}'),
  ('aaaaaaaa-0000-4000-8000-000000000009', '24520009@gm.uit.edu.vn', '{"full_name":"Sinh viên D","role":"student"}');

update public."Profile" set role = 'lecturer', student_code = null where id = 'aaaaaaaa-0000-4000-8000-000000000006';
update public."Profile" set role = 'admin',    student_code = null where id = 'aaaaaaaa-0000-4000-8000-000000000007';
update public."Profile" set faculty_id = (select id from public."Faculty" where code = 'CS')
 where id = 'aaaaaaaa-0000-4000-8000-000000000001';

insert into test.ids values
  ('A',  'aaaaaaaa-0000-4000-8000-000000000001'),
  ('B',  'aaaaaaaa-0000-4000-8000-000000000002'),
  ('A2', 'aaaaaaaa-0000-4000-8000-000000000003'),
  ('C',  'aaaaaaaa-0000-4000-8000-000000000004'),
  ('C2', 'aaaaaaaa-0000-4000-8000-000000000005'),
  ('L',  'aaaaaaaa-0000-4000-8000-000000000006'),
  ('Q',  'aaaaaaaa-0000-4000-8000-000000000007'),
  ('X',  'aaaaaaaa-0000-4000-8000-000000000008'),
  ('D',  'aaaaaaaa-0000-4000-8000-000000000009');

-- Đăng nhập giả lập: đặt JWT claims giống PostgREST. Sau đó gọi "set role authenticated".
create or replace function test.login(p_name text) returns void
language plpgsql as $$
declare v uuid;
begin
  select id into v from test.ids where name = p_name;
  if v is null then raise exception 'không có tài khoản thử %', p_name; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, false);
end $$;

-- Về lại "hệ thống" (auth.uid() IS NULL) cho các bước dựng dữ liệu bằng quyền postgres
create or replace function test.logout() returns void
language sql as $$ select set_config('request.jwt.claims', '', false) $$;

create or replace function test.id(p_name text) returns uuid
language sql stable as $$ select id from test.ids where name = p_name $$;

create or replace function test.reason(p_context text, p_code text) returns integer
language sql stable security definer as $$
  select id from public."ReasonOption" where reason_context::text = p_context and code = p_code $$;

create or replace function test.tag(p_slug text) returns integer
language sql stable security definer as $$ select id from public."Tag" where slug = p_slug $$;

-- Lưu id sinh ra trong lúc test (chạy với quyền postgres để ghi vào test.ids)
create or replace function test.remember(p_name text, p_id uuid) returns void
language sql security definer as $$
  insert into test.ids values (p_name, p_id) on conflict (name) do update set id = excluded.id
$$;

create or replace function test.ok(p_cond boolean, p_msg text) returns void
language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'FAIL: %', p_msg; end if;
  raise notice 'PASS: %', p_msg;
end $$;

-- Chạy câu lệnh và yêu cầu lỗi đúng SQLSTATE
create or replace function test.err(p_sql text, p_code text, p_msg text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlstate = p_code then
      raise notice 'PASS: % [% %]', p_msg, sqlstate, sqlerrm;
      return;
    end if;
    raise exception 'FAIL: % — mong đợi %, nhận % (%)', p_msg, p_code, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % — mong đợi lỗi %, nhưng câu lệnh chạy thành công', p_msg, p_code;
end $$;

-- Như test.err nhưng chạy luôn các ràng buộc hoãn tới cuối giao dịch (constraint trigger deferrable, vd L-28):
-- trong khối exception (giao dịch con) ràng buộc hoãn không tự chạy nên phải "set constraints all immediate".
create or replace function test.err_commit(p_sql text, p_code text, p_msg text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
    set constraints all immediate;
  exception when others then
    if sqlstate = p_code then
      raise notice 'PASS: % [% %]', p_msg, sqlstate, sqlerrm;
      return;
    end if;
    raise exception 'FAIL: % — mong đợi %, nhận % (%)', p_msg, p_code, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % — mong đợi lỗi %, nhưng câu lệnh chạy thành công', p_msg, p_code;
end $$;

-- L-28: các trường bắt buộc của bài đăng (lĩnh vực, công nghệ / kỹ năng, kết quả nổi bật hoặc quyền lợi + kết quả mong
-- đợi). Dùng: test.req('problem' | 'item') || jsonb_build_object(...) (khóa của bài ghi đè khóa mặc định).
create or replace function test.req(p_kind text) returns jsonb
language sql immutable as $$
  select case when p_kind = 'problem' then jsonb_build_object(
           'tag_names', jsonb_build_object('fields', jsonb_build_array('Trí tuệ nhân tạo (AI)'), 'techs', jsonb_build_array('Python')),
           'benefits', jsonb_build_array(jsonb_build_object('title', 'Giấy chứng nhận')),
           'deliverables', jsonb_build_array(jsonb_build_object('title', 'Báo cáo kết quả')))
         else jsonb_build_object(
           'tag_names', jsonb_build_object('fields', jsonb_build_array('Trí tuệ nhân tạo (AI)'), 'techs', jsonb_build_array('Python')),
           'highlights', jsonb_build_array(jsonb_build_object('title', 'Triển khai thử nghiệm'))) end $$;

grant execute on all functions in schema test to anon, authenticated;
