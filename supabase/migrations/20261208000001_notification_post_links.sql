-- =====================================================================================
-- UIT CONNECT — góp ý giao diện 08/12/2026 (FLAW U-02): mở thông báo kết quả duyệt -> trang chi tiết bài
--
-- Trước: bị từ chối / bị gỡ duyệt / quá hạn duyệt -> /manage/...?highlight=<id> (trang quản lý chưa đọc tham số).
-- Nay: mọi kết quả duyệt gửi chủ bài (duyệt, từ chối, gỡ duyệt, quá hạn duyệt) -> /problems/<id> hoặc /products/<id>.
--   Trang chi tiết cho chủ bài xem cả bài chưa công khai, kèm dải trạng thái và lý do từ chối (post-status-banner).
--   Không còn dòng Post (bài đã xóa hẳn) -> giữ đường dẫn truyền vào (p_fallback).
-- Các loại thông báo khác giữ nguyên như 20261207000002.
-- =====================================================================================

create or replace function app.notification_link(
  p_type public."NotificationType", p_conn uuid, p_post uuid, p_team uuid, p_fallback text default null)
returns text
language plpgsql stable security definer set search_path = public as $$
declare v_post_type public."PostType";
begin
  if p_post is not null then
    select post_type into v_post_type from public."Post" where id = p_post;
  end if;
  case
    when p_type in ('review_approved', 'review_rejected', 'review_expired') then
      return case when v_post_type is null then p_fallback
                  when v_post_type = 'business_problem' then '/problems/' || p_post
                  else '/products/' || p_post end;
    when p_type in ('review_submitted', 'review_resubmitted') then
      return '/review' || case when p_post is not null then '?highlight=' || p_post else '' end;
    when p_type = 'problem_deadline_approaching' then
      return case when p_post is not null then '/problems/' || p_post else '/manage/company-posts' end;
    when p_type::text like 'connection\_%' then
      return '/connections' || case when p_conn is null then '' else '?open=' || p_conn ||
        case
          when p_type in ('connection_progress', 'connection_proposal_approved', 'connection_execution_done',
                          'connection_overdue_reminder', 'connection_accepted') then '&tab=progress'
          when p_type in ('connection_cancelled', 'connection_rejected', 'connection_proposal_rejected',
                          'connection_updated', 'connection_completed') then '&tab=description'
          else '' end
      end;
    when p_type = 'team_invitation_received' then
      return '/groups?tab=invites';
    when p_type::text like 'team\_%' then
      return '/groups' || case when p_team is not null then '?open=' || p_team else '' end;
    else
      return p_fallback;
  end case;
end $$;

-- Thông báo kết quả duyệt đã có: tính lại đường dẫn theo quy tắc mới
update public."Notification" n
   set link_path = app.notification_link(n.type, n.connection_id, n.post_id, n.team_id, n.link_path)
 where n.type in ('review_approved', 'review_rejected', 'review_expired') and n.post_id is not null;
