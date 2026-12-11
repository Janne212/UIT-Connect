-- =====================================================================================
-- UIT CONNECT — U-91: thành viên đang tham gia kết nối khác (yêu cầu 11/12/2026).
--
-- Luật cũ giữ nguyên: mỗi sinh viên chỉ là thành viên của 1 kết nối đang thực hiện (app.tg_participant_check, chạy
-- khi kết nối chuyển sang in_progress và thêm mọi thành viên đang hoạt động của nhóm vào "ConnectionParticipant").
-- Lỗi trải nghiệm: luật chỉ được kiểm tra lúc bên nhận chấp nhận. Trưởng nhóm vẫn gửi được yêu cầu khi một thành viên
-- đang bận, doanh nghiệp bấm Chấp nhận mới gặp "Sinh viên X đang tham gia một kết nối khác" và không tự xử lý được.
--
-- Sửa:
--   1. app.busy_students(team, student, except): thành viên đang hoạt động của nhóm (hoặc chính sinh viên) đang là
--      thành viên của một kết nối in_progress khác.
--   2. Trigger trg_cr_busy_check (BEFORE INSERT, chạy sau trg_cr_before_insert theo thứ tự tên nên team_id /
--      applicant_id đã được điền): sinh viên / trưởng nhóm gửi yêu cầu (team_to_company) thì chặn ngay nếu có người
--      đang bận. Lời mời của doanh nghiệp (company_to_team) không chặn lúc gửi: bên sinh viên thấy cảnh báo khi phản hồi.
--   3. RPC list_busy_members(p_connection | p_team | không tham số = chính mình): giao diện cảnh báo trước khi gửi và
--      khóa nút Chấp nhận / Đồng ý. Chỉ trả tên người đang bận, không trả kết nối họ đang làm.
-- =====================================================================================

create or replace function app.busy_students(p_team uuid, p_student uuid, p_except uuid default null)
returns table (profile_id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name
    from public."Profile" p
   where (p.id = p_student
          or (p_team is not null and exists (
                select 1 from public."TeamMember" tm
                 where tm.team_id = p_team and tm.profile_id = p.id and tm.membership_status = 'active')))
     and exists (
           select 1 from public."ConnectionParticipant" cp
             join public."ConnectionRequest" cr on cr.id = cp.connection_id
            where cp.profile_id = p.id and cp.participant_role = 'member'
              and cr.status = 'in_progress' and cr.id is distinct from p_except)
   order by p.full_name $$;
revoke all on function app.busy_students(uuid, uuid, uuid) from public, anon, authenticated;

create or replace function app.tg_cr_busy_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if app.is_system() or new.direction is distinct from 'team_to_company' then return new; end if;
  select b.full_name into v_name from app.busy_students(new.team_id, new.applicant_id) b limit 1;
  if found then
    if new.applicant_type = 'team' then
      raise exception 'Thành viên % đang tham gia một kết nối khác. Nhóm chỉ gửi được yêu cầu khi mọi thành viên không còn kết nối đang thực hiện', v_name
        using errcode = 'check_violation';
    end if;
    raise exception 'Bạn đang tham gia một kết nối khác. Hãy hoàn thành kết nối đó trước khi gửi yêu cầu mới'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke all on function app.tg_cr_busy_check() from public, anon, authenticated;

drop trigger if exists trg_cr_busy_check on public."ConnectionRequest";
create trigger trg_cr_busy_check before insert on public."ConnectionRequest"
  for each row execute function app.tg_cr_busy_check();

create or replace function public.list_busy_members(p_connection uuid default null, p_team uuid default null)
returns table (profile_id uuid, full_name text)
language plpgsql stable security definer set search_path = public as $$
declare v_team uuid; v_student uuid;
begin
  if auth.uid() is null then
    raise exception 'Vui lòng đăng nhập' using errcode = 'insufficient_privilege';
  end if;
  if p_connection is not null then
    if not (app.is_staff() or app.is_connection_party(p_connection)) then
      raise exception 'Bạn không có quyền xem kết nối này' using errcode = 'insufficient_privilege';
    end if;
    select cr.team_id, cr.applicant_id into v_team, v_student
      from public."ConnectionRequest" cr where cr.id = p_connection;
    return query select b.profile_id, b.full_name from app.busy_students(v_team, v_student, p_connection) b;
  elsif p_team is not null then
    if not app.is_team_member(p_team) then
      raise exception 'Bạn không thuộc nhóm này' using errcode = 'insufficient_privilege';
    end if;
    return query select b.profile_id, b.full_name from app.busy_students(p_team, null) b;
  else
    return query select b.profile_id, b.full_name from app.busy_students(null, auth.uid()) b;
  end if;
end $$;
revoke all on function public.list_busy_members(uuid, uuid) from public, anon;
grant execute on function public.list_busy_members(uuid, uuid) to authenticated;
