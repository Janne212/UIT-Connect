-- =====================================================================================
-- UIT CONNECT — tạo kết nối kèm email (yêu cầu ngày 10/12/2026: UC1, UC2, UC3; quyết định C-05, C-06)
--
-- UC1  Sinh viên / trưởng nhóm gửi yêu cầu tới bài toán: kèm proposal (tệp, bắt buộc ở giao diện), mô tả ý tưởng
--      (technical_proposal), thư ngỏ (message); tùy chọn gửi email cho doanh nghiệp + bản sao cho thành viên nhóm.
-- UC2  Doanh nghiệp mời chủ một sản phẩm vào MỘT bài toán đang mở của mình (C-05): yêu cầu company_to_team có cả
--      problem_id lẫn item_id. Bên nhận lấy theo sản phẩm (nhóm sở hữu, hoặc sinh viên đăng sản phẩm cá nhân), giống
--      kết nối thẳng tới sản phẩm (L-15, U-03). Email gửi những sinh viên doanh nghiệp đã xác nhận trong popup.
-- UC3  Trưởng nhóm / sinh viên được mời đồng ý (kèm thông tin nhóm: cột team_info) hoặc từ chối, kèm email phản hồi.
--
--   1. ConnectionRequest.team_info: chỉ ghi được trong đúng lệnh UPDATE chấp nhận lời mời của doanh nghiệp
--      (pending -> in_progress, chiều company_to_team); trigger before_update vẫn kiểm tra ai được chấp nhận.
--   2. Bảng ConnectionMail (C-06): nội dung email người dùng viết + người nhận (id hồ sơ, không lưu địa chỉ email).
--      Mỗi kết nối tối đa 1 email mỗi loại (request / accept / reject). Trigger kiểm tra người gửi, thời điểm và
--      người nhận (phải thuộc kết nối, có ít nhất một người của bên còn lại). Trạng thái gửi (pending / sent / failed)
--      chỉ server ghi (src/lib/mail, secret key), client chỉ được INSERT các cột nội dung (GRANT theo cột).
--   3. tg_cr_before_insert: thêm nhánh UC2 (company_to_team + problem_id + item_id). Kiểm tra "sản phẩm giới thiệu
--      phải thuộc nhóm của người gửi" chỉ áp cho yêu cầu do sinh viên gửi.
--   4. RPC discard_connection_request(p_id): người gửi gỡ hẳn yêu cầu VỪA tạo khi tải proposal lỗi (giống S-04 với
--      bài đăng), xóa luôn thông báo đã sinh cho bên nhận. Chỉ yêu cầu còn chờ, tạo chưa quá 15 phút, chưa có tệp.
-- =====================================================================================

-- ---------------------------------------------------------------- 1. THÔNG TIN NHÓM KHI ĐỒNG Ý (UC3)
alter table public."ConnectionRequest" add column if not exists team_info text;
alter table public."ConnectionRequest" drop constraint if exists ck_cr_team_info;
alter table public."ConnectionRequest" add constraint ck_cr_team_info check (char_length(team_info) <= 5000);
comment on column public."ConnectionRequest".team_info is
  'Thông tin nhóm phía sinh viên gửi kèm khi đồng ý lời mời của doanh nghiệp (UC3); chỉ ghi lúc chấp nhận';

create or replace function app.tg_cr_team_info() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if app.is_system() then return new; end if;
  if tg_op = 'INSERT' then
    new.team_info := null;
  elsif new.team_info is distinct from old.team_info
        and not (old.status = 'pending' and new.status = 'in_progress' and old.direction = 'company_to_team') then
    raise exception 'Thông tin nhóm chỉ ghi khi đồng ý lời mời kết nối của doanh nghiệp' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function app.tg_cr_team_info() from public, anon, authenticated;

drop trigger if exists trg_cr_team_info on public."ConnectionRequest";
create trigger trg_cr_team_info before insert or update on public."ConnectionRequest"
  for each row execute function app.tg_cr_team_info();

-- ---------------------------------------------------------------- 2. EMAIL CỦA KẾT NỐI (C-06)
do $$ begin
  create type public."ConnectionMailKind" as enum ('request', 'accept', 'reject');
exception when duplicate_object then null; end $$;

create table if not exists public."ConnectionMail" (
  id            uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public."ConnectionRequest"(id) on delete cascade,
  kind          public."ConnectionMailKind" not null,
  sender_id     uuid not null references public."Profile"(id) on delete restrict,
  body          text not null,
  recipient_ids uuid[] not null,
  status        public."EmailStatus" not null default 'pending',
  attempts      smallint not null default 0,
  sent_at       timestamptz,
  error         text check (char_length(error) <= 500),
  created_at    timestamptz not null default now(),
  constraint uq_cm_kind unique (connection_id, kind),
  constraint ck_cm_body check (char_length(btrim(body)) between 10 and 3000),
  constraint ck_cm_recipients check (cardinality(recipient_ids) between 1 and 50),
  constraint ck_cm_status check (status in ('pending', 'sent', 'failed')),
  constraint ck_cm_sent check ((sent_at is not null) = (status = 'sent'))
);
create index if not exists ix_cm_sender on public."ConnectionMail" (sender_id, status);

comment on table public."ConnectionMail" is
  'Email gửi kèm thao tác kết nối (UC1 yêu cầu, UC2 lời mời, UC3 đồng ý / từ chối). Địa chỉ email tra lúc gửi, không lưu.';
comment on column public."ConnectionMail".recipient_ids is
  'Hồ sơ nhận email (doanh nghiệp: chủ tài khoản; sinh viên: từng thành viên); phải thuộc kết nối';
comment on column public."ConnectionMail".status is 'pending -> sent | failed; chỉ server gửi email ghi (secret key)';

create or replace function app.tg_cm_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); c public."ConnectionRequest"%rowtype; v_other text;
begin
  new.status := 'pending'; new.attempts := 0; new.sent_at := null; new.error := null; new.created_at := now();
  new.recipient_ids := array(select distinct x from unnest(new.recipient_ids) as x where x is not null);
  if app.is_system() then return new; end if;

  if new.sender_id is distinct from v_uid then
    raise exception 'Người gửi email phải là người đang đăng nhập' using errcode = 'insufficient_privilege'; end if;
  select * into c from public."ConnectionRequest" where id = new.connection_id;
  if not found then raise exception 'Không tìm thấy kết nối' using errcode = 'foreign_key_violation'; end if;

  if new.kind = 'request' then
    -- UC1 / UC2: email kèm yêu cầu do chính người gửi yêu cầu viết, khi yêu cầu còn chờ phản hồi
    if c.requested_by is distinct from v_uid then
      raise exception 'Chỉ người gửi yêu cầu kết nối được gửi email kèm yêu cầu' using errcode = 'insufficient_privilege'; end if;
    if c.status <> 'pending' then
      raise exception 'Yêu cầu kết nối không còn chờ phản hồi' using errcode = 'check_violation'; end if;
  elsif c.responded_by is distinct from v_uid
        or c.status is distinct from (case when new.kind = 'accept' then 'in_progress' else 'rejected' end)::public."ConnectionStatus"
        or (new.kind = 'reject' and c.phase is not null) then
    -- UC3: email đồng ý / từ chối do chính người vừa phản hồi yêu cầu viết (không áp cho từ chối proposal)
    raise exception 'Chỉ người vừa phản hồi yêu cầu kết nối được gửi email phản hồi' using errcode = 'insufficient_privilege';
  end if;

  -- người nhận: thuộc kết nối, và có ít nhất một người của bên còn lại (bên nhận với email yêu cầu, bên gửi với phản hồi)
  if exists (select 1 from unnest(new.recipient_ids) as x
              where not exists (select 1 from app.conn_side_recipients(c.id, 'company') as r where r = x)
                and not exists (select 1 from app.conn_side_recipients(c.id, 'student') as r where r = x)) then
    raise exception 'Người nhận email phải thuộc kết nối' using errcode = 'check_violation'; end if;
  v_other := case when (new.kind = 'request') = (c.direction = 'team_to_company') then 'company' else 'student' end;
  if not exists (select 1 from unnest(new.recipient_ids) as x
                  where exists (select 1 from app.conn_side_recipients(c.id, v_other) as r where r = x)) then
    raise exception 'Email phải gửi tới ít nhất một người của bên còn lại' using errcode = 'check_violation'; end if;
  return new;
end $$;
revoke all on function app.tg_cm_before_insert() from public, anon, authenticated;

drop trigger if exists trg_cm_before_insert on public."ConnectionMail";
create trigger trg_cm_before_insert before insert on public."ConnectionMail"
  for each row execute function app.tg_cm_before_insert();

alter table public."ConnectionMail" enable row level security;
revoke all on public."ConnectionMail" from anon, authenticated;
grant select on public."ConnectionMail" to authenticated;
grant insert (connection_id, kind, sender_id, body, recipient_ids) on public."ConnectionMail" to authenticated;

drop policy if exists cm_read on public."ConnectionMail";
create policy cm_read on public."ConnectionMail" for select to authenticated
  using ((select app.is_staff()) or app.is_connection_party(connection_id));
drop policy if exists cm_insert on public."ConnectionMail";
create policy cm_insert on public."ConnectionMail" for insert to authenticated
  with check (sender_id = (select auth.uid()));

-- ---------------------------------------------------------------- 3. GỬI YÊU CẦU (thêm UC2)
create or replace function app.tg_cr_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_status public."PostReviewStatus"; v_hidden timestamptz; v_deleted timestamptz;
  v_deadline date; v_solve public."SolveStatus"; v_company uuid; v_owner uuid; v_item_team uuid; v_item_owner uuid;
  v_item_status public."PostReviewStatus"; v_item_hidden timestamptz; v_item_deleted timestamptz;
  v_invite boolean := false; v_max_ttl integer;
begin
  if new.problem_id is not null then
    select p.review_status, p.hidden_at, p.deleted_at, bp.deadline_on, bp.solve_status, bp.company_id, c.owner_id
      into v_status, v_hidden, v_deleted, v_deadline, v_solve, v_company, v_owner
      from public."BusinessProblem" bp join public."Post" p on p.id = bp.id join public."Company" c on c.id = bp.company_id
     where bp.id = new.problem_id;
    if v_company is null then raise exception 'Không tìm thấy bài toán' using errcode = 'foreign_key_violation'; end if;
    new.company_id := v_company;
    -- C-05 (UC2): doanh nghiệp mời chủ một sản phẩm vào bài toán của mình -> bên nhận lấy theo sản phẩm
    v_invite := new.direction = 'company_to_team' and new.item_id is not null;
  end if;
  if v_invite or (new.problem_id is null and new.item_id is not null) then
    -- L-15: kết nối theo sản phẩm -> nhóm sở hữu sản phẩm; U-03: sản phẩm cá nhân -> chính sinh viên đăng sản phẩm
    select i.team_id, p.created_by, p.review_status, p.hidden_at, p.deleted_at
      into v_item_team, v_item_owner, v_item_status, v_item_hidden, v_item_deleted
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
    if new.problem_id is null then
      v_status := v_item_status; v_hidden := v_item_hidden; v_deleted := v_item_deleted;
      if new.company_id is null then
        select id into new.company_id from public."Company" where owner_id = new.requested_by;
      end if;
    end if;
  elsif new.problem_id is null then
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
      -- sản phẩm giới thiệu kèm đề xuất cá nhân: sản phẩm của nhóm mình hoặc sản phẩm cá nhân của chính mình
      if new.item_id is not null and new.applicant_type = 'individual'
         and not app.is_item_team_member(new.item_id, new.applicant_id) then
        raise exception 'Sản phẩm giới thiệu phải thuộc nhóm của người gửi' using errcode = 'check_violation'; end if;
    elsif v_uid is distinct from v_owner then
      raise exception 'Chỉ doanh nghiệp đăng bài toán mới được chủ động kết nối' using errcode = 'insufficient_privilege';
    end if;
  end if;
  if new.problem_id is null or v_invite then
    if new.direction is distinct from 'company_to_team' or app.my_role() is distinct from 'company' then
      raise exception 'Chỉ doanh nghiệp được kết nối thẳng tới sản phẩm' using errcode = 'insufficient_privilege'; end if;
    if new.company_id is null or not app.owns_company(new.company_id) then
      raise exception 'Hãy hoàn thiện hồ sơ doanh nghiệp trước khi kết nối' using errcode = 'insufficient_privilege'; end if;
    if v_item_status <> 'approved' or v_item_hidden is not null or v_item_deleted is not null then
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

-- ---------------------------------------------------------------- 4. GỠ YÊU CẦU VỪA TẠO KHI TẢI PROPOSAL LỖI (UC1)
create or replace function public.discard_connection_request(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); c record;
begin
  select id, requested_by, status, created_at into c from public."ConnectionRequest" where id = p_id for update;
  if not found or v_uid is null or c.requested_by is distinct from v_uid then
    raise exception 'Không tìm thấy yêu cầu kết nối của bạn' using errcode = 'insufficient_privilege'; end if;
  if c.status <> 'pending' or c.created_at < now() - interval '15 minutes' then
    raise exception 'Chỉ gỡ được yêu cầu vừa gửi và còn chờ phản hồi' using errcode = 'check_violation'; end if;
  if exists (select 1 from public."Attachment" where connection_id = p_id and storage_path is not null) then
    raise exception 'Yêu cầu đã có tệp đính kèm, hãy dùng chức năng rút yêu cầu' using errcode = 'check_violation'; end if;
  delete from public."Notification" where connection_id = p_id;   -- thông báo "Yêu cầu kết nối mới" của bên nhận
  delete from public."ConnectionRequest" where id = p_id;          -- ConnectionMail, Attachment (liên kết) xóa theo
end $$;
revoke all on function public.discard_connection_request(uuid) from public, anon;
grant execute on function public.discard_connection_request(uuid) to authenticated;
