-- =====================================================================================
-- UIT CONNECT — góp ý giao diện 08/12/2026 (FLAW U-07): ô tìm kiếm bài toán / sản phẩm tìm được cả theo
--   tên doanh nghiệp, tên nhóm sinh viên, tên sinh viên.
--
-- Trước: Post.search_tsv chỉ gồm tiêu đề + mô tả tóm tắt, nên tìm theo tên chủ bài không ra kết quả
--   (dù ô tìm kiếm ghi "Nhập tên bài toán hoặc tên doanh nghiệp…").
-- Nay: cột Post.search_owner giữ tên chủ bài, được gộp vào search_tsv (vẫn một cột, một index GIN; truy vấn của
--   frontend không đổi). search_owner do trigger tính, người dùng không ghi được:
--     * bài toán              -> tên doanh nghiệp
--     * sản phẩm của nhóm     -> tên nhóm + họ tên các thành viên đang hoạt động (tác giả hiện trên trang chi tiết)
--     * sản phẩm cá nhân      -> họ tên người đăng (U-03)
--   Tài khoản bị khóa (Profile.is_active = false) không còn tìm được theo tên.
--   Tính lại khi: tạo bài, đổi tên doanh nghiệp / nhóm / sinh viên, khóa / mở tài khoản, thành viên vào / rời nhóm.
-- Dữ liệu mock nạp với session_replication_role = replica (trigger tắt) nên các file seed tự gọi
--   app.refresh_post_owner(...) sau khi nạp.
-- =====================================================================================

-- ---------------------------------------------------------------- 1. Cột
alter table public."Post" add column if not exists search_owner text not null default '';
comment on column public."Post".search_owner is
  'Tên chủ bài để tìm kiếm (U-07): doanh nghiệp / nhóm + thành viên / sinh viên. Trigger tính, không ghi tay.';

-- Cột sinh không đổi được biểu thức trên PostgreSQL < 17: xóa rồi tạo lại (index GIN đi theo cột)
alter table public."Post" drop column search_tsv;
alter table public."Post" add column search_tsv tsvector generated always as (
  to_tsvector('simple', app.f_unaccent(coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(search_owner, '')))
) stored;
create index if not exists ix_post_search on public."Post" using gin (search_tsv);

-- Tính lại tên chủ bài không làm đổi "ngày cập nhật" của bài
create or replace function app.tg_set_updated_at() returns trigger language plpgsql as $$
begin
  if (to_jsonb(new) - array['updated_at','view_count','search_tsv','search_owner'])
     is distinct from (to_jsonb(old) - array['updated_at','view_count','search_tsv','search_owner']) then
    new.updated_at := now();
  end if;
  return new;
end $$;

-- Người dùng không tự ghi search_owner (tránh nhồi từ khóa để lên kết quả tìm kiếm)
create or replace function app.tg_post_owner_lock() returns trigger language plpgsql as $$
begin
  if not app.is_system() then
    new.search_owner := case when tg_op = 'INSERT' then '' else old.search_owner end;
  end if;
  return new;
end $$;
drop trigger if exists trg_post_owner_lock on public."Post";
create trigger trg_post_owner_lock before insert or update on public."Post"
  for each row execute function app.tg_post_owner_lock();

-- ---------------------------------------------------------------- 2. Tính tên chủ bài
-- Lọc theo danh sách id ở từng nhánh để dùng index (gọi từ trigger với một vài bài, từ seed với toàn bộ bài).
create or replace function app.post_owner_texts(p_posts uuid[])
returns table (id uuid, owner_text text)
language sql stable security definer set search_path = public as $$
  select bp.id, c.name
    from public."BusinessProblem" bp
    join public."Company" c on c.id = bp.company_id
   where bp.id = any(p_posts)
  union all
  select pi.id,
         case when pi.team_id is null then coalesce(pr.full_name, '')
              else concat_ws(' ', t.name, mem.names) end
    from public."PortfolioItem" pi
    join public."Post" p on p.id = pi.id
    left join public."Profile" pr on pr.id = p.created_by and pr.is_active
    left join public."StudentTeam" t on t.id = pi.team_id
    left join lateral (
      select string_agg(m.full_name, ' ' order by m.full_name) as names
        from public."TeamMember" tm
        join public."Profile" m on m.id = tm.profile_id and m.is_active
       where tm.team_id = pi.team_id and tm.membership_status = 'active'
    ) mem on pi.team_id is not null
   where pi.id = any(p_posts)
$$;

-- Ghi lại search_owner của các bài cho trước (bỏ qua bài không đổi); trả số bài đã cập nhật
create or replace function app.refresh_post_owner(p_posts uuid[]) returns integer
language plpgsql security definer set search_path = public as $$
declare v_prev text; v_count integer;
begin
  if coalesce(cardinality(p_posts), 0) = 0 then return 0; end if;
  v_prev := app.sys_on();
  update public."Post" p set search_owner = o.owner_text
    from app.post_owner_texts(p_posts) o
   where p.id = o.id and p.search_owner is distinct from o.owner_text;
  get diagnostics v_count = row_count;
  perform app.sys_off(v_prev);
  return v_count;
end $$;

revoke all on function app.post_owner_texts(uuid[]), app.refresh_post_owner(uuid[]) from public;

-- ---------------------------------------------------------------- 3. Trigger giữ tên chủ bài luôn đúng
-- Hàm trigger là SECURITY DEFINER: người dùng thường không có quyền gọi app.refresh_post_owner.

-- Tạo bài toán / sản phẩm (bảng con được ghi sau Post trong cùng giao dịch)
create or replace function app.tg_post_owner_from_child() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform app.refresh_post_owner(array[new.id]);
  return null;
end $$;
drop trigger if exists trg_problem_owner_search on public."BusinessProblem";
create trigger trg_problem_owner_search after insert or update of company_id on public."BusinessProblem"
  for each row execute function app.tg_post_owner_from_child();
drop trigger if exists trg_item_owner_search on public."PortfolioItem";
create trigger trg_item_owner_search after insert or update of team_id on public."PortfolioItem"
  for each row execute function app.tg_post_owner_from_child();

-- Đổi tên doanh nghiệp
create or replace function app.tg_company_owner_search() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.name is distinct from old.name then
    perform app.refresh_post_owner(array(select bp.id from public."BusinessProblem" bp where bp.company_id = new.id));
  end if;
  return null;
end $$;
drop trigger if exists trg_company_owner_search on public."Company";
create trigger trg_company_owner_search after update of name on public."Company"
  for each row execute function app.tg_company_owner_search();

-- Đổi tên nhóm
create or replace function app.tg_team_owner_search() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.name is distinct from old.name then
    perform app.refresh_post_owner(array(select pi.id from public."PortfolioItem" pi where pi.team_id = new.id));
  end if;
  return null;
end $$;
drop trigger if exists trg_team_owner_search on public."StudentTeam";
create trigger trg_team_owner_search after update of name on public."StudentTeam"
  for each row execute function app.tg_team_owner_search();

-- Thành viên vào / rời nhóm (chỉ khi trạng thái "đang hoạt động" thay đổi; mời / từ chối không ảnh hưởng)
create or replace function app.tg_teammember_owner_search() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  if tg_op = 'INSERT' and new.membership_status = 'active' then v_team := new.team_id;
  elsif tg_op = 'DELETE' and old.membership_status = 'active' then v_team := old.team_id;
  elsif tg_op = 'UPDATE' and (old.membership_status = 'active') <> (new.membership_status = 'active') then
    v_team := new.team_id;
  end if;
  if v_team is not null then
    perform app.refresh_post_owner(array(select pi.id from public."PortfolioItem" pi where pi.team_id = v_team));
  end if;
  return null;
end $$;
drop trigger if exists trg_teammember_owner_search on public."TeamMember";
create trigger trg_teammember_owner_search after insert or update of membership_status or delete on public."TeamMember"
  for each row execute function app.tg_teammember_owner_search();

-- Đổi họ tên / khóa hoặc mở tài khoản sinh viên: sản phẩm cá nhân của họ + sản phẩm của các nhóm họ đang tham gia
create or replace function app.tg_profile_owner_search() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.full_name is distinct from old.full_name or new.is_active is distinct from old.is_active then
    perform app.refresh_post_owner(array(
      select pi.id from public."PortfolioItem" pi join public."Post" p on p.id = pi.id
       where p.created_by = new.id and pi.team_id is null
      union
      select pi.id from public."PortfolioItem" pi
        join public."TeamMember" tm on tm.team_id = pi.team_id
       where tm.profile_id = new.id and tm.membership_status = 'active'));
  end if;
  return null;
end $$;
drop trigger if exists trg_profile_owner_search on public."Profile";
create trigger trg_profile_owner_search after update of full_name, is_active on public."Profile"
  for each row execute function app.tg_profile_owner_search();

-- ---------------------------------------------------------------- 4. Dữ liệu đã có
do $$ begin perform app.refresh_post_owner(array(select id from public."Post")); end $$;
