-- =====================================================================================
-- UIT CONNECT — giai đoạn 2, bước 4: vòng đời bài đăng
-- (FLAW B-09, L-27, L-01, L-02, T-01, T-02, B-10, B-11, L-18, L-25, L-26)
--
-- B-09/L-27  "Hôm nay" tính theo giờ Việt Nam: app.today_vn() thay current_date (máy chủ Supabase chạy UTC nên
--            từ 00:00 đến 07:00 giờ VN database và ứng dụng ở hai ngày khác nhau). Hạn chót hợp lệ từ hôm nay.
-- L-01       Tạo lại các hàm PL/pgSQL có chữ 'pending_review' (đã đổi tên thành 'pending' ở 20261207000001).
-- L-02       Sửa bài ĐÃ DUYỆT (kể cả đang ẩn) -> mở lượt duyệt mới (chờ duyệt, lần gửi + 1), bài tạm rời danh sách
--            công khai, giữ published_at. Sửa bài bị từ chối kèm "resubmit": true -> gửi duyệt lại trong cùng giao dịch.
-- T-01       Giảng viên gỡ duyệt bài đã duyệt / duyệt lại bài đã từ chối hoặc hết hạn: RPC review_post mở một lượt
--            do giảng viên khởi tạo (staff_initiated) rồi chốt, giữ nguyên lịch sử các lượt trước.
-- T-02       Bài gửi duyệt lại (lần gửi > 1, do tác giả) -> báo mọi giảng viên đang hoạt động (review_resubmitted).
-- B-10       Bài đang chờ duyệt bị xóa = xóa hẳn (RPC delete_pending_post); người quản lý bài còn một dòng
--            PostDeletionLog ("Đã xóa"); giảng viên không còn thông báo nào về bài.
-- B-11       Bài đã xóa: nội dung đóng băng (không ai sửa, không gửi duyệt lại).
-- L-18       Tác giả sản phẩm = thành viên đang hoạt động của nhóm: không ghi ItemMember nữa (bỏ member_ids).
-- L-25       Chỉ trưởng nhóm đăng sản phẩm cho nhóm; sửa sản phẩm không đổi được nhóm.
-- L-26       Bỏ ràng buộc "GVHD chỉ gắn cho Project" (ck_item_advisor).
-- =====================================================================================

-- ---------------------------------------------------------------- 1. GIỜ VIỆT NAM (B-09)
create or replace function app.today_vn() returns date
language sql stable as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;
grant execute on function app.today_vn() to anon, authenticated;

-- ---------------------------------------------------------------- 2. CỘT / BẢNG MỚI
alter table public."PostReview" add column if not exists staff_initiated boolean not null default false;
comment on column public."PostReview".staff_initiated is
  'true = lượt do giảng viên mở để gỡ duyệt / duyệt lại (T-01), không tính là một lần tác giả gửi';

alter table public."PortfolioItem" drop constraint if exists ck_item_advisor;   -- L-26

create table if not exists public."PostDeletionLog" (                         -- B-10
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references public."Profile"(id) on delete cascade,
  post_id    uuid not null,                                                   -- id của bài đã xóa (không còn khóa ngoại)
  post_code  text not null,
  post_type  public."PostType" not null,
  title      text not null,
  team_id    uuid references public."StudentTeam"(id) on delete set null,
  submitted_at timestamptz,
  deleted_at timestamptz not null default now()
);
create index if not exists ix_postdeletionlog_owner on public."PostDeletionLog" (owner_id, deleted_at desc);
alter table public."PostDeletionLog" enable row level security;
revoke all on public."PostDeletionLog" from anon;
revoke insert, update, delete, truncate on public."PostDeletionLog" from authenticated;
grant select on public."PostDeletionLog" to authenticated;
drop policy if exists pdl_read on public."PostDeletionLog";
create policy pdl_read on public."PostDeletionLog" for select to authenticated using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------- 3. BÀI ĐĂNG
create or replace function app.tg_post_before_insert() returns trigger language plpgsql as $$
declare v_role public."UserRole";
begin
  select role into v_role from public."Profile" where id = new.created_by;
  if v_role is null or v_role not in ('company','student') or (new.post_type = 'business_problem') <> (v_role = 'company') then
    raise exception 'Doanh nghiệp chỉ đăng bài toán; sinh viên chỉ đăng project/product/paper' using errcode = 'check_violation';
  end if;
  if not app.is_system() then
    new.review_status := 'pending'; new.published_at := null; new.view_count := 0;
    new.hidden_at := null; new.deleted_at := null;
  end if;
  return new;
end $$;

-- B-11: bài đã xóa đóng băng; các cột trạng thái chỉ hệ thống đổi
create or replace function app.tg_post_guard() returns trigger language plpgsql as $$
begin
  if app.is_system() then return new; end if;
  if old.deleted_at is not null then
    raise exception 'Bài đăng đã bị xóa, không thể chỉnh sửa' using errcode = 'check_violation';
  end if;
  if (new.post_type, new.post_code, new.created_by, new.review_status, new.published_at, new.view_count)
     is distinct from (old.post_type, old.post_code, old.created_by, old.review_status, old.published_at, old.view_count) then
    raise exception 'Không được sửa loại bài, mã bài, chủ bài, trạng thái duyệt hoặc lượt xem' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;

-- bảng con của bài đã xóa cũng đóng băng
create or replace function app.post_is_deleted(p_post uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select deleted_at is not null from public."Post" where id = p_post), false) $$;

create or replace function app.tg_item_before() returns trigger language plpgsql as $$
declare v_creator uuid;
begin
  if tg_op = 'INSERT' then
    select created_by into v_creator from public."Post" where id = new.id;
    -- L-25: chỉ trưởng nhóm đăng sản phẩm cho nhóm
    if not app.is_system() and not app.is_team_leader(new.team_id, v_creator) then
      raise exception 'Chỉ trưởng nhóm được đăng sản phẩm cho nhóm' using errcode = 'check_violation';
    end if;
    if new.faculty_id is null then
      select faculty_id into new.faculty_id from public."Profile" where id = v_creator;
    end if;
  else
    if not app.is_system() then
      if app.post_is_deleted(new.id) then
        raise exception 'Bài đăng đã bị xóa, không thể chỉnh sửa' using errcode = 'check_violation';
      end if;
      if new.team_id is distinct from old.team_id then
        raise exception 'Không được đổi nhóm sở hữu của sản phẩm' using errcode = 'check_violation';
      end if;
    end if;
  end if;
  if new.advisor_id is not null and (tg_op = 'INSERT' or new.advisor_id is distinct from old.advisor_id)
     and not exists (select 1 from public."Profile" where id = new.advisor_id and role = 'lecturer') then
    raise exception 'Giảng viên hướng dẫn phải có role = lecturer' using errcode = 'check_violation';
  end if;
  return new;
end $$;

-- L-27 + B-09: hạn chót từ hôm nay (giờ VN) khi đăng và khi đổi hạn; B-11: bài đã xóa không sửa
create or replace function app.tg_problem_before() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public."Post" p join public."Company" c on c.owner_id = p.created_by
                 where p.id = new.id and c.id = new.company_id) then
    raise exception 'Bài toán phải thuộc doanh nghiệp của người đăng' using errcode = 'check_violation';
  end if;
  if tg_op = 'INSERT' then
    if not app.is_system() then
      if new.deadline_on < app.today_vn() then
        raise exception 'Thời hạn không được ở quá khứ' using errcode = 'check_violation'; end if;
      new.solve_status := 'open';
    end if;
  elsif not app.is_system() then
    if app.post_is_deleted(new.id) then
      raise exception 'Bài đăng đã bị xóa, không thể chỉnh sửa' using errcode = 'check_violation'; end if;
    if new.solve_status is distinct from old.solve_status then
      raise exception 'solve_status do hệ thống cập nhật' using errcode = 'insufficient_privilege'; end if;
    if new.deadline_on is distinct from old.deadline_on and new.deadline_on < app.today_vn() then
      raise exception 'Thời hạn không được ở quá khứ' using errcode = 'check_violation'; end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- 4. LƯỢT DUYỆT (L-01, L-02, T-01, T-02)
create or replace function app.tg_review_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_max smallint; v_status public."PostReviewStatus"; v_allow boolean; v_uid uuid := auth.uid();
        v_role public."UserRole"; v_sys boolean := app.is_system();
begin
  if tg_op = 'INSERT' then
    if not v_sys and app.post_is_deleted(new.post_id) then
      raise exception 'Bài đăng đã bị xóa, không thể gửi duyệt' using errcode = 'check_violation'; end if;
    select max(submission_no) into v_max from public."PostReview" where post_id = new.post_id;
    if v_max is not null then
      select status, allow_resubmit into v_status, v_allow
        from public."PostReview" where post_id = new.post_id and submission_no = v_max;
      if v_status = 'pending' then raise exception 'Bài đang chờ duyệt' using errcode = 'check_violation'; end if;
      -- L-02 / T-01: lượt mới sau lượt đã duyệt chỉ mở qua update_post hoặc review_post (chế độ hệ thống)
      if v_status = 'approved' and not v_sys then raise exception 'Bài đã được duyệt' using errcode = 'check_violation'; end if;
      if v_status = 'rejected' and not v_allow and not v_sys then
        raise exception 'Giảng viên không cho phép gửi duyệt lại' using errcode = 'check_violation'; end if;
    end if;
    new.submission_no := coalesce(v_max, 0) + 1;
    new.status := 'pending'; new.decided_at := null; new.reviewer_id := null;
    new.reason_option_id := null; new.reason_note := null; new.allow_resubmit := true;
    new.submitted_at := now();
    new.expires_at := now() + make_interval(days => app.setting_int('review_sla_days', 7));
    if not v_sys then new.staff_initiated := false; end if;
    return new;
  end if;

  if (new.post_id, new.submission_no, new.staff_initiated) is distinct from (old.post_id, old.submission_no, old.staff_initiated) then
    raise exception 'Không được đổi bài, số lần gửi hoặc nguồn của lượt duyệt' using errcode = 'check_violation';
  end if;
  if old.status <> 'pending' then
    raise exception 'Lượt duyệt đã chốt, không thể sửa' using errcode = 'check_violation';
  end if;
  if new.status <> 'pending' then
    new.decided_at := coalesce(new.decided_at, now());
    if new.status in ('approved','rejected') then
      if not v_sys then
        if not app.is_staff() then raise exception 'Chỉ giảng viên được duyệt bài' using errcode = 'insufficient_privilege'; end if;
        new.reviewer_id := v_uid;
      end if;
      select role into v_role from public."Profile" where id = new.reviewer_id;
      if new.reviewer_id is not null and v_role not in ('lecturer','admin') then
        raise exception 'Người duyệt phải là giảng viên hoặc quản trị viên' using errcode = 'check_violation'; end if;
      if new.status = 'approved' then new.reason_option_id := null; new.reason_note := null; new.allow_resubmit := true; end if;
    elsif new.status = 'expired' and not v_sys then
      raise exception 'Trạng thái expired do hệ thống đặt' using errcode = 'insufficient_privilege';
    end if;
    if new.reason_option_id is not null and not exists (
         select 1 from public."ReasonOption" where id = new.reason_option_id and reason_context = 'post_rejection') then
      raise exception 'Lý do không thuộc nhóm từ chối bài đăng' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

create or replace function app.tg_review_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_prev text; v_title text; v_post_type public."PostType"; v_owner uuid; v_team uuid; r record;
begin
  if new.submission_no = (select max(submission_no) from public."PostReview" where post_id = new.post_id) then
    v_prev := app.sys_on();
    update public."Post"
       set review_status = new.status,
           published_at = case when new.status = 'approved' then coalesce(published_at, new.decided_at) else published_at end
     where id = new.post_id;
    perform app.sys_off(v_prev);
  end if;

  select p.title, p.post_type, p.created_by, i.team_id into v_title, v_post_type, v_owner, v_team
    from public."Post" p left join public."PortfolioItem" i on i.id = p.id where p.id = new.post_id;
  -- L-25: thông báo về bài của nhóm gửi cho trưởng nhóm hiện tại (người quản lý bài)
  if v_team is not null then
    select profile_id into v_owner from public."TeamMember"
     where team_id = v_team and member_role = 'leader' and membership_status = 'active';
  end if;

  if tg_op = 'INSERT' then
    -- T-02: tác giả gửi duyệt lại (lần > 1) -> báo mọi giảng viên đang hoạt động
    if new.submission_no > 1 and not new.staff_initiated then
      for r in select id from public."Profile" where role = 'lecturer' and is_active loop
        perform app.notify(r.id, 'review_resubmitted', 'Bài đăng gửi duyệt lại',
                           '"' || v_title || '" vừa được gửi duyệt lại (lần ' || new.submission_no || ').',
                           null, null, new.post_id, null, 'resubmit_' || new.post_id || '_' || new.submission_no);
      end loop;
    end if;
  elsif new.status is distinct from old.status then
    if new.status = 'approved' then
      perform app.notify(v_owner, 'review_approved', 'Bài đăng đã được duyệt',
                         '"' || v_title || '" đã được giảng viên duyệt và hiển thị công khai.', null, null, new.post_id);
    elsif new.status = 'rejected' then
      perform app.notify(v_owner, 'review_rejected',
                         case when new.staff_initiated then 'Bài đăng bị gỡ duyệt' else 'Bài đăng bị từ chối' end,
                         '"' || v_title || '": ' || coalesce((select label from public."ReasonOption" where id = new.reason_option_id), '')
                         || case when nullif(btrim(new.reason_note), '') is not null then ' — ' || new.reason_note else '' end,
                         null, null, new.post_id);
    elsif new.status = 'expired' then
      perform app.notify(v_owner, 'review_expired', 'Bài đăng quá hạn duyệt',
                         '"' || v_title || '" chưa được duyệt trong thời hạn. Hãy gửi duyệt lại.', null, null, new.post_id);
    end if;
  end if;
  return null;
end $$;

-- Mở một lượt duyệt mới ở chế độ hệ thống (dùng cho L-02 và T-01); người gọi đã được kiểm tra quyền trước đó
create or replace function app.open_review_round(p_post uuid, p_by uuid, p_staff boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_prev text := app.sys_on();
begin
  insert into public."PostReview"(post_id, submission_no, submitted_by, staff_initiated) values (p_post, 1, p_by, p_staff);
  perform app.sys_off(v_prev);
end $$;
revoke all on function app.open_review_round(uuid, uuid, boolean) from public, anon, authenticated;

-- L-02: người quản lý bài vừa sửa bài đã duyệt -> mở lượt duyệt mới (update_post gọi; chạy security definer vì
-- trigger chặn client tự mở lượt sau lượt 'approved')
create or replace function app.reopen_review_after_edit(p_post uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not app.owns_post(p_post) then
    raise exception 'Không tìm thấy bài đăng hoặc bạn không có quyền sửa' using errcode = 'P0002'; end if;
  if (select status from public."PostReview" where post_id = p_post order by submission_no desc limit 1) = 'approved' then
    perform app.open_review_round(p_post, auth.uid(), false);
  end if;
end $$;
revoke all on function app.reopen_review_after_edit(uuid) from public, anon;
grant execute on function app.reopen_review_after_edit(uuid) to authenticated;

-- T-01: một RPC cho mọi quyết định của giảng viên.
--  * lượt cuối đang chờ -> chốt lượt đó (như trước);
--  * lượt cuối đã chốt  -> gỡ duyệt (approved -> rejected, bắt buộc lý do) hoặc duyệt lại (rejected/expired -> approved):
--    mở lượt mới staff_initiated rồi chốt, lịch sử các lượt trước giữ nguyên.
create or replace function public.review_post(
  p_post uuid, p_decision text, p_reason_option_id integer default null, p_reason_note text default null,
  p_allow_resubmit boolean default true) returns void
language plpgsql security definer set search_path = public as $$
declare v_status public."PostReviewStatus"; v_no smallint; v_new public."PostReviewStatus";
begin
  if not app.is_staff() then
    raise exception 'Chỉ giảng viên được duyệt bài' using errcode = 'insufficient_privilege'; end if;
  if p_decision not in ('approve', 'reject') then
    raise exception 'Quyết định duyệt không hợp lệ' using errcode = 'invalid_parameter_value'; end if;
  v_new := case when p_decision = 'approve' then 'approved' else 'rejected' end;
  if app.post_is_deleted(p_post) then
    raise exception 'Bài đăng đã bị xóa' using errcode = 'check_violation'; end if;
  select status, submission_no into v_status, v_no
    from public."PostReview" where post_id = p_post order by submission_no desc limit 1;
  if not found then raise exception 'Không tìm thấy bài đăng' using errcode = 'no_data_found'; end if;

  if v_status <> 'pending' then
    if v_status = v_new then
      raise exception 'Bài đăng đã ở trạng thái này' using errcode = 'check_violation'; end if;
    perform app.open_review_round(p_post, auth.uid(), true);
    v_no := v_no + 1;
  end if;
  update public."PostReview"
     set status = v_new,
         reason_option_id = case when v_new = 'rejected' then p_reason_option_id end,
         reason_note = case when v_new = 'rejected' then nullif(btrim(p_reason_note), '') end,
         allow_resubmit = case when v_new = 'rejected' then coalesce(p_allow_resubmit, true) else true end
   where post_id = p_post and submission_no = v_no;
end $$;
revoke all on function public.review_post(uuid, text, integer, text, boolean) from public, anon;
grant execute on function public.review_post(uuid, text, integer, text, boolean) to authenticated;

-- ---------------------------------------------------------------- 5. GHI BÀI NHIỀU BẢNG (L-02, L-18)
-- Nhãn theo TÊN: frontend chọn lĩnh vực / công nghệ bằng tên, không có id. Slug giống cột Tag.slug
-- ('C++' -> 'cpp', 'C#' -> 'csharp', 'Trí tuệ nhân tạo' -> 'tri-tue-nhan-tao').
create or replace function app.slugify(p text) returns text
language sql immutable as $$
  select nullif(btrim(regexp_replace(lower(app.f_unaccent(replace(replace(coalesce(p, ''), '+', 'p'), '#', 'sharp'))),
                                     '[^a-z0-9]+', '-', 'g'), '-'), '') $$;

-- Tìm nhãn theo tên trong các nhóm p_kinds (ưu tiên theo thứ tự mảng); chưa có thì tạo nhãn nhóm p_default.
-- p_default null = không tự tạo (vd lĩnh vực là danh mục cố định) -> trả null.
create or replace function app.ensure_tag(p_name text, p_kinds public."TagKind"[], p_default public."TagKind" default null)
returns integer
language plpgsql security definer set search_path = public as $$
declare v_slug text := app.slugify(p_name); v_id integer;
begin
  if v_slug is null then return null; end if;
  select id into v_id from public."Tag"
   where slug = v_slug and tag_kind = any (p_kinds) and is_active
   order by array_position(p_kinds, tag_kind) limit 1;
  if v_id is null and p_default is not null then
    insert into public."Tag"(tag_kind, name, slug, created_by)
    values (p_default, left(btrim(p_name), 60), v_slug, auth.uid())
    on conflict (tag_kind, slug) do update set is_active = public."Tag".is_active
    returning id into v_id;
  end if;
  return v_id;
end $$;
revoke all on function app.ensure_tag(text, public."TagKind"[], public."TagKind") from public, anon;
grant execute on function app.ensure_tag(text, public."TagKind"[], public."TagKind") to authenticated;

-- L-18: không ghi ItemMember nữa (tác giả = thành viên đang hoạt động của nhóm); khóa member_ids bị bỏ qua.
-- Nhãn: tag_ids (id có sẵn) HOẶC tag_names = { "fields": [tên lĩnh vực], "techs": [tên kỹ năng / công nghệ] }.
create or replace function app.replace_post_children(p_post uuid, p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare v_bad text;
begin
  if p ? 'tag_names' then
    select f into v_bad from jsonb_array_elements_text(coalesce(p -> 'tag_names' -> 'fields', '[]')) as f
     where app.ensure_tag(f, array['field']::public."TagKind"[]) is null limit 1;
    if v_bad is not null then
      raise exception 'Lĩnh vực "%" không có trong danh mục', v_bad using errcode = 'check_violation'; end if;
    delete from public."PostTag" where post_id = p_post;
    insert into public."PostTag"(post_id, tag_id, sort_order)
    select p_post, t.id, (row_number() over (order by t.grp, t.ord) - 1)::smallint
      from (select 0 as grp, ord, app.ensure_tag(v, array['field']::public."TagKind"[]) as id
              from jsonb_array_elements_text(coalesce(p -> 'tag_names' -> 'fields', '[]')) with ordinality as x(v, ord)
            union all
            select 1, ord, app.ensure_tag(v, array['technology','skill','programming_language']::public."TagKind"[], 'technology')
              from jsonb_array_elements_text(coalesce(p -> 'tag_names' -> 'techs', '[]')) with ordinality as x(v, ord)) t
     where t.id is not null
    on conflict do nothing;
  elsif p ? 'tag_ids' then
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
end $$;

-- Sửa nội dung bài. Sau khi lưu:
--  * lượt cuối 'approved' (bài đang công khai hoặc đang ẩn) -> L-02: mở lượt duyệt mới, bỏ ẩn, bài về Chờ duyệt;
--  * p.resubmit = true và lượt cuối 'rejected' / 'expired' -> gửi duyệt lại (trigger kiểm tra GV có cho phép không);
--  * lượt cuối 'pending' -> giữ nguyên lần gửi (FLOW mục 12).
create or replace function public.update_post(p_post uuid, p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare v_type public."PostType"; v_last public."PostReviewStatus";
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

  select status into v_last from public."PostReview" where post_id = p_post order by submission_no desc limit 1;
  if v_last = 'approved' then
    update public."Post" set hidden_at = null where id = p_post and hidden_at is not null;
    perform app.reopen_review_after_edit(p_post);
  elsif v_last in ('rejected', 'expired') and coalesce((p ->> 'resubmit')::boolean, false) then
    insert into public."PostReview"(post_id, submission_no, submitted_by) values (p_post, 1, auth.uid());
  end if;
end $$;

-- L-18: tạo sản phẩm không còn ghi tác giả riêng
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

-- ---------------------------------------------------------------- 6. XÓA HẲN BÀI CHỜ DUYỆT (B-10)
-- Trả danh sách storage_path để service xóa tệp trong Storage (Storage không tự xóa theo database).
create or replace function public.delete_pending_post(p_post uuid) returns text[]
language plpgsql security definer set search_path = public as $$
declare v_post public."Post"; v_team uuid; v_paths text[]; v_submitted timestamptz;
begin
  select * into v_post from public."Post" where id = p_post;
  if not found or not app.owns_post(p_post) then
    raise exception 'Không tìm thấy bài đăng hoặc bạn không có quyền xóa' using errcode = 'no_data_found'; end if;
  if v_post.review_status <> 'pending' then
    raise exception 'Chỉ xóa hẳn được bài đang chờ duyệt' using errcode = 'check_violation'; end if;
  if exists (select 1 from public."ConnectionRequest" where problem_id = p_post or item_id = p_post) then
    raise exception 'Bài đã có kết nối nên không xóa hẳn được' using errcode = 'check_violation'; end if;
  select team_id into v_team from public."PortfolioItem" where id = p_post;
  select max(submitted_at) into v_submitted from public."PostReview" where post_id = p_post;
  select coalesce(array_agg(storage_path) filter (where storage_path is not null), '{}')
    into v_paths from public."Attachment" where post_id = p_post;
  -- giảng viên coi như bài chưa từng tồn tại
  delete from public."Notification" where post_id = p_post;
  insert into public."PostDeletionLog"(owner_id, post_id, post_code, post_type, title, team_id, submitted_at)
  values (auth.uid(), p_post, v_post.post_code, v_post.post_type, v_post.title, v_team, v_submitted);
  delete from public."Post" where id = p_post;   -- PostReview, PostTag, PostContentItem, bảng con, Attachment: on delete cascade
  return v_paths;
end $$;
revoke all on function public.delete_pending_post(uuid) from public, anon;
grant execute on function public.delete_pending_post(uuid) to authenticated;

-- ---------------------------------------------------------------- 7. HÀM ĐỊNH KỲ (L-01, B-09)
create or replace function app.expire_overdue() returns jsonb
language plpgsql security definer set search_path = public as $$
declare a integer; b integer; c integer;
begin
  update public."PostReview" set status = 'expired' where status = 'pending' and expires_at < now();
  get diagnostics a = row_count;
  update public."ConnectionRequest" set status = 'expired' where status = 'pending' and expires_at < now();
  get diagnostics b = row_count;
  update public."TeamMember" set membership_status = 'expired' where membership_status = 'invited' and expires_at < now();
  get diagnostics c = row_count;
  return jsonb_build_object('post_reviews', a, 'connection_requests', b, 'team_invitations', c);
end $$;

-- Lịch cron viết theo UTC: '0 1 * * *' = 08:00 giờ Việt Nam
create or replace function app.send_reminders() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; p record; n_over integer := 0; n_dead integer := 0;
        v_days integer := app.setting_int('problem_deadline_reminder_days', 7);
begin
  for r in select cr.id, coalesce(po.title, ip.title) as title
             from public."ConnectionRequest" cr
             left join public."Post" po on po.id = cr.problem_id
             left join public."Post" ip on ip.id = cr.item_id
            where cr.status = 'in_progress' and cr.expected_end_at < now()
              and (cr.reminder_sent_at is null
                   or cr.reminder_sent_at < now() - make_interval(days => app.setting_int('reminder_interval_days', 7))) loop
    for p in select profile_id from public."ConnectionParticipant" where connection_id = r.id loop
      perform app.notify(p.profile_id, 'connection_overdue_reminder', 'Kết nối đã quá thời gian dự kiến',
                         '"' || r.title || '"', null, r.id);
    end loop;
    update public."ConnectionRequest" set reminder_sent_at = now() where id = r.id;
    n_over := n_over + 1;
  end loop;
  for r in select bp.id, bp.deadline_on, po.title, c.owner_id
             from public."BusinessProblem" bp join public."Post" po on po.id = bp.id join public."Company" c on c.id = bp.company_id
            where bp.solve_status = 'open' and po.review_status = 'approved' and po.deleted_at is null
              and bp.deadline_on = app.today_vn() + v_days loop
    perform app.notify(r.owner_id, 'problem_deadline_approaching', 'Bài toán sắp hết hạn nhận kết nối',
                       '"' || r.title || '" còn ' || v_days || ' ngày nhận kết nối.',
                       null, null, r.id, null, 'deadline_' || r.id || '_' || r.deadline_on);
    n_dead := n_dead + 1;
  end loop;
  return jsonb_build_object('overdue_connections', n_over, 'deadline_problems', n_dead);
end $$;

-- ---------------------------------------------------------------- 8. VIEW HÀNG ĐỢI DUYỆT
-- Thêm cột cho trang Duyệt bài (T-03): số lần gửi của tác giả, lượt do GV mở; chỉ bài chưa xóa.
create or replace view public."ModerationQueue" with (security_invoker = true) as
select p.id as post_id, p.post_code, p.post_type, p.title, p.created_by,
       pr.full_name as author_name,
       coalesce(t.name, c.name) as owner_name,
       r.id as review_id, r.submission_no, r.submitted_at, r.expires_at
  from public."Post" p
  join public."PostReview" r on r.post_id = p.id and r.status = 'pending'
  left join public."Profile" pr on pr.id = p.created_by
  left join public."PortfolioItem" i on i.id = p.id
  left join public."StudentTeam" t on t.id = i.team_id
  left join public."BusinessProblem" b on b.id = p.id
  left join public."Company" c on c.id = b.company_id
 where p.deleted_at is null;
