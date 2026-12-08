-- =====================================================================================
-- UIT CONNECT — giai đoạn 2, bước 7: hồ sơ và nhóm (FLAW T-04, T-07, B-03 phần thành tích; nối frontend)
--
-- T-04  RPC save_student_profile: lưu hồ sơ + kỹ năng (nhãn tìm / tạo theo tên) + kinh nghiệm + thành tích trong MỘT
--       giao dịch. Kinh nghiệm / thành tích có id thì sửa tại chỗ (giữ cờ is_featured do giảng viên đặt).
-- B-03  Khách xem hồ sơ sinh viên thấy đủ thành tích (trước đây chỉ thành tích được chọn hiện ở Landing).
-- T-07  Trưởng nhóm rời được khi nhóm chỉ còn mình (FLOW "Rời nhóm"; mock cũng xóa nhóm khi người cuối rời):
--       nhóm tự giải tán (xóa mềm, tắt mã tham gia, thu hồi lời mời đang chờ). Chặn khi nhóm còn yêu cầu kết nối
--       đang chờ hoặc kết nối đang triển khai. Sản phẩm của nhóm giữ nguyên (cần chốt thêm, xem FLAW).
-- Nối frontend:
--   * Company.extra: tên viết tắt, tên pháp lý, năng lực, định hướng hợp tác (trang hồ sơ doanh nghiệp)
--   * StudentTeam.team_type: dòng mô tả loại nhóm dưới tên nhóm ("Nhóm nghiên cứu học thuật", "Nhóm dự án")
--   * Tên nhóm không trùng (không phân biệt hoa thường, dấu) giữa các nhóm còn hoạt động, giống kiểm tra của frontend
--   * Nhãn kỹ năng frontend dùng mà danh mục chưa có
-- =====================================================================================

-- ---------------------------------------------------------------- 1. CỘT CHO FRONTEND
alter table public."Company" add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public."Company" drop constraint if exists ck_company_extra;
alter table public."Company" add constraint ck_company_extra check (jsonb_typeof(extra) = 'object');
comment on column public."Company".extra is
  'Trường hiển thị của hồ sơ doanh nghiệp: short_name, legal_name, capabilities [{label, items[]}], directions [{label, title, description}]';

alter table public."StudentTeam" add column if not exists team_type text;
alter table public."StudentTeam" drop constraint if exists ck_team_type;
alter table public."StudentTeam" add constraint ck_team_type check (team_type is null or char_length(btrim(team_type)) between 1 and 60);
grant select (team_type) on public."StudentTeam" to anon, authenticated;

create unique index if not exists uq_team_name_active on public."StudentTeam" (lower(app.f_unaccent(btrim(name))))
  where deleted_at is null;

insert into public."Tag" (tag_kind, name, slug) values
  ('skill', 'NLP', 'nlp'),
  ('skill', 'Computer Vision', 'computer-vision'),
  ('skill', 'Security', 'security'),
  ('skill', 'Web', 'web'),
  ('skill', 'Mobile', 'mobile'),
  ('skill', 'Data', 'data'),
  ('technology', 'React', 'react')
on conflict do nothing;

-- ---------------------------------------------------------------- 2. HỒ SƠ SINH VIÊN (T-04, B-03)
drop policy if exists pach_anon on public."ProfileAchievement";
create policy pach_anon on public."ProfileAchievement" for select to anon
  using (is_featured or exists (select 1 from public."Profile" p where p.id = "ProfileAchievement".profile_id));

-- p: {
--   profile?:      { full_name, avatar_url, headline, bio, faculty_id, major, cohort, contact_email, phone, github_url, portfolio_url },
--   skills?:       [ { group: 'languages' | 'tools' | 'foreign', name, level? } ],
--   experiences?:  [ { id?, title, organization?, description?, started_on: 'YYYY-MM-DD', ended_on? } ],
--   achievements?: [ { id?, title, year, description? } ]
-- }  Khóa không có = giữ nguyên phần đó. SECURITY INVOKER: RLS ptag_write / pexp_write / pach_write vẫn áp dụng.
create or replace function public.save_student_profile(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare v_uid uuid := auth.uid(); v jsonb := p -> 'profile';
begin
  if v_uid is null or app.my_role() is distinct from 'student' then
    raise exception 'Chỉ sinh viên có hồ sơ kỹ năng, kinh nghiệm và thành tích' using errcode = 'insufficient_privilege'; end if;

  if v is not null then
    update public."Profile"
       set full_name     = coalesce(nullif(btrim(v ->> 'full_name'), ''), full_name),
           avatar_url    = case when v ? 'avatar_url'    then nullif(btrim(v ->> 'avatar_url'), '')    else avatar_url end,
           headline      = case when v ? 'headline'      then nullif(btrim(v ->> 'headline'), '')      else headline end,
           bio           = case when v ? 'bio'           then nullif(btrim(v ->> 'bio'), '')           else bio end,
           faculty_id    = case when v ? 'faculty_id'    then nullif(v ->> 'faculty_id', '')::integer  else faculty_id end,
           major         = case when v ? 'major'         then nullif(btrim(v ->> 'major'), '')         else major end,
           cohort        = case when v ? 'cohort'        then nullif(btrim(v ->> 'cohort'), '')        else cohort end,
           contact_email = case when v ? 'contact_email' then nullif(btrim(v ->> 'contact_email'), '') else contact_email end,
           phone         = case when v ? 'phone'         then nullif(btrim(v ->> 'phone'), '')         else phone end,
           github_url    = case when v ? 'github_url'    then nullif(btrim(v ->> 'github_url'), '')    else github_url end,
           portfolio_url = case when v ? 'portfolio_url' then nullif(btrim(v ->> 'portfolio_url'), '') else portfolio_url end
     where id = v_uid;
  end if;

  if p ? 'skills' then
    delete from public."ProfileTag" where profile_id = v_uid;
    insert into public."ProfileTag"(profile_id, tag_id, level_label, sort_order)
    select v_uid, t.tag_id, t.lvl, t.ord
      from (select app.ensure_tag(e ->> 'name',
                     case e ->> 'group' when 'languages' then array['programming_language']::public."TagKind"[]
                                        when 'foreign'   then array['foreign_language']::public."TagKind"[]
                                        else array['technology', 'skill', 'programming_language']::public."TagKind"[] end,
                     case e ->> 'group' when 'languages' then 'programming_language'::public."TagKind"
                                        when 'foreign'   then 'foreign_language'::public."TagKind"
                                        else 'technology'::public."TagKind" end) as tag_id,
                   left(nullif(btrim(e ->> 'level'), ''), 40) as lvl, (ord - 1)::smallint as ord
              from jsonb_array_elements(p -> 'skills') with ordinality as x(e, ord)) t
     where t.tag_id is not null
    on conflict (profile_id, tag_id) do nothing;
  end if;

  if p ? 'experiences' then
    delete from public."ProfileExperience" x
     where x.profile_id = v_uid
       and x.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(p -> 'experiences') as j(e)
                         where nullif(e ->> 'id', '') is not null);
    update public."ProfileExperience" x
       set activity_name = btrim(e ->> 'title'), organization = nullif(btrim(e ->> 'organization'), ''),
           description = nullif(btrim(e ->> 'description'), ''), started_on = (e ->> 'started_on')::date,
           ended_on = nullif(e ->> 'ended_on', '')::date, sort_order = (ord - 1)::smallint
      from jsonb_array_elements(p -> 'experiences') with ordinality as j(e, ord)
     where x.profile_id = v_uid and x.id = nullif(e ->> 'id', '')::uuid;
    insert into public."ProfileExperience"(profile_id, activity_name, organization, description, started_on, ended_on, sort_order)
    select v_uid, btrim(e ->> 'title'), nullif(btrim(e ->> 'organization'), ''), nullif(btrim(e ->> 'description'), ''),
           (e ->> 'started_on')::date, nullif(e ->> 'ended_on', '')::date, (ord - 1)::smallint
      from jsonb_array_elements(p -> 'experiences') with ordinality as j(e, ord)
     where nullif(e ->> 'id', '') is null;
  end if;

  if p ? 'achievements' then
    delete from public."ProfileAchievement" x
     where x.profile_id = v_uid
       and x.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(p -> 'achievements') as j(e)
                         where nullif(e ->> 'id', '') is not null);
    update public."ProfileAchievement" x
       set title = btrim(e ->> 'title'), description = nullif(btrim(e ->> 'description'), ''),
           achieved_year = (e ->> 'year')::smallint, sort_order = (ord - 1)::smallint
      from jsonb_array_elements(p -> 'achievements') with ordinality as j(e, ord)
     where x.profile_id = v_uid and x.id = nullif(e ->> 'id', '')::uuid;
    insert into public."ProfileAchievement"(profile_id, title, description, achieved_year, sort_order)
    select v_uid, btrim(e ->> 'title'), nullif(btrim(e ->> 'description'), ''), (e ->> 'year')::smallint, (ord - 1)::smallint
      from jsonb_array_elements(p -> 'achievements') with ordinality as j(e, ord)
     where nullif(e ->> 'id', '') is null;
  end if;
end $$;
revoke all on function public.save_student_profile(jsonb) from public, anon;
grant execute on function public.save_student_profile(jsonb) to authenticated;

-- ---------------------------------------------------------------- 3. RỜI NHÓM / GIẢI TÁN (T-07)
create or replace function app.tg_teammember_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_sys boolean := app.is_system();
  v_ok  boolean;
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from public."StudentTeam" where id = new.team_id and deleted_at is not null) and not v_sys then
      raise exception 'Nhóm đã giải tán' using errcode = 'check_violation';
    end if;
    if new.membership_status = 'invited' then
      if not exists (select 1 from public."Profile" where id = new.profile_id and role = 'student') then
        raise exception 'Chỉ mời được tài khoản sinh viên' using errcode = 'check_violation';
      end if;
      if not v_sys and not app.is_team_leader(new.team_id, v_uid) then
        raise exception 'Chỉ trưởng nhóm được mời thành viên' using errcode = 'insufficient_privilege';
      end if;
      new.member_role  := 'member';
      new.invited_by   := coalesce(new.invited_by, v_uid);
      new.invited_at   := coalesce(new.invited_at, now());
      new.expires_at   := coalesce(new.expires_at, new.invited_at + make_interval(days => app.setting_int('team_invite_ttl_days', 7)));
    elsif new.membership_status = 'active' then
      if not v_sys then
        raise exception 'Chỉ vào nhóm bằng lời mời hoặc mã tham gia' using errcode = 'insufficient_privilege';
      end if;
      new.joined_at := coalesce(new.joined_at, now());
    elsif not v_sys then
      raise exception 'Trạng thái ban đầu không hợp lệ' using errcode = 'check_violation';
    end if;
    return new;
  end if;

  -- UPDATE
  if (new.team_id, new.profile_id) is distinct from (old.team_id, old.profile_id) then
    raise exception 'Không được đổi nhóm hoặc người dùng của dòng thành viên' using errcode = 'check_violation';
  end if;
  if new.membership_status is distinct from old.membership_status then
    v_ok := case old.membership_status
              when 'invited' then new.membership_status in ('active','declined','revoked','expired')
              when 'active'  then new.membership_status = 'left'
              else new.membership_status in ('invited','active') end;
    if not v_ok then
      raise exception 'Không thể chuyển trạng thái thành viên % -> %', old.membership_status, new.membership_status
        using errcode = 'check_violation';
    end if;
    if new.membership_status in ('invited', 'active') and not v_sys
       and exists (select 1 from public."StudentTeam" where id = new.team_id and deleted_at is not null) then
      raise exception 'Nhóm đã giải tán' using errcode = 'check_violation';
    end if;
    if old.member_role = 'leader' and new.membership_status = 'left' then
      -- T-07: còn người khác -> phải chuyển quyền; chỉ còn mình -> rời được và nhóm giải tán (tg_team_dissolve)
      if exists (select 1 from public."TeamMember" where team_id = new.team_id and profile_id <> new.profile_id
                                                       and membership_status = 'active') then
        raise exception 'Hãy chuyển quyền trưởng nhóm trước khi rời nhóm' using errcode = 'check_violation';
      end if;
      if exists (select 1 from public."ConnectionRequest" where team_id = new.team_id and status in ('pending', 'in_progress')) then
        raise exception 'Nhóm còn yêu cầu kết nối đang chờ hoặc kết nối đang triển khai, chưa thể giải tán'
          using errcode = 'check_violation';
      end if;
      new.member_role := 'member';   -- ck_tm_leader: trưởng nhóm phải đang hoạt động
    end if;
    if not v_sys then
      if old.membership_status = 'invited' and new.membership_status in ('active','declined') then
        if v_uid is distinct from new.profile_id then raise exception 'Chỉ người được mời mới phản hồi lời mời' using errcode = 'insufficient_privilege'; end if;
      elsif new.membership_status = 'revoked' or (new.membership_status = 'invited') then
        if not app.is_team_leader(new.team_id, v_uid) then raise exception 'Chỉ trưởng nhóm được thu hồi/mời lại' using errcode = 'insufficient_privilege'; end if;
      elsif new.membership_status = 'left' then
        if v_uid is distinct from new.profile_id and not app.is_team_leader(new.team_id, v_uid) then
          raise exception 'Không có quyền cho thành viên rời nhóm' using errcode = 'insufficient_privilege'; end if;
      else
        raise exception 'Thao tác này chỉ do hệ thống thực hiện' using errcode = 'insufficient_privilege';
      end if;
    end if;
    case new.membership_status
      when 'invited' then
        new.invited_by := coalesce(v_uid, new.invited_by); new.invited_at := now();
        new.expires_at := now() + make_interval(days => app.setting_int('team_invite_ttl_days', 7));
        new.responded_at := null; new.joined_at := null; new.left_at := null; new.member_role := 'member';
      when 'active'   then new.joined_at := now(); new.left_at := null;
                           if old.membership_status = 'invited' then new.responded_at := now(); end if;
      when 'declined' then new.responded_at := now();
      when 'left'     then new.left_at := now();
      else null;
    end case;
  elsif new.member_role is distinct from old.member_role and not v_sys then
    raise exception 'Dùng transfer_team_leadership() để chuyển quyền trưởng nhóm' using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;

-- Thành viên đang hoạt động cuối cùng rời nhóm -> nhóm giải tán
create or replace function app.tg_team_dissolve() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_prev text;
begin
  if new.membership_status = 'left' and old.membership_status = 'active'
     and not exists (select 1 from public."TeamMember" where team_id = new.team_id and membership_status = 'active') then
    v_prev := app.sys_on();
    update public."StudentTeam" set deleted_at = now(), join_code = null where id = new.team_id and deleted_at is null;
    update public."TeamMember" set membership_status = 'revoked' where team_id = new.team_id and membership_status = 'invited';
    perform app.sys_off(v_prev);
  end if;
  return null;
end $$;
drop trigger if exists trg_team_dissolve on public."TeamMember";
create trigger trg_team_dissolve after update of membership_status on public."TeamMember"
  for each row execute function app.tg_team_dissolve();
