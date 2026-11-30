-- =====================================================================================
-- UIT CONNECT v1.1 — Storage (tệp bài đăng + tệp kết nối) và cron quét hết hạn / nhắc việc
-- Đường dẫn: post-attachments/{postId}/{uuid}-{tên}, connection-attachments/{connectionId}/{uuid}-{tên}
-- Giới hạn dung lượng/MIME của bucket khớp SystemSetting (trigger Attachment kiểm lại lần nữa).
-- =====================================================================================

-- ---------------------------------------------------------------- 1. BUCKET (private)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select 'post-attachments', 'post-attachments', false,
       app.setting_int('post_attachment_max_mb', 10)::bigint * 1024 * 1024,
       array(select jsonb_array_elements_text(s.value) from public."SystemSetting" s where s.setting_key = 'attachment_allowed_mime')
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select 'connection-attachments', 'connection-attachments', false,
       app.setting_int('connection_attachment_max_mb', 20)::bigint * 1024 * 1024,
       array(select jsonb_array_elements_text(s.value) from public."SystemSetting" s where s.setting_key = 'attachment_allowed_mime')
on conflict (id) do nothing;

-- Thư mục đầu tiên của đường dẫn là id bài đăng / id kết nối
drop policy if exists post_files_read on storage.objects;
drop policy if exists post_files_write on storage.objects;
drop policy if exists conn_files_read on storage.objects;
drop policy if exists conn_files_write on storage.objects;
drop policy if exists files_delete_own on storage.objects;

create policy post_files_read on storage.objects for select to authenticated
  using (bucket_id = 'post-attachments' and (
           app.can_manage_post(((storage.foldername(name))[1])::uuid) or app.is_staff()
        or exists (select 1 from public."Attachment" a
                    where a.storage_path = name and a.is_public and app.is_post_public(a.post_id))));
create policy post_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'post-attachments' and app.can_manage_post(((storage.foldername(name))[1])::uuid));

create policy conn_files_read on storage.objects for select to authenticated
  using (bucket_id = 'connection-attachments'
         and (app.is_connection_party(((storage.foldername(name))[1])::uuid) or app.is_staff()));
create policy conn_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'connection-attachments' and app.is_connection_party(((storage.foldername(name))[1])::uuid));

create policy files_delete_own on storage.objects for delete to authenticated
  using (bucket_id in ('post-attachments','connection-attachments') and owner_id = (select auth.uid())::text);

-- ---------------------------------------------------------------- 2. QUÉT HẾT HẠN / NHẮC VIỆC (chạy mỗi 10 phút)
create or replace function app.fn_expire_overdue() returns void
language plpgsql security definer set search_path = ''
as $$
declare r record;
begin
  -- a) lần gửi duyệt quá hạn -> expired (trigger đồng bộ Post.review_status)
  for r in
    update public."PostReview" pr set status = 'expired', decided_at = now()
     where pr.status = 'pending_review' and pr.expires_at < now()
    returning pr.post_id
  loop
    insert into public."Notification" (recipient_id, type, title, body, link_path, post_id)
    select po.created_by, 'review_expired', 'Bài đăng hết hạn duyệt',
           '“' || po.title || '” chưa được duyệt kịp hạn. Bạn có thể gửi lại.',
           case when po.post_type = 'business_problem' then '/problems/' else '/portfolio/' end || po.id, po.id
      from public."Post" po where po.id = r.post_id;
  end loop;

  -- b) yêu cầu kết nối quá hạn phản hồi -> expired, báo bên gửi
  for r in
    update public."ConnectionRequest" cr set status = 'expired'
     where cr.status = 'pending' and cr.expires_at < now()
    returning cr.id, cr.requested_by
  loop
    insert into public."Notification" (recipient_id, type, title, link_path, connection_id)
    values (r.requested_by, 'connection_expired', 'Yêu cầu kết nối đã hết hạn phản hồi', '/connections/' || r.id, r.id);
  end loop;

  -- c) lời mời vào nhóm quá hạn -> expired
  update public."TeamMember" set membership_status = 'expired'
   where membership_status = 'invited' and expires_at < now();

  -- d) nhắc doanh nghiệp khi kết nối quá hạn hoàn thành dự kiến (mỗi reminder_interval_days ngày)
  for r in
    update public."ConnectionRequest" cr set reminder_sent_at = now()
     where cr.status = 'in_progress' and cr.expected_end_at < now()
       and (cr.reminder_sent_at is null
            or cr.reminder_sent_at < now() - make_interval(days => app.setting_int('reminder_interval_days', 7)))
    returning cr.id, cr.problem_id
  loop
    insert into public."Notification" (recipient_id, type, title, body, link_path, connection_id)
    select c.owner_id, 'connection_overdue_reminder', 'Kết nối đã quá thời hạn dự kiến',
           'Hãy cập nhật tiến độ, gia hạn hoặc kết thúc kết nối.', '/connections/' || r.id, r.id
      from public."BusinessProblem" b join public."Company" c on c.id = b.company_id where b.id = r.problem_id;
  end loop;

  -- e) bài toán còn mở sắp tới "Thời hạn" (3 ngày) -> báo doanh nghiệp, mỗi bài một lần
  insert into public."Notification" (recipient_id, type, title, body, link_path, post_id, dedupe_key)
  select c.owner_id, 'problem_deadline_approaching', 'Bài toán sắp tới thời hạn',
         '“' || po.title || '” còn ' || (b.deadline_on - (now() at time zone 'Asia/Ho_Chi_Minh')::date) || ' ngày.',
         '/problems/' || po.id, po.id, 'deadline_' || po.id
    from public."BusinessProblem" b
    join public."Post" po on po.id = b.id
    join public."Company" c on c.id = b.company_id
   where b.solve_status = 'open' and po.review_status = 'approved' and po.deleted_at is null
     and b.deadline_on between (now() at time zone 'Asia/Ho_Chi_Minh')::date
                           and (now() at time zone 'Asia/Ho_Chi_Minh')::date + 3
  on conflict (recipient_id, type, dedupe_key) where dedupe_key is not null do nothing;
end $$;

revoke execute on function app.fn_expire_overdue() from public, anon, authenticated;

-- Lịch chạy: cần bật extension pg_cron (Database -> Extensions) TRƯỚC khi chạy migration này
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'uitconnect_expire_overdue';
    perform cron.schedule('uitconnect_expire_overdue', '*/10 * * * *', 'select app.fn_expire_overdue()');
  else
    raise notice 'pg_cron chưa bật: hãy bật rồi chạy lại khối lịch ở cuối tệp này';
  end if;
end $$;
