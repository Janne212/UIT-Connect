-- =====================================================================================
-- UIT CONNECT — giai đoạn 2, bước 6: quét yêu cầu kết nối có dấu hiệu spam (FLAW B-08, L-20)
--
-- Không còn giới hạn số đề xuất đang chờ (đã bỏ khỏi tg_cr_before_insert ở 20261207000005). Thay vào đó:
--  * SystemSetting spam_window_minutes / spam_max_requests: một người gửi từ N yêu cầu trở lên trong một khoảng
--    M phút bất kỳ (cửa sổ trượt theo created_at) là có dấu hiệu spam. Mặc định 5 yêu cầu / 10 phút (giá trị ví dụ
--    trong FLAW; nhóm chốt lại thì chỉ sửa SystemSetting).
--  * Bảng SpamReport: mỗi đợt gửi dồn dập của một người = một báo cáo; quét lại không tạo trùng (đợt chồng lên
--    báo cáo đang mở thì cập nhật báo cáo đó).
--  * app.scan_connection_spam(): chạy bằng pg_cron mỗi 5 phút; báo cáo mới -> thông báo 'system' cho admin.
--  * RPC cho giảng viên / admin: scan_connection_spam() (quét ngay), list_spam_reports(p_status),
--    resolve_spam_report(p_id, p_status, p_note).
--  * Xác nhận spam (mục "cần chốt" của B-08): tạm thời chỉ CẢNH BÁO người gửi bằng thông báo hệ thống; không tự rút
--    yêu cầu, không khóa tài khoản.
-- =====================================================================================

insert into public."SystemSetting" (setting_key, value, description) values
  ('spam_window_minutes', '10', 'Độ dài cửa sổ thời gian (phút) khi quét yêu cầu kết nối có dấu hiệu spam'),
  ('spam_max_requests',   '5',  'Số yêu cầu kết nối của một người trong một cửa sổ để bị coi là có dấu hiệu spam')
on conflict (setting_key) do nothing;
delete from public."SystemSetting" where setting_key = 'max_pending_applications';

create table if not exists public."SpamReport" (
  id            uuid primary key default gen_random_uuid(),
  sender_id     uuid not null references public."Profile"(id) on delete cascade,
  window_start  timestamptz not null,                 -- yêu cầu đầu tiên của đợt
  window_end    timestamptz not null,                 -- yêu cầu cuối cùng của đợt
  request_count integer not null check (request_count > 0),
  request_ids   uuid[] not null,
  status        public."SpamReportStatus" not null default 'open',
  handled_by    uuid references public."Profile"(id) on delete set null,
  handled_at    timestamptz,
  note          text check (char_length(note) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint ck_spam_window  check (window_end >= window_start),
  constraint ck_spam_handled check ((status = 'open') = (handled_at is null))
);
create index if not exists ix_spam_status on public."SpamReport" (status, created_at desc);
create index if not exists ix_spam_sender on public."SpamReport" (sender_id, window_start);

alter table public."SpamReport" enable row level security;
revoke all on public."SpamReport" from anon;
revoke insert, update, delete, truncate on public."SpamReport" from authenticated;
grant select on public."SpamReport" to authenticated;
drop policy if exists spam_read on public."SpamReport";
create policy spam_read on public."SpamReport" for select to authenticated using ((select app.is_staff()));

-- ---------------------------------------------------------------- QUÉT
create or replace function app.scan_connection_spam() returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_window interval := make_interval(mins => app.setting_int('spam_window_minutes', 10));
  v_max integer := app.setting_int('spam_max_requests', 5);
  v_since timestamptz := now() - interval '2 days';   -- cron chạy 5 phút / lần: 2 ngày là đủ bao các đợt mới
  b record; a record; v_ids uuid[]; v_cnt integer; v_report uuid; v_name text; n integer := 0;
begin
  for b in
    with recent as (
      select id, requested_by, created_at from public."ConnectionRequest" where created_at >= v_since
    ), hits as (           -- cửa sổ [t, t + window) bắt đầu tại mỗi yêu cầu có >= v_max yêu cầu
      select x.requested_by, x.created_at as win_start, max(y.created_at) as win_last
        from recent x join recent y on y.requested_by = x.requested_by
                                   and y.created_at >= x.created_at and y.created_at < x.created_at + v_window
       group by x.requested_by, x.id, x.created_at
      having count(*) >= v_max
    ), ordered as (
      select h.*, max(win_last) over (partition by requested_by order by win_start
                                      rows between unbounded preceding and 1 preceding) as prev_last
        from hits h
    ), grouped as (        -- gộp các cửa sổ chồng nhau thành một đợt
      select requested_by, win_start, win_last,
             sum(case when prev_last is not null and win_start <= prev_last then 0 else 1 end)
               over (partition by requested_by order by win_start) as burst
        from ordered
    )
    select requested_by, min(win_start) as burst_start, max(win_last) as burst_end
      from grouped group by requested_by, burst
  loop
    select array_agg(id order by created_at), count(*) into v_ids, v_cnt
      from public."ConnectionRequest"
     where requested_by = b.requested_by and created_at between b.burst_start and b.burst_end;

    select id into v_report from public."SpamReport"
     where sender_id = b.requested_by and window_start <= b.burst_end and window_end >= b.burst_start
     order by created_at limit 1;

    if v_report is null then
      insert into public."SpamReport"(sender_id, window_start, window_end, request_count, request_ids)
      values (b.requested_by, b.burst_start, b.burst_end, v_cnt, v_ids)
      returning id into v_report;
      n := n + 1;
      select full_name into v_name from public."Profile" where id = b.requested_by;
      for a in select id from public."Profile" where role = 'admin' and is_active loop
        perform app.notify(a.id, 'system', 'Yêu cầu kết nối có dấu hiệu spam',
                           coalesce(v_name, 'Một tài khoản') || ' gửi ' || v_cnt || ' yêu cầu kết nối trong khoảng '
                           || to_char(b.burst_start at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') || ' – '
                           || to_char(b.burst_end at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') || '.',
                           '/review?tab=spam&highlight=' || v_report, null, null, null, 'spam_' || v_report);
      end loop;
    else
      -- đợt lớn thêm sau lần quét trước: cập nhật báo cáo còn mở (báo cáo đã xử lý giữ nguyên)
      update public."SpamReport" s
         set window_start = least(s.window_start, b.burst_start), window_end = greatest(s.window_end, b.burst_end),
             request_ids = (select array_agg(distinct u) from unnest(s.request_ids || v_ids) as u),
             request_count = (select count(distinct u) from unnest(s.request_ids || v_ids) as u),
             updated_at = now()
       where s.id = v_report and s.status = 'open';
    end if;
  end loop;
  return n;
end $$;
revoke all on function app.scan_connection_spam() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('uit_scan_connection_spam', '*/5 * * * *', 'select app.scan_connection_spam()');
  end if;
end $$;

-- ---------------------------------------------------------------- RPC CHO GIẢNG VIÊN / ADMIN
create or replace function public.scan_connection_spam() returns integer
language plpgsql security definer set search_path = public as $$
begin
  if not app.is_staff() then
    raise exception 'Chỉ giảng viên hoặc quản trị viên được quét spam' using errcode = 'insufficient_privilege'; end if;
  return app.scan_connection_spam();
end $$;

create or replace function public.list_spam_reports(p_status public."SpamReportStatus" default null)
returns table (id uuid, sender_id uuid, sender_name text, sender_role public."UserRole", window_start timestamptz,
               window_end timestamptz, request_count integer, request_ids uuid[], status public."SpamReportStatus",
               handled_by uuid, handled_by_name text, handled_at timestamptz, note text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not app.is_staff() then
    raise exception 'Chỉ giảng viên hoặc quản trị viên được xem báo cáo spam' using errcode = 'insufficient_privilege'; end if;
  return query
    select s.id, s.sender_id, p.full_name, p.role, s.window_start, s.window_end, s.request_count, s.request_ids,
           s.status, s.handled_by, h.full_name, s.handled_at, s.note, s.created_at
      from public."SpamReport" s
      join public."Profile" p on p.id = s.sender_id
      left join public."Profile" h on h.id = s.handled_by
     where p_status is null or s.status = p_status
     order by s.created_at desc;
end $$;

-- Đánh dấu "Không phải spam" (dismissed) hoặc "Xác nhận spam" (confirmed). Xác nhận -> cảnh báo người gửi.
create or replace function public.resolve_spam_report(p_id uuid, p_status public."SpamReportStatus", p_note text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare v_sender uuid; v_count integer;
begin
  if not app.is_staff() then
    raise exception 'Chỉ giảng viên hoặc quản trị viên được xử lý báo cáo spam' using errcode = 'insufficient_privilege'; end if;
  if p_status not in ('dismissed', 'confirmed') then
    raise exception 'Trạng thái xử lý không hợp lệ' using errcode = 'invalid_parameter_value'; end if;
  update public."SpamReport"
     set status = p_status, handled_by = auth.uid(), handled_at = now(), note = nullif(btrim(p_note), ''), updated_at = now()
   where id = p_id and status = 'open'
  returning sender_id, request_count into v_sender, v_count;
  if v_sender is null then
    raise exception 'Báo cáo không tồn tại hoặc đã được xử lý' using errcode = 'no_data_found'; end if;
  if p_status = 'confirmed' then
    perform app.notify(v_sender, 'system', 'Cảnh báo gửi yêu cầu kết nối hàng loạt',
                       'Bạn đã gửi ' || v_count || ' yêu cầu kết nối trong thời gian ngắn. Hãy chỉ gửi yêu cầu tới bài toán / sản phẩm phù hợp.'
                       || case when nullif(btrim(p_note), '') is not null then ' Ghi chú: ' || btrim(p_note) else '' end,
                       '/connections', null, null, null, 'spam_warning_' || p_id);
  end if;
end $$;

revoke all on function public.scan_connection_spam(), public.list_spam_reports(public."SpamReportStatus"),
                       public.resolve_spam_report(uuid, public."SpamReportStatus", text) from public, anon;
grant execute on function public.scan_connection_spam(), public.list_spam_reports(public."SpamReportStatus"),
                          public.resolve_spam_report(uuid, public."SpamReportStatus", text) to authenticated;
