-- =====================================================================================
-- UIT CONNECT — góp ý giao diện 08/12/2026 (FLAW U-03): sản phẩm CÁ NHÂN
--
-- Form "Thêm sản phẩm mới", mục Nhóm thực hiện có lựa chọn "Cá nhân" (mặc định) bên cạnh các nhóm mình làm trưởng nhóm.
-- Sản phẩm cá nhân: PortfolioItem.team_id = NULL; chủ bài và tác giả = người đăng (Post.created_by).
--   1. team_id bỏ NOT NULL. Sản phẩm cá nhân không có sản phẩm cha (cha phải cùng nhóm).
--   2. Quyền: app.is_item_leader / app.is_item_team_member coi người đăng là "trưởng nhóm" / "thành viên" của sản phẩm
--      cá nhân -> owns_post, post_read, post_update, item_update, PostTag, PostContentItem, Attachment, Storage, gửi duyệt
--      lại... dùng chung hai hàm này nên không phải sửa từng policy.
--   3. Đăng bài: sinh viên nào cũng đăng được sản phẩm cá nhân; sản phẩm của nhóm vẫn chỉ trưởng nhóm đăng (L-25).
--      Không đổi được sản phẩm cá nhân <-> sản phẩm của nhóm sau khi đăng (giữ quy tắc "không đổi nhóm sở hữu").
--      create_portfolio_item: team_id không gửi hoặc rỗng = sản phẩm cá nhân.
--   4. Kết nối doanh nghiệp -> sản phẩm cá nhân (L-15): gửi tới chính sinh viên (applicant_type = individual).
--      Thêm FK item_id -> PortfolioItem(id): FK ghép (item_id, team_id) không được kiểm tra khi team_id NULL, và
--      frontend lấy tên sản phẩm của kết nối qua FK này (item:PortfolioItem!fk_cr_item_id).
--   5. Hàng đợi duyệt (view ModerationQueue): tên chủ bài = tên sinh viên với sản phẩm cá nhân.
-- =====================================================================================

-- ---------------------------------------------------------------- 1. BẢNG
alter table public."PortfolioItem" alter column team_id drop not null;
comment on column public."PortfolioItem".team_id is
  'Nhóm sở hữu sản phẩm; NULL = sản phẩm cá nhân của người đăng (Post.created_by)';
alter table public."PortfolioItem" drop constraint if exists ck_item_parent_team;
alter table public."PortfolioItem" add constraint ck_item_parent_team check (parent_id is null or team_id is not null);

-- L-15 + U-03: kết nối theo sản phẩm do doanh nghiệp gửi, tới nhóm (sản phẩm của nhóm) hoặc sinh viên (sản phẩm cá nhân)
alter table public."ConnectionRequest" drop constraint if exists ck_cr_product;
alter table public."ConnectionRequest" add constraint ck_cr_product
  check (problem_id is not null or direction = 'company_to_team');
alter table public."ConnectionRequest" drop constraint if exists fk_cr_item_id;
alter table public."ConnectionRequest" add constraint fk_cr_item_id
  foreign key (item_id) references public."PortfolioItem"(id) on delete set null;

-- ---------------------------------------------------------------- 2. QUYỀN
-- Người quản lý sản phẩm: trưởng nhóm hiện tại (sản phẩm của nhóm, L-25) hoặc chính người đăng (sản phẩm cá nhân)
create or replace function app.is_item_leader(p_item uuid, p_profile uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public."PortfolioItem" i join public."Post" p on p.id = i.id
     where i.id = p_item
       and case when i.team_id is null then p.created_by = p_profile
                else app.is_team_leader(i.team_id, p_profile) end) $$;

-- Phía sở hữu sản phẩm (xem được ở mọi trạng thái): thành viên đang hoạt động của nhóm, hoặc người đăng sản phẩm cá nhân
create or replace function app.is_item_team_member(p_item uuid, p_profile uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public."PortfolioItem" i join public."Post" p on p.id = i.id
     where i.id = p_item
       and case when i.team_id is null then p.created_by = p_profile
                else app.is_team_member(i.team_id, p_profile) end) $$;

-- Lúc chèn PortfolioItem chưa có dòng nên chưa dùng được owns_post: kiểm tra người đăng của Post + nhóm (nếu có)
drop policy if exists item_insert on public."PortfolioItem";
create policy item_insert on public."PortfolioItem" for insert to authenticated
  with check (exists (select 1 from public."Post" p where p.id = "PortfolioItem".id and p.created_by = (select auth.uid()))
              and (team_id is null or app.is_team_leader(team_id)));

-- ---------------------------------------------------------------- 3. ĐĂNG BÀI
create or replace function app.tg_item_before() returns trigger language plpgsql as $$
declare v_creator uuid;
begin
  if tg_op = 'INSERT' then
    select created_by into v_creator from public."Post" where id = new.id;
    -- L-25: sản phẩm của nhóm chỉ trưởng nhóm đăng; U-03: sản phẩm cá nhân (team_id NULL) thì người đăng là chủ
    if not app.is_system() and new.team_id is not null and not app.is_team_leader(new.team_id, v_creator) then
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

-- Giống 20261207000004; chỉ khác team_id rỗng ('' hoặc không gửi) = sản phẩm cá nhân
create or replace function public.create_portfolio_item(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_id uuid;
begin
  insert into public."Post"(post_type, title, summary, description, created_by)
  values ((p ->> 'post_type')::public."PostType", p ->> 'title', p ->> 'summary', p ->> 'description', auth.uid())
  returning id into v_id;
  insert into public."PortfolioItem"(id, post_type, team_id, parent_id, project_form, cover_image_url, started_on, finished_on,
                                     paper_application, advisor_id, links)
  values (v_id, (p ->> 'post_type')::public."PostType", nullif(p ->> 'team_id', '')::uuid, nullif(p ->> 'parent_id', '')::uuid,
          nullif(p ->> 'project_form', '')::public."ProjectForm", nullif(p ->> 'cover_image_url', ''),
          nullif(p ->> 'started_on', '')::date, nullif(p ->> 'finished_on', '')::date,
          nullif(p ->> 'paper_application', ''), nullif(p ->> 'advisor_id', '')::uuid, coalesce(p -> 'links', '[]'::jsonb));
  perform app.replace_post_children(v_id, p);
  return v_id;
end $$;

-- ---------------------------------------------------------------- 4. KẾT NỐI THEO SẢN PHẨM
-- Giống 20261207000005, chỉ khác nhánh sản phẩm: sản phẩm cá nhân -> yêu cầu gửi tới người đăng sản phẩm.
create or replace function app.tg_cr_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_status public."PostReviewStatus"; v_hidden timestamptz; v_deleted timestamptz;
  v_deadline date; v_solve public."SolveStatus"; v_company uuid; v_owner uuid; v_item_team uuid; v_item_owner uuid;
  v_max_ttl integer;
begin
  if new.problem_id is not null then
    select p.review_status, p.hidden_at, p.deleted_at, bp.deadline_on, bp.solve_status, bp.company_id, c.owner_id
      into v_status, v_hidden, v_deleted, v_deadline, v_solve, v_company, v_owner
      from public."BusinessProblem" bp join public."Post" p on p.id = bp.id join public."Company" c on c.id = bp.company_id
     where bp.id = new.problem_id;
    if v_company is null then raise exception 'Không tìm thấy bài toán' using errcode = 'foreign_key_violation'; end if;
    new.company_id := v_company;
  elsif new.item_id is not null then
    -- L-15: kết nối theo sản phẩm -> nhóm sở hữu sản phẩm; U-03: sản phẩm cá nhân -> chính sinh viên đăng sản phẩm
    select i.team_id, p.created_by, p.review_status, p.hidden_at, p.deleted_at
      into v_item_team, v_item_owner, v_status, v_hidden, v_deleted
      from public."PortfolioItem" i join public."Post" p on p.id = i.id where i.id = new.item_id;
    if v_item_owner is null then raise exception 'Không tìm thấy sản phẩm' using errcode = 'foreign_key_violation'; end if;
    if v_item_team is null then
      new.applicant_type := 'individual';
      new.team_id := null;
      if new.applicant_id is null then new.applicant_id := v_item_owner;
      elsif new.applicant_id <> v_item_owner then
        raise exception 'Sản phẩm không thuộc sinh viên được chọn' using errcode = 'check_violation';
      end if;
    else
      new.applicant_type := 'team';
      new.applicant_id := null;
      if new.team_id is null then new.team_id := v_item_team;
      elsif new.team_id <> v_item_team then
        raise exception 'Sản phẩm không thuộc nhóm được chọn' using errcode = 'check_violation';
      end if;
    end if;
    if new.company_id is null then
      select id into new.company_id from public."Company" where owner_id = new.requested_by;
    end if;
  else
    raise exception 'Yêu cầu kết nối phải gắn với một bài toán hoặc một sản phẩm' using errcode = 'check_violation';
  end if;
  if app.is_system() then return new; end if;

  if new.requested_by is distinct from v_uid then
    raise exception 'requested_by phải là người đang đăng nhập' using errcode = 'insufficient_privilege'; end if;

  if new.problem_id is not null then
    if v_status <> 'approved' or v_hidden is not null or v_deleted is not null then
      raise exception 'Bài toán chưa mở nhận kết nối' using errcode = 'check_violation'; end if;
    if v_deadline < app.today_vn() then
      raise exception 'Bài toán đã hết hạn nhận kết nối' using errcode = 'check_violation'; end if;
    if v_solve <> 'open' then
      raise exception 'Bài toán đã có kết nối đang thực hiện hoặc đã giải quyết' using errcode = 'check_violation'; end if;
    if new.direction = 'team_to_company' then
      if app.my_role() is distinct from 'student' then
        raise exception 'Chỉ sinh viên gửi đề xuất tới bài toán' using errcode = 'insufficient_privilege'; end if;
      if new.applicant_type = 'team' then
        if not app.is_team_leader(new.team_id, v_uid) then
          raise exception 'Chỉ trưởng nhóm được đại diện nhóm gửi kết nối' using errcode = 'insufficient_privilege'; end if;
      elsif new.applicant_id is distinct from v_uid then
        raise exception 'Kết nối cá nhân phải do chính người đó gửi' using errcode = 'insufficient_privilege';
      end if;
    elsif v_uid is distinct from v_owner then
      raise exception 'Chỉ doanh nghiệp đăng bài toán mới được chủ động kết nối' using errcode = 'insufficient_privilege';
    end if;
    -- sản phẩm giới thiệu kèm đề xuất cá nhân: sản phẩm của nhóm mình hoặc sản phẩm cá nhân của chính mình
    if new.item_id is not null and new.applicant_type = 'individual'
       and not app.is_item_team_member(new.item_id, new.applicant_id) then
      raise exception 'Sản phẩm giới thiệu phải thuộc nhóm của người gửi' using errcode = 'check_violation'; end if;
  else
    if new.direction is distinct from 'company_to_team' or app.my_role() is distinct from 'company' then
      raise exception 'Chỉ doanh nghiệp được kết nối thẳng tới sản phẩm' using errcode = 'insufficient_privilege'; end if;
    if new.company_id is null or not app.owns_company(new.company_id) then
      raise exception 'Hãy hoàn thiện hồ sơ doanh nghiệp trước khi kết nối' using errcode = 'insufficient_privilege'; end if;
    if v_status <> 'approved' or v_hidden is not null or v_deleted is not null then
      raise exception 'Sản phẩm chưa mở nhận kết nối' using errcode = 'check_violation'; end if;
    if new.team_id is not null
       and exists (select 1 from public."StudentTeam" where id = new.team_id and deleted_at is not null) then
      raise exception 'Nhóm sở hữu sản phẩm đã giải tán' using errcode = 'check_violation'; end if;
    if new.team_id is null
       and not exists (select 1 from public."Profile" where id = new.applicant_id and is_active) then
      raise exception 'Tài khoản của sinh viên đăng sản phẩm đã ngừng hoạt động' using errcode = 'check_violation'; end if;
  end if;

  -- thời hạn phản hồi phải nằm trong các lựa chọn của SystemSetting (cộng 1 giờ cho độ lệch đồng hồ)
  select max(v::integer) into v_max_ttl from jsonb_array_elements_text(app.setting_json('connection_ttl_options_days')) as t(v);
  if new.expires_at <= now() or new.expires_at > now() + make_interval(days => coalesce(v_max_ttl, 30), hours => 1) then
    raise exception 'Thời hạn phản hồi không hợp lệ' using errcode = 'check_violation'; end if;

  new.status := 'pending'; new.responded_at := null; new.responded_by := null; new.started_at := null;
  new.expected_end_at := null; new.ended_at := null; new.ended_by := null; new.reason_option_id := null;
  new.reason_note := null; new.deliverable_name := null; new.outcome_summary := null; new.reminder_sent_at := null;
  new.phase := null; new.proposal_approved_at := null; new.revision_no := 0; new.revised_at := null;
  new.created_at := now();
  return new;
end $$;

create or replace function app.tg_cr_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_title text := app.conn_title(new.id);
begin
  if new.direction = 'team_to_company' then
    perform app.notify_conn_side(new.id, 'company', 'connection_received', 'Yêu cầu kết nối mới',
      app.conn_party_name(new.id, 'student') || ' gửi đề xuất cho bài toán "' || v_title || '".');
  else
    perform app.notify_conn_side(new.id, 'student', 'connection_received',
      case when new.problem_id is not null then 'Lời mời kết nối từ doanh nghiệp'
           when new.team_id is null then 'Doanh nghiệp muốn kết nối với sản phẩm của bạn'
           else 'Doanh nghiệp muốn kết nối với sản phẩm của nhóm' end,
      app.conn_party_name(new.id, 'company') || ' gửi yêu cầu kết nối tới "' || v_title || '".');
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------- 5. HÀNG ĐỢI DUYỆT
-- Giữ nguyên danh sách cột của 20261207000004; chỉ thêm tên sinh viên làm tên chủ bài của sản phẩm cá nhân.
create or replace view public."ModerationQueue" with (security_invoker = true) as
select p.id as post_id, p.post_code, p.post_type, p.title, p.created_by,
       pr.full_name as author_name,
       coalesce(t.name, c.name, pr.full_name) as owner_name,
       r.id as review_id, r.submission_no, r.submitted_at, r.expires_at
  from public."Post" p
  join public."PostReview" r on r.post_id = p.id and r.status = 'pending'
  left join public."Profile" pr on pr.id = p.created_by
  left join public."PortfolioItem" i on i.id = p.id
  left join public."StudentTeam" t on t.id = i.team_id
  left join public."BusinessProblem" b on b.id = p.id
  left join public."Company" c on c.id = b.company_id
 where p.deleted_at is null;
