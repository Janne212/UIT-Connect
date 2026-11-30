-- =====================================================================================
-- UIT CONNECT v1.1 — RPC bài đăng: tạo/sửa project-product-paper và bài toán, duyệt, gửi lại, ẩn, xóa
-- Tạo bài cần ghi nhiều bảng (Post + bảng con + PostReview + nhãn + nội dung + tác giả) nên làm
-- trong một RPC để không bao giờ còn bài "dở dang". Tham số là jsonb (khóa = tên cột).
-- Mã lỗi: 42501 không đủ quyền · P0001 lỗi nghiệp vụ (tiếng Việt) · P0002 không tìm thấy.
-- =====================================================================================

-- ---------------------------------------------------------------- tiện ích nội bộ
-- Ghi lại nhãn của bài (thay toàn bộ)
create or replace function app.replace_post_tags(p_post uuid, p_tags jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public."PostTag" where post_id = p_post;
  if p_tags is null or jsonb_typeof(p_tags) <> 'array' then return; end if;
  if jsonb_array_length(p_tags) > 20 then
    raise exception 'Tối đa 20 nhãn cho một bài' using errcode = 'P0001';
  end if;
  insert into public."PostTag" (post_id, tag_id, sort_order)
  select p_post, x.tag::integer, (x.ord - 1)::smallint
    from jsonb_array_elements_text(p_tags) with ordinality as x(tag, ord)
  on conflict do nothing;
end $$;

-- Ghi lại các mục nội dung của một nhóm loại (yêu cầu / bàn giao / quyền lợi / kết quả nổi bật)
create or replace function app.replace_post_content(p_post uuid, p_kind public."ContentItemKind", p_items jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_items is null then return; end if;   -- khóa không gửi lên = giữ nguyên
  delete from public."PostContentItem" where post_id = p_post and content_kind = p_kind;
  if jsonb_typeof(p_items) <> 'array' then return; end if;
  if jsonb_array_length(p_items) > 20 then
    raise exception 'Tối đa 20 mục cho mỗi phần nội dung' using errcode = 'P0001';
  end if;
  insert into public."PostContentItem" (post_id, content_kind, title, description, metric_value, sort_order)
  select p_post, p_kind, btrim(x.v ->> 'title'), nullif(btrim(x.v ->> 'description'), ''),
         case when p_kind = 'highlight' then nullif(btrim(x.v ->> 'metric_value'), '') end,
         (x.ord - 1)::smallint
    from jsonb_array_elements(p_items) with ordinality as x(v, ord)
   where nullif(btrim(x.v ->> 'title'), '') is not null;
end $$;

-- Gửi duyệt lần kế tiếp (lần 1 khi tạo; lần n khi gửi lại / sửa bài đã duyệt)
create or replace function app.submit_post_review(p_post uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_no smallint;
begin
  select coalesce(max(r.submission_no), 0) + 1 into v_no from public."PostReview" r where r.post_id = p_post;
  insert into public."PostReview" (post_id, submission_no, submitted_by)
  values (p_post, v_no, (select auth.uid()));
end $$;

revoke execute on function app.replace_post_tags(uuid, jsonb), app.replace_post_content(uuid, public."ContentItemKind", jsonb),
  app.submit_post_review(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- 1. TẠO PROJECT / PRODUCT / PAPER
-- p: { post_type, team_id, parent_id?, title, summary, description, project_form?, cover_image_url?,
--      started_on?, finished_on?, paper_application?, advisor_id?, links?: [{type,label,url}],
--      tag_ids?: [int], member_ids?: [uuid], highlights?: [{title, description?, metric_value}] }
create or replace function public.rpc_create_portfolio_item(p jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_type public."PostType" := nullif(p ->> 'post_type', '')::public."PostType";
  v_team uuid := nullif(p ->> 'team_id', '')::uuid;
  v_parent uuid := nullif(p ->> 'parent_id', '')::uuid;
  v_id uuid;
begin
  if app.my_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên được đăng project/product/paper' using errcode = '42501';
  end if;
  if v_type is null or v_type not in ('project','product','paper') then
    raise exception 'Loại bài phải là project, product hoặc paper' using errcode = 'P0001';
  end if;
  if v_team is null or not app.is_team_member(v_team) then
    raise exception 'Bạn phải là thành viên đang hoạt động của nhóm đăng bài' using errcode = '42501';
  end if;
  if v_parent is not null and not exists (
       select 1 from public."PortfolioItem" i join public."Post" po on po.id = i.id
        where i.id = v_parent and i.team_id = v_team and i.post_type = 'project' and po.deleted_at is null) then
    raise exception 'Project cha phải là project của cùng nhóm' using errcode = 'P0001';
  end if;

  insert into public."Post" (post_type, title, summary, description, created_by)
  values (v_type, p ->> 'title', p ->> 'summary', p ->> 'description', v_uid)
  returning id into v_id;

  insert into public."PortfolioItem" (id, post_type, team_id, parent_id, project_form, cover_image_url, started_on,
                                      finished_on, paper_application, advisor_id, links)
  values (v_id, v_type, v_team, v_parent,
          nullif(p ->> 'project_form', '')::public."ProjectForm",
          nullif(p ->> 'cover_image_url', ''),
          nullif(p ->> 'started_on', '')::date,
          nullif(p ->> 'finished_on', '')::date,
          nullif(p ->> 'paper_application', ''),
          nullif(p ->> 'advisor_id', '')::uuid,
          coalesce(p -> 'links', '[]'::jsonb));

  perform app.replace_post_tags(v_id, p -> 'tag_ids');
  perform app.replace_post_content(v_id, 'highlight', p -> 'highlights');
  insert into public."ItemMember" (item_id, team_id, profile_id)
  select distinct v_id, v_team, m::uuid from jsonb_array_elements_text(coalesce(p -> 'member_ids', '[]'::jsonb)) m;

  perform app.submit_post_review(v_id);
  return v_id;
end $$;

-- ---------------------------------------------------------------- 2. TẠO BÀI TOÁN
-- p: { title, summary, description, collaboration_type, deadline_on, team_size_min?, team_size_max?,
--      funding_amount_vnd?, estimated_duration_days?, extra?: {}, tag_ids?: [int],
--      requirements?: [{title, description?}], deliverables?: [...], benefits?: [...] }
create or replace function public.rpc_create_business_problem(p jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_company uuid := app.my_company_id();
  v_deadline date := nullif(p ->> 'deadline_on', '')::date;
  v_id uuid;
begin
  if app.my_role() is distinct from 'company' then
    raise exception 'Chỉ doanh nghiệp được đăng bài toán' using errcode = '42501';
  end if;
  if v_company is null then
    raise exception 'Hãy hoàn thiện hồ sơ doanh nghiệp trước khi đăng bài toán' using errcode = 'P0001';
  end if;
  if v_deadline is null or v_deadline < (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    raise exception 'Thời hạn phải từ hôm nay trở đi' using errcode = 'P0001';
  end if;

  insert into public."Post" (post_type, title, summary, description, created_by)
  values ('business_problem', p ->> 'title', p ->> 'summary', p ->> 'description', v_uid)
  returning id into v_id;

  insert into public."BusinessProblem" (id, company_id, collaboration_type, deadline_on, team_size_min, team_size_max,
                                        funding_amount_vnd, estimated_duration_days, extra)
  values (v_id, v_company,
          (p ->> 'collaboration_type')::public."CollaborationType",
          v_deadline,
          coalesce(nullif(p ->> 'team_size_min', '')::smallint, 3),
          coalesce(nullif(p ->> 'team_size_max', '')::smallint, 5),
          nullif(p ->> 'funding_amount_vnd', '')::bigint,
          nullif(p ->> 'estimated_duration_days', '')::integer,
          coalesce(p -> 'extra', '{}'::jsonb));

  perform app.replace_post_tags(v_id, p -> 'tag_ids');
  perform app.replace_post_content(v_id, 'requirement', p -> 'requirements');
  perform app.replace_post_content(v_id, 'deliverable', p -> 'deliverables');
  perform app.replace_post_content(v_id, 'benefit', p -> 'benefits');

  perform app.submit_post_review(v_id);
  return v_id;
end $$;

-- ---------------------------------------------------------------- 3. SỬA BÀI ("Chỉnh sửa nội dung bài đăng" -> "Publish lại")
-- Cùng jsonb như lúc tạo (không đổi được loại bài, nhóm, project cha, doanh nghiệp).
-- Bài đã duyệt / bị từ chối / hết hạn: sửa xong tự gửi duyệt lại (theo sitemap "Publish lại").
-- Bài đang chờ duyệt: chỉ cập nhật nội dung, giữ nguyên lần gửi đang chờ.
create or replace function public.rpc_update_post(p_post uuid, p jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_post public."Post"%rowtype;
  v_last public."PostReview"%rowtype;
  v_team uuid;
begin
  select * into v_post from public."Post" where id = p_post for update;
  if not found or v_post.deleted_at is not null then
    raise exception 'Không tìm thấy bài đăng' using errcode = 'P0002';
  end if;
  if not app.can_manage_post(p_post) then
    raise exception 'Bạn không có quyền sửa bài này' using errcode = '42501';
  end if;
  select * into v_last from public."PostReview" where post_id = p_post order by submission_no desc limit 1;
  if v_last.status = 'rejected' and not v_last.allow_resubmit then
    raise exception 'Bài đã bị từ chối và không được phép gửi duyệt lại' using errcode = 'P0001';
  end if;

  update public."Post"
     set title = coalesce(p ->> 'title', title),
         summary = coalesce(p ->> 'summary', summary),
         description = coalesce(p ->> 'description', description)
   where id = p_post;

  if v_post.post_type = 'business_problem' then
    if exists (select 1 from public."BusinessProblem" b where b.id = p_post and b.solve_status <> 'open') then
      raise exception 'Bài toán đang có nhóm thực hiện hoặc đã giải quyết, không sửa được' using errcode = 'P0001';
    end if;
    update public."BusinessProblem"
       set collaboration_type = coalesce(nullif(p ->> 'collaboration_type', '')::public."CollaborationType", collaboration_type),
           deadline_on = coalesce(nullif(p ->> 'deadline_on', '')::date, deadline_on),
           team_size_min = coalesce(nullif(p ->> 'team_size_min', '')::smallint, team_size_min),
           team_size_max = coalesce(nullif(p ->> 'team_size_max', '')::smallint, team_size_max),
           funding_amount_vnd = case when p ? 'funding_amount_vnd' then nullif(p ->> 'funding_amount_vnd', '')::bigint else funding_amount_vnd end,
           estimated_duration_days = case when p ? 'estimated_duration_days' then nullif(p ->> 'estimated_duration_days', '')::integer else estimated_duration_days end,
           extra = coalesce(p -> 'extra', extra)
     where id = p_post;
    perform app.replace_post_content(p_post, 'requirement', p -> 'requirements');
    perform app.replace_post_content(p_post, 'deliverable', p -> 'deliverables');
    perform app.replace_post_content(p_post, 'benefit', p -> 'benefits');
  else
    select i.team_id into v_team from public."PortfolioItem" i where i.id = p_post;
    update public."PortfolioItem"
       set project_form = case when p ? 'project_form' then nullif(p ->> 'project_form', '')::public."ProjectForm" else project_form end,
           cover_image_url = case when p ? 'cover_image_url' then nullif(p ->> 'cover_image_url', '') else cover_image_url end,
           started_on = case when p ? 'started_on' then nullif(p ->> 'started_on', '')::date else started_on end,
           finished_on = case when p ? 'finished_on' then nullif(p ->> 'finished_on', '')::date else finished_on end,
           paper_application = case when p ? 'paper_application' then nullif(p ->> 'paper_application', '') else paper_application end,
           advisor_id = case when p ? 'advisor_id' then nullif(p ->> 'advisor_id', '')::uuid else advisor_id end,
           links = coalesce(p -> 'links', links)
     where id = p_post;
    perform app.replace_post_content(p_post, 'highlight', p -> 'highlights');
    if p ? 'member_ids' then
      delete from public."ItemMember" where item_id = p_post;
      insert into public."ItemMember" (item_id, team_id, profile_id)
      select distinct p_post, v_team, m::uuid from jsonb_array_elements_text(coalesce(p -> 'member_ids', '[]'::jsonb)) m;
    end if;
  end if;
  if p ? 'tag_ids' then perform app.replace_post_tags(p_post, p -> 'tag_ids'); end if;

  if v_last.status <> 'pending_review' then
    perform app.submit_post_review(p_post);
  end if;
end $$;

-- ---------------------------------------------------------------- 4. GỬI LẠI KHÔNG SỬA (bài hết hạn duyệt, hoặc bị từ chối nhưng được phép)
create or replace function public.rpc_resubmit_post(p_post uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_last public."PostReview"%rowtype;
begin
  if not app.can_manage_post(p_post) then
    raise exception 'Bạn không có quyền gửi lại bài này' using errcode = '42501';
  end if;
  if exists (select 1 from public."Post" where id = p_post and deleted_at is not null) then
    raise exception 'Bài đã bị xóa' using errcode = 'P0001';
  end if;
  select * into v_last from public."PostReview" where post_id = p_post order by submission_no desc limit 1 for update;
  if v_last.status not in ('rejected','expired') then
    raise exception 'Chỉ gửi lại được bài bị từ chối hoặc hết hạn duyệt' using errcode = 'P0001';
  end if;
  if v_last.status = 'rejected' and not v_last.allow_resubmit then
    raise exception 'Bài đã bị từ chối và không được phép gửi duyệt lại' using errcode = 'P0001';
  end if;
  perform app.submit_post_review(p_post);
end $$;

-- ---------------------------------------------------------------- 5. DUYỆT BÀI (giảng viên / điều phối / admin)
-- Từ chối bắt buộc lý do (ReasonOption ngữ cảnh post_rejection) + ghi chú; chọn có cho gửi lại không.
create or replace function public.rpc_review_post(
  p_post uuid, p_approve boolean, p_reason_option_id integer, p_reason_note text, p_allow_resubmit boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_review public."PostReview"%rowtype;
  v_post public."Post"%rowtype;
  v_owner uuid;
begin
  if not app.is_staff() then
    raise exception 'Chỉ giảng viên/điều phối được duyệt bài' using errcode = '42501';
  end if;
  if p_approve is null then
    raise exception 'Hãy chọn Duyệt hoặc Từ chối' using errcode = 'P0001';
  end if;
  if not p_approve and (p_reason_option_id is null or nullif(btrim(p_reason_note), '') is null) then
    raise exception 'Từ chối cần chọn lý do và ghi chú' using errcode = 'P0001';
  end if;

  select * into v_review from public."PostReview"
   where post_id = p_post and status = 'pending_review' for update;
  if not found then
    raise exception 'Bài không có lần gửi nào đang chờ duyệt' using errcode = 'P0002';
  end if;
  select * into v_post from public."Post" where id = p_post;

  update public."PostReview"
     set status = case when p_approve then 'approved' else 'rejected' end::public."PostReviewStatus",
         reviewer_id = (select auth.uid()),
         decided_at = now(),
         reason_option_id = case when p_approve then null else p_reason_option_id end,
         reason_note = nullif(btrim(p_reason_note), ''),
         allow_resubmit = coalesce(p_allow_resubmit, true)
   where id = v_review.id;

  -- thông báo tác giả và (với sản phẩm) các thành viên nhóm
  for v_owner in
    select v_post.created_by
    union
    select tm.profile_id from public."PortfolioItem" i
      join public."TeamMember" tm on tm.team_id = i.team_id and tm.membership_status = 'active'
     where i.id = p_post
  loop
    insert into public."Notification" (recipient_id, type, title, body, link_path, post_id)
    values (v_owner,
            case when p_approve then 'review_approved' else 'review_rejected' end::public."NotificationType",
            case when p_approve then 'Bài đăng đã được duyệt' else 'Bài đăng bị từ chối' end,
            '“' || v_post.title || '”' || coalesce('. Ghi chú: ' || nullif(btrim(p_reason_note), ''), ''),
            case when v_post.post_type = 'business_problem' then '/problems/' else '/portfolio/' end || p_post,
            p_post);
  end loop;
end $$;

-- ---------------------------------------------------------------- 6. ẨN / XÓA MỀM
create or replace function public.rpc_set_post_hidden(p_post uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not app.can_manage_post(p_post) then
    raise exception 'Bạn không có quyền ẩn bài này' using errcode = '42501';
  end if;
  update public."Post" set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end
   where id = p_post and deleted_at is null;
  if not found then raise exception 'Không tìm thấy bài đăng' using errcode = 'P0002'; end if;
end $$;

-- Xóa mềm. Bài toán đang có nhóm thực hiện -> chặn; yêu cầu đang chờ của bài toán bị đóng.
create or replace function public.rpc_delete_post(p_post uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_reason integer;
begin
  if not app.can_manage_post(p_post) then
    raise exception 'Bạn không có quyền xóa bài này' using errcode = '42501';
  end if;
  if exists (select 1 from public."BusinessProblem" b where b.id = p_post and b.solve_status = 'in_progress') then
    raise exception 'Bài toán đang có nhóm thực hiện, hãy kết thúc kết nối trước khi xóa' using errcode = 'P0001';
  end if;
  update public."Post" set deleted_at = now() where id = p_post and deleted_at is null;
  if not found then raise exception 'Không tìm thấy bài đăng' using errcode = 'P0002'; end if;

  select r.id into v_reason from public."ReasonOption" r
   where r.reason_context = 'connection_rejection' and r.code = 'other';
  with closed as (
    update public."ConnectionRequest"
       set status = 'rejected', responded_by = null, reason_option_id = v_reason,
           reason_note = 'Hệ thống: doanh nghiệp đã gỡ bài toán.'
     where problem_id = p_post and status = 'pending'
    returning id, requested_by
  )
  insert into public."Notification" (recipient_id, type, title, body, link_path, connection_id)
  select c.requested_by, 'connection_rejected', 'Yêu cầu kết nối đã được đóng', 'Doanh nghiệp đã gỡ bài toán.',
         '/connections/' || c.id, c.id
    from closed c;
end $$;

-- tăng lượt xem (gọi từ trang chi tiết; không cần quyền sửa)
create or replace function public.rpc_increment_post_view(p_post uuid) returns void
language sql security definer set search_path = ''
as $$ update public."Post" set view_count = view_count + 1
       where id = p_post and review_status = 'approved' and deleted_at is null and app.my_role() is not null $$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.rpc_create_portfolio_item(jsonb)', 'public.rpc_create_business_problem(jsonb)',
    'public.rpc_update_post(uuid, jsonb)', 'public.rpc_resubmit_post(uuid)',
    'public.rpc_review_post(uuid, boolean, integer, text, boolean)',
    'public.rpc_set_post_hidden(uuid, boolean)', 'public.rpc_delete_post(uuid)', 'public.rpc_increment_post_view(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
