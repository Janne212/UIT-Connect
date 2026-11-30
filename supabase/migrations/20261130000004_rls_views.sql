-- =====================================================================================
-- UIT CONNECT v1.1 — RLS cho 25 bảng, quyền theo cột, view cho dashboard/bảng theo dõi
-- Nguyên tắc:
--   * anon (khách chưa đăng nhập) không đọc/ghi bảng nào.
--   * Cột "nhạy cảm về trạng thái" (role, is_active, review_status, deleted_at, solve_status…)
--     không cấp quyền UPDATE cho client — chỉ đổi qua RPC SECURITY DEFINER.
--   * Bài đăng, bài toán, kết nối, mốc tiến độ, lời mời vào nhóm: TẠO/ĐỔI TRẠNG THÁI qua RPC.
-- =====================================================================================

-- ---------------------------------------------------------------- 0. QUYỀN NỀN
-- Supabase mặc định cấp ALL trên mọi bảng mới cho anon và authenticated. Thu hồi hết rồi cấp lại
-- đúng phần cần: nếu không, quyền cấp bảng sẽ vô hiệu hóa các GRANT theo cột bên dưới.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant usage on schema public to authenticated;
grant select on all tables in schema public to authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- 1. DANH MỤC (đọc chung, admin ghi)
create policy faculty_read on public."Faculty" for select to authenticated using (true);
create policy faculty_admin on public."Faculty" for all to authenticated using (app.is_admin()) with check (app.is_admin());
grant insert, update, delete on public."Faculty" to authenticated;

create policy setting_read on public."SystemSetting" for select to authenticated using (true);
create policy setting_admin on public."SystemSetting" for update to authenticated using (app.is_admin()) with check (app.is_admin());
grant update (value, description, updated_by) on public."SystemSetting" to authenticated;

create policy reason_read on public."ReasonOption" for select to authenticated using (true);
create policy reason_admin on public."ReasonOption" for all to authenticated using (app.is_admin()) with check (app.is_admin());
grant insert, update, delete on public."ReasonOption" to authenticated;

create policy tag_read on public."Tag" for select to authenticated using (true);
create policy tag_staff on public."Tag" for all to authenticated using (app.is_staff()) with check (app.is_staff());
grant insert, update, delete on public."Tag" to authenticated;

-- ---------------------------------------------------------------- 2. HỒ SƠ
-- Hồ sơ công khai với người đã đăng nhập (contact_email/phone là thông tin công khai theo thiết kế).
-- Email đăng nhập chỉ ở auth.users, client không đọc được.
create policy profile_read on public."Profile" for select to authenticated using (true);
create policy profile_update_own on public."Profile" for update to authenticated
  using (id = (select auth.uid()) and app.my_role() is not null) with check (id = (select auth.uid()));
grant update (full_name, avatar_url, headline, bio, faculty_id, major, cohort, academic_title,
              contact_email, phone, github_url, portfolio_url,
              terms_version_accepted, privacy_version_accepted, consented_at)
  on public."Profile" to authenticated;

create policy profiletag_read on public."ProfileTag" for select to authenticated using (true);
create policy profiletag_own on public."ProfileTag" for all to authenticated
  using (profile_id = (select auth.uid()) and app.my_role() is not null) with check (profile_id = (select auth.uid()));
grant insert, update, delete on public."ProfileTag" to authenticated;

create policy experience_read on public."ProfileExperience" for select to authenticated using (true);
create policy experience_own on public."ProfileExperience" for all to authenticated
  using (profile_id = (select auth.uid()) and app.my_role() is not null) with check (profile_id = (select auth.uid()));
grant insert, update, delete on public."ProfileExperience" to authenticated;

create policy achievement_read on public."ProfileAchievement" for select to authenticated using (true);
create policy achievement_own on public."ProfileAchievement" for all to authenticated
  using (profile_id = (select auth.uid()) and app.my_role() is not null)
  with check (profile_id = (select auth.uid()) and (team_id is null or app.is_team_member(team_id)));
grant insert, delete on public."ProfileAchievement" to authenticated;
grant update (title, description, achieved_year, team_id, sort_order) on public."ProfileAchievement" to authenticated;  -- is_featured: nhân viên chọn

-- ---------------------------------------------------------------- 3. DOANH NGHIỆP
create policy company_read on public."Company" for select to authenticated using (true);
create policy company_insert on public."Company" for insert to authenticated
  with check (owner_id = (select auth.uid()) and app.my_role() = 'company');
create policy company_update on public."Company" for update to authenticated
  using (owner_id = (select auth.uid()) and app.my_role() = 'company') with check (owner_id = (select auth.uid()));
grant insert (owner_id, name, short_description, contact_email, phone, website, description, logo_url, partner_since_year,
              representative_name, representative_title, representative_email, representative_phone, representative_website)
  on public."Company" to authenticated;
grant update (name, short_description, contact_email, phone, website, description, logo_url, partner_since_year,
              representative_name, representative_title, representative_email, representative_phone, representative_website)
  on public."Company" to authenticated;

create policy companytag_read on public."CompanyTag" for select to authenticated using (true);
create policy companytag_own on public."CompanyTag" for all to authenticated
  using (company_id = app.my_company_id()) with check (company_id = app.my_company_id());
grant insert, delete on public."CompanyTag" to authenticated;

-- ---------------------------------------------------------------- 4. NHÓM
create policy team_read on public."StudentTeam" for select to authenticated
  using (deleted_at is null or app.is_team_member(id) or app.is_staff());
create policy team_insert on public."StudentTeam" for insert to authenticated
  with check (created_by = (select auth.uid()) and app.my_role() = 'student');
create policy team_update on public."StudentTeam" for update to authenticated
  using (app.is_team_leader(id) and deleted_at is null) with check (app.is_team_leader(id));
grant insert (name, description, avatar_url, created_by) on public."StudentTeam" to authenticated;
grant update (name, description, avatar_url) on public."StudentTeam" to authenticated;

-- Thành viên đang hoạt động công khai; lời mời/đã rời chỉ người trong nhóm, người được mời và staff thấy.
-- Ghi qua RPC (mời, nhận lời, rời nhóm, chuyển trưởng nhóm).
create policy teammember_read on public."TeamMember" for select to authenticated
  using (membership_status = 'active' or profile_id = (select auth.uid()) or app.is_team_member(team_id) or app.is_staff());

-- ---------------------------------------------------------------- 5. BÀI ĐĂNG
-- Tạo bài + đổi trạng thái duyệt/xóa đi qua RPC; client chỉ sửa nội dung và ẩn/hiện bài của mình.
create policy post_read on public."Post" for select to authenticated
  using ((review_status = 'approved' and hidden_at is null and deleted_at is null)
         or app.can_manage_post(id) or app.is_staff());
create policy post_update on public."Post" for update to authenticated
  using (app.can_manage_post(id) and deleted_at is null) with check (app.can_manage_post(id));
grant update (title, summary, description, hidden_at) on public."Post" to authenticated;

create policy postreview_read on public."PostReview" for select to authenticated
  using (app.can_manage_post(post_id) or app.is_staff());

create policy posttag_read on public."PostTag" for select to authenticated
  using (app.is_post_public(post_id) or app.can_manage_post(post_id) or app.is_staff());
create policy posttag_write on public."PostTag" for all to authenticated
  using (app.can_manage_post(post_id)) with check (app.can_manage_post(post_id));
grant insert, update, delete on public."PostTag" to authenticated;

create policy postcontent_read on public."PostContentItem" for select to authenticated
  using (app.is_post_public(post_id) or app.can_manage_post(post_id) or app.is_staff());
create policy postcontent_write on public."PostContentItem" for all to authenticated
  using (app.can_manage_post(post_id)) with check (app.can_manage_post(post_id));
grant insert, update, delete on public."PostContentItem" to authenticated;

create policy item_read on public."PortfolioItem" for select to authenticated
  using (app.is_post_public(id) or app.can_manage_post(id) or app.is_staff());
create policy item_update on public."PortfolioItem" for update to authenticated
  using (app.can_manage_post(id)) with check (app.can_manage_post(id));
grant update (project_form, cover_image_url, started_on, finished_on, paper_application, advisor_id, links)
  on public."PortfolioItem" to authenticated;

create policy itemmember_read on public."ItemMember" for select to authenticated
  using (app.is_post_public(item_id) or app.can_manage_post(item_id) or app.is_staff());
create policy itemmember_write on public."ItemMember" for all to authenticated
  using (app.can_manage_post(item_id)) with check (app.can_manage_post(item_id));
grant insert, delete on public."ItemMember" to authenticated;

create policy problem_read on public."BusinessProblem" for select to authenticated
  using (app.is_post_public(id) or app.can_manage_post(id) or app.is_staff());
create policy problem_update on public."BusinessProblem" for update to authenticated
  using (app.can_manage_post(id) and solve_status = 'open') with check (app.can_manage_post(id));
grant update (collaboration_type, deadline_on, team_size_min, team_size_max, funding_amount_vnd, estimated_duration_days, extra)
  on public."BusinessProblem" to authenticated;

-- ---------------------------------------------------------------- 6. KẾT NỐI (ghi qua RPC)
create policy cr_read on public."ConnectionRequest" for select to authenticated
  using (app.is_connection_party(id) or app.is_staff());

create policy participant_read on public."ConnectionParticipant" for select to authenticated
  using (app.is_connection_party(connection_id) or app.is_staff());

create policy milestone_read on public."ConnectionMilestone" for select to authenticated
  using (app.is_connection_party(connection_id) or app.is_staff());

-- Đánh giá hai chiều (giai đoạn 2): đọc đánh giá công khai; ghi sẽ mở bằng RPC ở giai đoạn 2
create policy connreview_read on public."ConnectionReview" for select to authenticated
  using (is_public or app.is_connection_party(connection_id) or app.is_staff());

-- ---------------------------------------------------------------- 7. TỆP ĐÍNH KÈM
create policy attachment_read on public."Attachment" for select to authenticated
  using ((post_id is not null and (app.can_manage_post(post_id) or app.is_staff()
                                   or (is_public and app.is_post_public(post_id))))
      or (connection_id is not null and (app.is_connection_party(connection_id) or app.is_staff())));
create policy attachment_insert on public."Attachment" for insert to authenticated
  with check (uploaded_by = (select auth.uid())
              and ((post_id is not null and app.can_manage_post(post_id))
                or (connection_id is not null and app.is_connection_party(connection_id))));
create policy attachment_delete on public."Attachment" for delete to authenticated
  using (uploaded_by = (select auth.uid()));
grant insert (post_id, connection_id, attachment_kind, label, file_name, storage_path, mime_type, size_bytes,
              external_url, is_public, uploaded_by)
  on public."Attachment" to authenticated;
grant delete on public."Attachment" to authenticated;

-- ---------------------------------------------------------------- 8. THÔNG BÁO
create policy notif_read on public."Notification" for select to authenticated
  using (recipient_id = (select auth.uid()));
create policy notif_mark_read on public."Notification" for update to authenticated
  using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));
grant update (read_at) on public."Notification" to authenticated;

-- ---------------------------------------------------------------- 9. VIEW (security_invoker: RLS của người xem áp dụng)
-- Hàng đợi duyệt: bài đang chờ, kèm lần gửi, hạn duyệt
create or replace view public."ModerationQueue" with (security_invoker = true) as
select p.id as post_id, p.post_code, p.post_type, p.title, p.created_by,
       pr.full_name as author_name,
       coalesce(t.name, c.name) as owner_name,
       r.id as review_id, r.submission_no, r.submitted_at, r.expires_at
  from public."Post" p
  join public."PostReview" r on r.post_id = p.id and r.status = 'pending_review'
  join public."Profile" pr on pr.id = p.created_by
  left join public."PortfolioItem" i on i.id = p.id
  left join public."StudentTeam" t on t.id = i.team_id
  left join public."BusinessProblem" b on b.id = p.id
  left join public."Company" c on c.id = b.company_id
 where p.deleted_at is null;

-- Bảng kết nối cho dashboard và bảng theo dõi: tên các bên, thời gian, tiến độ
create or replace view public."ConnectionDashboard" with (security_invoker = true) as
select cr.id, cr.status, cr.direction, cr.applicant_type,
       cr.problem_id, cr.team_id, cr.applicant_id, cr.item_id, cr.requested_by, b.company_id,
       po.title as problem_title, c.name as company_name, c.owner_id as company_owner_id,
       coalesce(t.name, ap.full_name) as applicant_name,
       ip.title as item_title,
       cr.created_at, cr.expires_at, cr.responded_at, cr.started_at, cr.expected_end_at, cr.ended_at,
       coalesce(pg.progress_percent, 0) as progress_percent,
       case when cr.responded_at is not null then extract(day from cr.responded_at - cr.created_at)::int end as response_days,
       case when cr.ended_at is not null and cr.started_at is not null
            then extract(day from cr.ended_at - cr.started_at)::int end as execution_days,
       (cr.status = 'in_progress' and cr.expected_end_at < now()) as is_overdue
  from public."ConnectionRequest" cr
  join public."BusinessProblem" b on b.id = cr.problem_id
  join public."Post" po on po.id = b.id
  join public."Company" c on c.id = b.company_id
  left join public."StudentTeam" t on t.id = cr.team_id
  left join public."Profile" ap on ap.id = cr.applicant_id
  left join public."Post" ip on ip.id = cr.item_id
  left join public."ConnectionProgress" pg on pg.connection_id = cr.id;

-- Lĩnh vực doanh nghiệp quan tâm: số bài toán đã duyệt + số lời mời doanh nghiệp gửi theo tag lĩnh vực
create or replace view public."FieldInterest" with (security_invoker = true) as
select t.id as tag_id, t.name as field_name,
       count(distinct po.id) filter (where po.post_type = 'business_problem' and po.review_status = 'approved' and po.deleted_at is null) as approved_problems,
       count(distinct cr.id) filter (where cr.direction = 'company_to_team') as company_initiated_requests
  from public."Tag" t
  left join public."PostTag" pt on pt.tag_id = t.id
  left join public."Post" po on po.id = pt.post_id
  left join public."ConnectionRequest" cr on cr.problem_id = po.id
 where t.tag_kind = 'field' and t.is_active
 group by t.id, t.name;

grant select on public."ModerationQueue", public."ConnectionDashboard", public."FieldInterest", public."ConnectionProgress"
  to authenticated;
revoke all on public."ModerationQueue", public."ConnectionDashboard", public."FieldInterest", public."ConnectionProgress" from anon;
