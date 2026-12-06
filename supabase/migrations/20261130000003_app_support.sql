-- =====================================================================================
-- UIT CONNECT — phần hỗ trợ ứng dụng (chạy SAU schema_v1_1_tables.sql và schema_v1_1_logic.sql)
-- KHÔNG thêm/đổi quy tắc nghiệp vụ: mọi kiểm tra quyền và trạng thái vẫn do trigger + RLS của
-- schema_v1_1_logic.sql thực hiện. Tệp này chỉ bổ sung:
--   1. View cho dashboard / hàng đợi duyệt (security_invoker -> tuân theo RLS người xem)
--   2. Storage: 2 bucket private + policy theo thư mục {post_id}/ hoặc {connection_id}/
--   3. Hàm tìm sinh viên để mời vào nhóm (tên có/không dấu hoặc MSSV)
--   4. Hàm ghi bài đăng nhiều bảng trong MỘT giao dịch (SECURITY INVOKER: chạy với quyền người gọi,
--      nên RLS và trigger của logic vẫn áp dụng y như client ghi thẳng từng bảng)
-- =====================================================================================

-- ---------------------------------------------------------------- 1. VIEW
create or replace view public."ModerationQueue" with (security_invoker = true) as
select p.id as post_id, p.post_code, p.post_type, p.title, p.created_by,
       pr.full_name as author_name,
       coalesce(t.name, c.name) as owner_name,
       r.id as review_id, r.submission_no, r.submitted_at, r.expires_at
  from public."Post" p
  join public."PostReview" r on r.post_id = p.id and r.status = 'pending_review'
  left join public."Profile" pr on pr.id = p.created_by
  left join public."PortfolioItem" i on i.id = p.id
  left join public."StudentTeam" t on t.id = i.team_id
  left join public."BusinessProblem" b on b.id = p.id
  left join public."Company" c on c.id = b.company_id
 where p.deleted_at is null;

create or replace view public."ConnectionDashboard" with (security_invoker = true) as
select cr.id, cr.status, cr.direction, cr.applicant_type,
       cr.problem_id, cr.team_id, cr.applicant_id, cr.item_id, cr.requested_by, b.company_id,
       po.title as problem_title, c.name as company_name, c.owner_id as company_owner_id,
       coalesce(t.name, ap.full_name) as applicant_name,
       ip.title as item_title,
       cr.created_at, cr.expires_at, cr.responded_at, cr.started_at, cr.expected_end_at, cr.ended_at,
       coalesce(pg.progress_percent, 0) as progress_percent,
       case when cr.responded_at is not null then extract(day from cr.responded_at - cr.created_at)::int end as response_days,
       case when cr.ended_at is not null and cr.started_at is not null
            then extract(day from cr.ended_at - cr.started_at)::int end as execution_days,
       (cr.status = 'in_progress' and cr.expected_end_at < now()) as is_overdue
  from public."ConnectionRequest" cr
  join public."BusinessProblem" b on b.id = cr.problem_id
  join public."Post" po on po.id = b.id
  join public."Company" c on c.id = b.company_id
  left join public."StudentTeam" t on t.id = cr.team_id
  left join public."Profile" ap on ap.id = cr.applicant_id
  left join public."Post" ip on ip.id = cr.item_id
  left join public."ConnectionProgress" pg on pg.connection_id = cr.id;

create or replace view public."FieldInterest" with (security_invoker = true) as
select t.id as tag_id, t.name as field_name,
       count(distinct po.id) filter (where po.post_type = 'business_problem' and po.review_status = 'approved' and po.deleted_at is null) as approved_problems,
       count(distinct cr.id) filter (where cr.direction = 'company_to_team') as company_initiated_requests
  from public."Tag" t
  left join public."PostTag" pt on pt.tag_id = t.id
  left join public."Post" po on po.id = pt.post_id
  left join public."ConnectionRequest" cr on cr.problem_id = po.id
 where t.tag_kind = 'field' and t.is_active
 group by t.id, t.name;

revoke all on public."ModerationQueue", public."ConnectionDashboard", public."FieldInterest" from anon, public;
grant select on public."ModerationQueue", public."ConnectionDashboard", public."FieldInterest", public."ConnectionProgress"
  to authenticated;

-- ---------------------------------------------------------------- 2. STORAGE
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select 'post-attachments', 'post-attachments', false,
       app.setting_int('post_attachment_max_mb', 10)::bigint * 1024 * 1024,
       array(select jsonb_array_elements_text(s.value) from public."SystemSetting" s where s.setting_key = 'attachment_allowed_mime')
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select 'connection-attachments', 'connection-attachments', false,
       app.setting_int('connection_attachment_max_mb', 20)::bigint * 1024 * 1024,
       array(select jsonb_array_elements_text(s.value) from public."SystemSetting" s where s.setting_key = 'attachment_allowed_mime')
on conflict (id) do nothing;

-- id trong thư mục đầu tiên của đường dẫn (trả NULL nếu không phải uuid)
create or replace function app.path_uuid(p_name text) returns uuid
language sql immutable as $$
  select case when (storage.foldername(p_name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then ((storage.foldername(p_name))[1])::uuid end $$;
grant execute on function app.path_uuid(text) to authenticated;

drop policy if exists post_files_read on storage.objects;
drop policy if exists post_files_write on storage.objects;
drop policy if exists conn_files_read on storage.objects;
drop policy if exists conn_files_write on storage.objects;
drop policy if exists files_delete_own on storage.objects;

-- Cùng quy tắc với "Attachment" trong logic: tệp bài đăng đọc được khi đọc được bài; chủ bài tải lên.
create policy post_files_read on storage.objects for select to authenticated
  using (bucket_id = 'post-attachments' and exists (select 1 from public."Post" p where p.id = app.path_uuid(name)));
create policy post_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'post-attachments' and app.owns_post(app.path_uuid(name)));
create policy conn_files_read on storage.objects for select to authenticated
  using (bucket_id = 'connection-attachments' and (app.is_connection_party(app.path_uuid(name)) or app.is_staff()));
create policy conn_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'connection-attachments' and app.is_connection_party(app.path_uuid(name)));
create policy files_delete_own on storage.objects for delete to authenticated
  using (bucket_id in ('post-attachments','connection-attachments') and owner_id = auth.uid()::text);

-- ---------------------------------------------------------------- 3. TÌM SINH VIÊN ĐỂ MỜI VÀO NHÓM
create or replace function public.search_students(p_query text, p_limit integer default 20)
returns table (id uuid, full_name text, student_code text, major text, cohort text, avatar_url text)
language sql stable security invoker set search_path = public as $$
  select p.id, p.full_name, p.student_code, p.major, p.cohort, p.avatar_url
    from public."Profile" p
   where p.role = 'student' and p.is_active
     and char_length(btrim(coalesce(p_query, ''))) >= 2
     and (p.student_code = btrim(p_query)
          or lower(app.f_unaccent(p.full_name)) like
             '%' || lower(app.f_unaccent(replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_'))) || '%')
   order by p.full_name
   limit least(greatest(coalesce(p_limit, 20), 1), 50) $$;
revoke all on function public.search_students(text, integer) from public;
grant execute on function public.search_students(text, integer) to authenticated;

-- ---------------------------------------------------------------- 4. GHI BÀI ĐĂNG NHIỀU BẢNG (SECURITY INVOKER)
-- Thay nhãn / nội dung / tác giả của một bài (người gọi phải qua RLS ptags_write, pci_write, im_write)
create or replace function app.replace_post_children(p_post uuid, p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare v_team uuid;
begin
  if p ? 'tag_ids' then
    delete from public."PostTag" where post_id = p_post;
    insert into public."PostTag"(post_id, tag_id, sort_order)
    select p_post, t.v::integer, (t.ord - 1)::smallint
      from jsonb_array_elements_text(p -> 'tag_ids') with ordinality as t(v, ord)
    on conflict do nothing;
  end if;
  if p ? 'highlights' then
    delete from public."PostContentItem" where post_id = p_post and content_kind = 'highlight';
    insert into public."PostContentItem"(post_id, content_kind, title, description, metric_value, sort_order)
    select p_post, 'highlight', e ->> 'title', nullif(e ->> 'description', ''), e ->> 'metric_value', (ord - 1)::smallint
      from jsonb_array_elements(p -> 'highlights') with ordinality as x(e, ord);
  end if;
  if p ? 'requirements' or p ? 'deliverables' or p ? 'benefits' then
    delete from public."PostContentItem" where post_id = p_post and content_kind in ('requirement','deliverable','benefit');
    insert into public."PostContentItem"(post_id, content_kind, title, description, sort_order)
    select p_post, k.kind::public."ContentItemKind", e ->> 'title', nullif(e ->> 'description', ''), (ord - 1)::smallint
      from (values ('requirement','requirements'), ('deliverable','deliverables'), ('benefit','benefits')) as k(kind, key)
      cross join lateral jsonb_array_elements(coalesce(p -> k.key, '[]'::jsonb)) with ordinality as x(e, ord);
  end if;
  if p ? 'member_ids' then
    select team_id into v_team from public."PortfolioItem" where id = p_post;
    delete from public."ItemMember" where item_id = p_post;
    insert into public."ItemMember"(item_id, team_id, profile_id)
    select p_post, v_team, m::uuid from jsonb_array_elements_text(p -> 'member_ids') as m
    on conflict do nothing;
  end if;
end $$;

-- Chức năng 2: Post + PortfolioItem + nhãn + tác giả + kết quả nổi bật (PostReview lần 01 do trigger logic tạo)
create or replace function public.create_portfolio_item(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_id uuid;
begin
  insert into public."Post"(post_type, title, summary, description, created_by)
  values ((p ->> 'post_type')::public."PostType", p ->> 'title', p ->> 'summary', p ->> 'description', auth.uid())
  returning id into v_id;
  insert into public."PortfolioItem"(id, post_type, team_id, parent_id, project_form, cover_image_url, started_on, finished_on,
                                     paper_application, advisor_id, links)
  values (v_id, (p ->> 'post_type')::public."PostType", (p ->> 'team_id')::uuid, nullif(p ->> 'parent_id', '')::uuid,
          nullif(p ->> 'project_form', '')::public."ProjectForm", nullif(p ->> 'cover_image_url', ''),
          nullif(p ->> 'started_on', '')::date, nullif(p ->> 'finished_on', '')::date,
          nullif(p ->> 'paper_application', ''), nullif(p ->> 'advisor_id', '')::uuid, coalesce(p -> 'links', '[]'::jsonb));
  perform app.replace_post_children(v_id, p);
  return v_id;
end $$;

-- Chức năng 3: Post + BusinessProblem (công ty của người gọi) + nhãn + yêu cầu / bàn giao / quyền lợi
create or replace function public.create_business_problem(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_id uuid; v_company uuid;
begin
  select id into v_company from public."Company" where owner_id = auth.uid();
  if v_company is null then
    raise exception 'Hãy hoàn thiện hồ sơ doanh nghiệp trước khi đăng bài toán' using errcode = 'P0001';
  end if;
  insert into public."Post"(post_type, title, summary, description, created_by)
  values ('business_problem', p ->> 'title', p ->> 'summary', p ->> 'description', auth.uid())
  returning id into v_id;
  insert into public."BusinessProblem"(id, company_id, collaboration_type, deadline_on, team_size_min, team_size_max,
                                       funding_amount_vnd, estimated_duration_days, extra)
  values (v_id, v_company, (p ->> 'collaboration_type')::public."CollaborationType", (p ->> 'deadline_on')::date,
          coalesce(nullif(p ->> 'team_size_min', '')::smallint, 3), coalesce(nullif(p ->> 'team_size_max', '')::smallint, 5),
          nullif(p ->> 'funding_amount_vnd', '')::bigint, nullif(p ->> 'estimated_duration_days', '')::integer,
          coalesce(p -> 'extra', '{}'::jsonb));
  perform app.replace_post_children(v_id, p);
  return v_id;
end $$;

-- Sửa nội dung bài (Post + bảng con + nhãn/nội dung/tác giả). Trạng thái duyệt giữ nguyên theo logic;
-- gửi duyệt lại là thao tác riêng (thêm dòng "PostReview").
create or replace function public.update_post(p_post uuid, p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare v_type public."PostType";
begin
  update public."Post" set title = p ->> 'title', summary = p ->> 'summary', description = p ->> 'description'
   where id = p_post and deleted_at is null
  returning post_type into v_type;
  if v_type is null then raise exception 'Không tìm thấy bài đăng hoặc bạn không có quyền sửa' using errcode = 'P0002'; end if;
  if v_type = 'business_problem' then
    update public."BusinessProblem"
       set collaboration_type = (p ->> 'collaboration_type')::public."CollaborationType",
           deadline_on = (p ->> 'deadline_on')::date,
           team_size_min = coalesce(nullif(p ->> 'team_size_min', '')::smallint, 3),
           team_size_max = coalesce(nullif(p ->> 'team_size_max', '')::smallint, 5),
           funding_amount_vnd = nullif(p ->> 'funding_amount_vnd', '')::bigint,
           estimated_duration_days = nullif(p ->> 'estimated_duration_days', '')::integer,
           extra = coalesce(p -> 'extra', '{}'::jsonb)
     where id = p_post;
  else
    update public."PortfolioItem"
       set project_form = nullif(p ->> 'project_form', '')::public."ProjectForm",
           cover_image_url = nullif(p ->> 'cover_image_url', ''),
           started_on = nullif(p ->> 'started_on', '')::date, finished_on = nullif(p ->> 'finished_on', '')::date,
           paper_application = nullif(p ->> 'paper_application', ''), advisor_id = nullif(p ->> 'advisor_id', '')::uuid,
           links = coalesce(p -> 'links', '[]'::jsonb)
     where id = p_post;
  end if;
  perform app.replace_post_children(p_post, p);
end $$;

revoke all on function public.create_portfolio_item(jsonb), public.create_business_problem(jsonb),
                       public.update_post(uuid, jsonb), app.replace_post_children(uuid, jsonb) from public, anon;
grant execute on function public.create_portfolio_item(jsonb), public.create_business_problem(jsonb),
                          public.update_post(uuid, jsonb), app.replace_post_children(uuid, jsonb) to authenticated;
