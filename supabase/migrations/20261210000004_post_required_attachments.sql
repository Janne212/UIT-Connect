-- =====================================================================================
-- UIT CONNECT — trường bắt buộc của bài đăng (L-28), hạn mức tệp đính kèm theo frontend (L-11).
-- Quyết định của nhóm ngày 10/12/2026 (docs/TRANG-THAI.md mục 20).
--
-- L-28  Trước: form frontend bắt buộc Lĩnh vực, Công nghệ / Kỹ năng (>= 1), Kết quả nổi bật (sản phẩm), Quyền lợi và
--       Kết quả mong đợi (bài toán) nhưng database không kiểm tra.
--       Nay: mỗi lần gửi duyệt (tạo bài, sửa bài đã duyệt / đang ẩn, gửi duyệt lại = thêm lượt PostReview 'pending')
--       kiểm tra bài đủ các mục trên. Kiểm tra lúc KẾT THÚC giao dịch (constraint trigger deferrable) vì RPC tạo bài
--       ghi nhãn / mục nội dung sau khi trigger của "Post" tạo lượt duyệt. Sửa bài đang chờ duyệt (không tạo lượt mới):
--       update_post kiểm tra ngay sau khi ghi.
-- L-11  Trước: database cho 7 loại tệp ở cả bài đăng lẫn kết nối; ô chọn tệp của form đăng bài chỉ nhận JPG, PNG, PDF
--       tối đa 10 MB. Nay tệp bài đăng theo frontend: JPG, PNG, PDF, tối đa 10 MB (SystemSetting mới
--       post_attachment_allowed_mime, trigger "Attachment", bucket post-attachments). Tệp kết nối giữ nguyên
--       (attachment_allowed_mime, 20 MB) vì form đề xuất kết nối (C-05, migration 20261210000001) nhận PDF, DOCX, PPTX
--       tối đa 20 MB.
-- =====================================================================================

-- ---------------------------------------------------------------- 1. TRƯỜNG BẮT BUỘC (L-28)
-- Các mục còn thiếu của bài (mảng rỗng = đủ). Nhãn công nghệ / kỹ năng gồm cả kỹ năng và ngôn ngữ lập trình
-- (app.replace_post_children ghi tag_names.techs vào 3 nhóm này).
create or replace function app.post_missing_fields(p_post uuid) returns text[]
language sql stable security definer set search_path = public as $$
  select array_remove(array[
    case when not exists (select 1 from public."PostTag" pt join public."Tag" t on t.id = pt.tag_id
                           where pt.post_id = p.id and t.tag_kind = 'field')
         then 'lĩnh vực' end,
    case when not exists (select 1 from public."PostTag" pt join public."Tag" t on t.id = pt.tag_id
                           where pt.post_id = p.id and t.tag_kind in ('technology', 'skill', 'programming_language'))
         then case when p.post_type = 'business_problem' then 'kỹ năng mong muốn' else 'công nghệ sử dụng' end end,
    case when p.post_type <> 'business_problem'
          and not exists (select 1 from public."PostContentItem" c where c.post_id = p.id and c.content_kind = 'highlight')
         then 'kết quả nổi bật' end,
    case when p.post_type = 'business_problem'
          and not exists (select 1 from public."PostContentItem" c where c.post_id = p.id and c.content_kind = 'benefit')
         then 'quyền lợi' end,
    case when p.post_type = 'business_problem'
          and not exists (select 1 from public."PostContentItem" c where c.post_id = p.id and c.content_kind = 'deliverable')
         then 'kết quả mong đợi' end
  ], null)
  from public."Post" p where p.id = p_post $$;

create or replace function app.assert_post_complete(p_post uuid) returns void
language plpgsql stable security definer set search_path = public as $$
declare v_missing text[] := app.post_missing_fields(p_post);
begin
  if coalesce(array_length(v_missing, 1), 0) > 0 then
    raise exception 'Bài đăng còn thiếu: %', array_to_string(v_missing, ', ') using errcode = 'check_violation';
  end if;
end $$;

-- Đọc lại trạng thái hiện tại của lượt duyệt: giảng viên gỡ duyệt / duyệt lại (T-01) mở lượt 'pending' rồi chốt ngay
-- trong cùng giao dịch, lượt đó không phải người đăng gửi duyệt nên không kiểm tra.
create or replace function app.tg_review_require_content() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public."PostReview" r where r.id = new.id and r.status = 'pending' and not r.staff_initiated)
     and exists (select 1 from public."Post" p where p.id = new.post_id and p.deleted_at is null) then
    perform app.assert_post_complete(new.post_id);
  end if;
  return null;
end $$;

drop trigger if exists trg_review_require_content on public."PostReview";
create constraint trigger trg_review_require_content after insert on public."PostReview"
  deferrable initially deferred
  for each row execute function app.tg_review_require_content();

-- Thay bản của 20261207000004: thêm kiểm tra trường bắt buộc sau khi ghi (bài đang chờ duyệt không tạo lượt mới).
create or replace function public.update_post(p_post uuid, p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare v_type public."PostType"; v_last public."PostReviewStatus";
begin
  update public."Post" set title = p ->> 'title', summary = p ->> 'summary', description = p ->> 'description'
   where id = p_post and deleted_at is null
  returning post_type into v_type;
  if v_type is null then raise exception 'Không tìm thấy bài đăng hoặc bạn không có quyền sửa' using errcode = 'P0002'; end if;
  if v_type = 'business_problem' then
    update public."BusinessProblem"
       set collaboration_type = (p ->> 'collaboration_type')::public."CollaborationType",
           deadline_on = (p ->> 'deadline_on')::date,
           team_size_min = coalesce(nullif(p ->> 'team_size_min', '')::smallint, 3),
           team_size_max = coalesce(nullif(p ->> 'team_size_max', '')::smallint, 5),
           funding_amount_vnd = nullif(p ->> 'funding_amount_vnd', '')::bigint,
           estimated_duration_days = nullif(p ->> 'estimated_duration_days', '')::integer,
           extra = coalesce(p -> 'extra', '{}'::jsonb)
     where id = p_post;
  else
    update public."PortfolioItem"
       set project_form = nullif(p ->> 'project_form', '')::public."ProjectForm",
           cover_image_url = nullif(p ->> 'cover_image_url', ''),
           started_on = nullif(p ->> 'started_on', '')::date, finished_on = nullif(p ->> 'finished_on', '')::date,
           paper_application = nullif(p ->> 'paper_application', ''), advisor_id = nullif(p ->> 'advisor_id', '')::uuid,
           links = coalesce(p -> 'links', '[]'::jsonb)
     where id = p_post;
  end if;
  perform app.replace_post_children(p_post, p);
  -- L-28: bài sau khi sửa phải đủ các trường bắt buộc
  perform app.assert_post_complete(p_post);

  select status into v_last from public."PostReview" where post_id = p_post order by submission_no desc limit 1;
  if v_last = 'approved' then
    update public."Post" set hidden_at = null where id = p_post and hidden_at is not null;
    perform app.reopen_review_after_edit(p_post);
  elsif v_last in ('rejected', 'expired') and coalesce((p ->> 'resubmit')::boolean, false) then
    insert into public."PostReview"(post_id, submission_no, submitted_by) values (p_post, 1, auth.uid());
  end if;
end $$;

-- ---------------------------------------------------------------- 2. HẠN MỨC TỆP BÀI ĐĂNG THEO FRONTEND (L-11)
insert into public."SystemSetting" (setting_key, value, description) values
  ('post_attachment_allowed_mime', '["application/pdf","image/jpeg","image/png"]',
   'MIME được phép cho tệp đính kèm bài đăng; khớp allowed_mime_types của bucket post-attachments. L-11: theo ô chọn tệp của form đăng bài (JPG, PNG, PDF)')
on conflict (setting_key) do nothing;
update public."SystemSetting"
   set description = 'MIME được phép cho tệp đính kèm kết nối; khớp allowed_mime_types của bucket connection-attachments (tệp bài đăng: post_attachment_allowed_mime)',
       updated_at = now()
 where setting_key = 'attachment_allowed_mime';

-- Bản mới nhất của trigger (trước: 20261130000002): tệp bài đăng kiểm tra theo post_attachment_allowed_mime
create or replace function app.tg_attachment_before() returns trigger language plpgsql as $$
declare v_mb integer;
begin
  if new.mime_type is not null and not coalesce(
       app.setting_json(case when new.post_id is not null then 'post_attachment_allowed_mime' else 'attachment_allowed_mime' end)
         ? new.mime_type, false) then
    raise exception 'Định dạng tệp % không được phép', new.mime_type using errcode = 'check_violation'; end if;
  v_mb := app.setting_int(case when new.post_id is not null then 'post_attachment_max_mb' else 'connection_attachment_max_mb' end, 10);
  if new.size_bytes is not null and new.size_bytes > v_mb::bigint * 1024 * 1024 then
    raise exception 'Tệp vượt quá % MB', v_mb using errcode = 'check_violation'; end if;
  if not app.is_system() then new.uploaded_by := auth.uid(); end if;
  return new;
end $$;

update storage.buckets
   set file_size_limit = app.setting_int('post_attachment_max_mb', 10)::bigint * 1024 * 1024,
       allowed_mime_types = array(select jsonb_array_elements_text(s.value) from public."SystemSetting" s
                                   where s.setting_key = 'post_attachment_allowed_mime')
 where id = 'post-attachments';
