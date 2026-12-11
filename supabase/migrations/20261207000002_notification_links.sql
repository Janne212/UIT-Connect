-- =====================================================================================
-- UIT CONNECT — giai đoạn 2, bước 2: thông báo theo route frontend (FLAW B-02, L-21)
--
-- Lỗi đã có: các trigger của 20261130000002 ghi link_path '/posts/<id>', '/connections/<id>', '/teams/<id>'
--   nhưng frontend không có các route này (bấm thông báo ra 404); nhóm thông báo tên 'team' (frontend: 'group');
--   'problem_deadline_approaching' bị xếp vào nhóm 'connection' (frontend: 'system').
-- Sửa:
--   1. app.notification_link(): tính đường dẫn từ loại thông báo + id đi kèm, kèm tham số nhảy thẳng tới chỗ
--      thay đổi (L-21: ?open=, &tab=, ?highlight=). app.notify() luôn dùng hàm này, bỏ qua p_link của trigger
--      (trừ thông báo 'system' không gắn đối tượng). Một chỗ sửa thay cho 6 trigger.
--   2. app.notify() nhận thêm p_payload (vd số sao khi hoàn thành kết nối, L-05). Đổi danh sách tham số nên
--      phải DROP hàm cũ (CREATE OR REPLACE với tham số mới sẽ tạo hàm trùng tên và gây lỗi "not unique").
--   3. app.notification_category(): team_* -> 'group'; problem_deadline_approaching -> 'system'; tính lại cột
--      sinh Notification.category bằng ALTER COLUMN ... SET EXPRESSION (PostgreSQL 17).
--   4. Cập nhật link_path của thông báo đã có.
--   5. L-21: thêm bảng Notification vào publication supabase_realtime (Realtime vẫn áp RLS notif_read).
-- =====================================================================================

-- ---------------------------------------------------------------- 1. ĐƯỜNG DẪN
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
    when p_type = 'review_approved' then
      return case when p_post is null then null
                  when v_post_type = 'business_problem' then '/problems/' || p_post
                  else '/products/' || p_post end;
    when p_type in ('review_rejected', 'review_expired') then
      return case when v_post_type = 'business_problem' then '/manage/company-posts' else '/manage/student-posts' end
             || case when p_post is not null then '?highlight=' || p_post else '' end;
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

-- ---------------------------------------------------------------- 2. app.notify (thêm payload)
drop function if exists app.notify(uuid, public."NotificationType", text, text, text, uuid, uuid, uuid, text);

create or replace function app.notify(
  p_recipient uuid, p_type public."NotificationType", p_title text, p_body text default null,
  p_link text default null, p_conn uuid default null, p_post uuid default null,
  p_team uuid default null, p_dedupe text default null, p_payload jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_recipient is null then return; end if;
  insert into public."Notification"(recipient_id, type, title, body, link_path, connection_id, post_id, team_id,
                                    dedupe_key, payload, email_status)
  values (p_recipient, p_type, p_title, p_body, app.notification_link(p_type, p_conn, p_post, p_team, p_link),
          p_conn, p_post, p_team, p_dedupe, coalesce(p_payload, '{}'::jsonb),
          case when p_type in ('team_invitation_accepted', 'team_member_joined', 'system')
               then 'not_required' else 'pending' end::public."EmailStatus")
  on conflict do nothing;
end $$;

-- ---------------------------------------------------------------- 3. NHÓM THÔNG BÁO
create or replace function app.notification_category(t public."NotificationType")
returns public."NotificationCategory"
language sql immutable parallel safe
as $$ select (case
        when t::text like 'review\_%'     then 'review'
        when t::text like 'connection\_%' then 'connection'
        when t::text like 'team\_%'       then 'group'
        else 'system' end)::public."NotificationCategory" $$;

-- cột sinh lưu sẵn giá trị cũ: tính lại theo hàm mới (viết lại bảng)
alter table public."Notification" alter column category set expression as (app.notification_category(type));

-- ---------------------------------------------------------------- 4. THÔNG BÁO ĐÃ CÓ
update public."Notification" n
   set link_path = app.notification_link(n.type, n.connection_id, n.post_id, n.team_id, n.link_path)
 where n.type <> 'system';

-- ---------------------------------------------------------------- 5. REALTIME (L-21)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'Notification') then
    alter publication supabase_realtime add table public."Notification";
  end if;
end $$;
