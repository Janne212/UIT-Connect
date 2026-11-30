-- =====================================================================================
-- UIT CONNECT — sửa lỗi NULL trong app.tg_cr_before_update (schema_v1_1_logic.sql)
-- Lỗi: với kết nối theo NHÓM, applicant_id IS NULL nên biểu thức
--        new.applicant_id = v_uid or (... is_team_leader ...)
--      cho ra NULL (không phải false) khi người gọi không phải trưởng nhóm. Khi đó
--        "if not v_sys and not v_receiver" / "not (v_company or v_team)"  đều là NULL -> KHÔNG raise,
--      nên MỌI thành viên nhóm (không chỉ trưởng nhóm) chấp nhận được lời mời của doanh nghiệp
--      và hủy được kết nối đang thực hiện — trái với chú thích "bên nhận: trưởng nhóm / cá nhân".
-- Sửa: coalesce(..., false). Phần còn lại của hàm giữ NGUYÊN VĂN như trong schema_v1_1_logic.sql.
-- =====================================================================================

create or replace function app.tg_cr_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_sys boolean := app.is_system(); v_owner uuid; v_est integer;
  v_company boolean; v_team boolean; v_receiver boolean;
begin
  if (new.problem_id, new.applicant_type, new.team_id, new.applicant_id, new.direction, new.requested_by)
     is distinct from (old.problem_id, old.applicant_type, old.team_id, old.applicant_id, old.direction, old.requested_by) then
    raise exception 'Không được đổi đối tượng của yêu cầu kết nối' using errcode = 'check_violation'; end if;

  if new.status = old.status then
    if not v_sys and (new.responded_at, new.responded_by, new.started_at, new.expected_end_at, new.ended_at, new.expires_at)
       is distinct from (old.responded_at, old.responded_by, old.started_at, old.expected_end_at, old.ended_at, old.expires_at) then
      raise exception 'Các mốc thời gian của vòng đời do hệ thống quản lý' using errcode = 'insufficient_privilege'; end if;
    return new;
  end if;

  select c.owner_id, bp.estimated_duration_days into v_owner, v_est
    from public."BusinessProblem" bp join public."Company" c on c.id = bp.company_id where bp.id = new.problem_id;
  v_company  := v_uid is not null and v_uid = v_owner;
  v_team     := v_uid is not null and (coalesce(new.applicant_id = v_uid, false) or (new.team_id is not null and app.is_team_leader(new.team_id, v_uid)));
  v_receiver := case when new.direction = 'team_to_company' then v_company else v_team end;

  if old.status = 'pending' then
    if new.status = 'in_progress' then
      if not v_sys and not v_receiver then raise exception 'Chỉ bên nhận yêu cầu mới được chấp nhận' using errcode = 'insufficient_privilege'; end if;
      new.responded_by := v_uid; new.responded_at := now(); new.started_at := now();
      new.expected_end_at := coalesce(new.expected_end_at,
        now() + make_interval(days => coalesce(v_est, app.setting_int('default_project_days', 70))));
    elsif new.status = 'rejected' then
      if not v_sys and not v_receiver then raise exception 'Chỉ bên nhận yêu cầu mới được từ chối' using errcode = 'insufficient_privilege'; end if;
      new.responded_by := v_uid; new.responded_at := now();
    elsif new.status = 'expired' then
      if not v_sys then raise exception 'Trạng thái expired do hệ thống đặt' using errcode = 'insufficient_privilege'; end if;
    elsif new.status = 'withdrawn' then
      if not v_sys and v_uid is distinct from new.requested_by then
        raise exception 'Chỉ người gửi mới được rút yêu cầu' using errcode = 'insufficient_privilege'; end if;
      new.ended_at := now();
    else
      raise exception 'Không thể chuyển pending -> %', new.status using errcode = 'check_violation';
    end if;
  elsif old.status = 'in_progress' then
    if new.status = 'completed' then
      if not v_sys and not v_company then raise exception 'Chỉ doanh nghiệp được hoàn thành kết nối' using errcode = 'insufficient_privilege'; end if;
      if not exists (select 1 from public."ConnectionMilestone" where connection_id = new.id)
         or exists (select 1 from public."ConnectionMilestone" where connection_id = new.id and status <> 'completed') then
        raise exception 'Cần hoàn tất mọi mốc tiến độ trước khi hoàn thành kết nối' using errcode = 'check_violation'; end if;
      new.ended_at := now();
    elsif new.status = 'cancelled' then
      if not v_sys and not (v_company or v_team) then raise exception 'Không có quyền hủy kết nối' using errcode = 'insufficient_privilege'; end if;
      new.ended_at := now();
    else
      raise exception 'Không thể chuyển in_progress -> %', new.status using errcode = 'check_violation';
    end if;
  else
    raise exception 'Kết nối đã ở trạng thái cuối (%), không thể đổi', old.status using errcode = 'check_violation';
  end if;

  if new.status = 'rejected' and new.reason_option_id is not null and not exists (
       select 1 from public."ReasonOption" where id = new.reason_option_id and reason_context = 'connection_rejection') then
    raise exception 'Lý do không thuộc nhóm từ chối kết nối' using errcode = 'check_violation'; end if;
  if new.status = 'cancelled' and new.reason_option_id is not null and not exists (
       select 1 from public."ReasonOption" where id = new.reason_option_id and reason_context = 'connection_cancellation') then
    raise exception 'Lý do không thuộc nhóm hủy kết nối' using errcode = 'check_violation'; end if;
  return new;
end $$;
