-- =====================================================================================
-- Bộ kiểm thử schema v1.1 (tables + logic + app_support) cho các luồng giai đoạn 1 (chạy bằng run.sh).
-- Mỗi khối: đăng nhập giả lập (test.login) -> set role authenticated -> ghi/đọc THẲNG bảng như client
-- (RLS + trigger của schema_v1_1_logic.sql áp dụng đầy đủ) -> reset role; dựng dữ liệu hệ thống bằng test.logout().
-- Mã lỗi của logic: 23514 = check_violation, 42501 = insufficient_privilege / RLS, 23505 = trùng UNIQUE.
-- =====================================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;

-- ================================================================ 1. TÀI KHOẢN (handle_new_user, tg_profile_guard)
select test.ok((select role from public."Profile" where id = test.id('X')) = 'student', 'Tự xưng admin qua metadata vẫn là student');
select test.ok((select role from public."Profile" where id = test.id('C')) = 'company', 'Đăng ký chọn Doanh nghiệp -> role company');
select test.ok((select student_code from public."Profile" where id = test.id('A')) = '24520001', 'MSSV sinh từ email @gm.uit.edu.vn');
select test.ok((select student_code from public."Profile" where id = test.id('A2')) is null, 'Email ngoài UIT không sinh MSSV');
select test.ok((select contact_email from public."Profile" where id = test.id('A')) = '24520001@gm.uit.edu.vn', 'contact_email mặc định là email đăng ký');

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000e1', 'e@test.local',
   '{"full_name":"Đại diện E","role":"company","company_name":"Công ty E","phone":"0901234567","website":"https://e.vn","accepted_terms":true}'),
  ('aaaaaaaa-0000-4000-8000-0000000000f1', '24520099@gm.uit.edu.vn',
   '{"full_name":"Sinh viên F","role":"student","faculty_code":"SE","major":"Kỹ thuật phần mềm","cohort":"K19"}');
select test.ok(exists (select 1 from public."Company" where owner_id = 'aaaaaaaa-0000-4000-8000-0000000000e1' and name = 'Công ty E'),
               'Đăng ký doanh nghiệp có company_name -> tự tạo Company');
select test.ok((select terms_version_accepted from public."Profile" where id = 'aaaaaaaa-0000-4000-8000-0000000000e1') = '1.0',
               'Đồng ý điều khoản -> lưu phiên bản điều khoản');
select test.ok((select f.code from public."Profile" p join public."Faculty" f on f.id = p.faculty_id
                 where p.id = 'aaaaaaaa-0000-4000-8000-0000000000f1') = 'SE', 'Khoa lấy từ faculty_code khi đăng ký');

select test.login('A'); set role authenticated;
select test.err($$update public."Profile" set role = 'admin' where id = test.id('A')$$, '42501', 'Sinh viên tự nâng role bị từ chối');
select test.err($$update public."Profile" set is_active = false where id = test.id('A')$$, '42501', 'Không tự đổi is_active');
select test.err($$update public."Profile" set student_code = '99999999' where id = test.id('A')$$, '42501', 'Không tự sửa MSSV');
update public."Profile" set headline = 'Sinh viên năm 3 KTPM' where id = test.id('A');
update public."Profile" set headline = 'hack' where id = test.id('B');
reset role;
select test.ok((select headline from public."Profile" where id = test.id('A')) = 'Sinh viên năm 3 KTPM', 'Sửa hồ sơ của chính mình được phép');
select test.ok((select headline from public."Profile" where id = test.id('B')) is null, 'Không sửa được hồ sơ người khác (RLS)');

select test.logout(); set role anon;
select test.ok((select count(*) from public."Profile") = 0, 'Khách (anon) không đọc được Profile (RLS chỉ cho authenticated)');
select test.err($$insert into public."Tag" (tag_kind, name, slug) values ('skill', 'Spam', 'spam')$$, '42501', 'Khách (anon) không ghi được dữ liệu');
select test.ok((select count(*) from public."Faculty") = 7, 'Khách (anon) đọc được danh mục khoa (trang đăng ký)');
select test.err($$select * from public."ConnectionDashboard"$$, '42501', 'Khách (anon) không đọc được view dashboard');
reset role;

-- ================================================================ 2. DOANH NGHIỆP
select test.login('C'); set role authenticated;
insert into public."Company" (owner_id, name, contact_email, phone, website, short_description, representative_name, representative_title)
values (test.id('C'), 'Công ty Cổ phần C', 'lienhe@c.vn', '(+84) 28 1234 5678', 'https://c.vn', 'Phần mềm doanh nghiệp', 'Trần Văn C', 'Giám đốc kỹ thuật');
select test.err($$insert into public."Company" (owner_id, name, contact_email) values (test.id('C'), 'Công ty thứ hai', 'x@c.vn')$$,
                '23505', 'Mỗi tài khoản chỉ một doanh nghiệp');
select test.err($$insert into public."Company" (owner_id, name, contact_email, representative_title) values (test.id('C'), 'Thiếu đại diện', 'x@c.vn', 'CTO')$$,
                '23514', 'Có chức vụ đại diện thì phải có tên đại diện (ck_company_rep)');
insert into public."CompanyTag" (company_id, tag_id)
select id, test.tag('tri-tue-nhan-tao') from public."Company" where owner_id = test.id('C');
select test.ok(true, 'Doanh nghiệp gắn được nhãn lĩnh vực (field)');
select test.err($$insert into public."CompanyTag" (company_id, tag_id) select id, test.tag('python') from public."Company" where owner_id = test.id('C')$$,
                '23514', 'Nhãn ngôn ngữ lập trình không gắn được cho doanh nghiệp');
reset role;

select test.login('C2'); set role authenticated;
insert into public."Company" (owner_id, name, contact_email) values (test.id('C2'), 'MoMo', 'hr@c2.vn');
reset role;

select test.login('A'); set role authenticated;
select test.err($$insert into public."Company" (owner_id, name, contact_email) values (test.id('A'), 'SV lập công ty', 'a@a.vn')$$,
                '23514', 'Sinh viên không tạo được doanh nghiệp');
reset role;

-- ================================================================ 3. NHÓM + LỜI MỜI + MÃ THAM GIA
select test.login('A'); set role authenticated;
do $$ declare v uuid; begin
  insert into public."StudentTeam" (name, description, created_by) values ('Nhóm AI UIT', 'Nghiên cứu trí tuệ nhân tạo', test.id('A')) returning id into v;
  perform test.remember('TEAM_A', v);
end $$;
select test.ok(app.is_team_leader(test.id('TEAM_A'), test.id('A')), 'Người tạo nhóm tự động là trưởng nhóm');
insert into public."TeamMember" (team_id, profile_id, membership_status, invited_by) values (test.id('TEAM_A'), test.id('B'), 'invited', test.id('A'));
insert into public."TeamMember" (team_id, profile_id, membership_status, invited_by) values (test.id('TEAM_A'), test.id('D'), 'invited', test.id('A'));
select test.ok((select expires_at is not null from public."TeamMember" where team_id = test.id('TEAM_A') and profile_id = test.id('B')),
               'Lời mời có hạn (team_invite_ttl_days)');
select test.err($$insert into public."TeamMember" (team_id, profile_id, membership_status, invited_by) values (test.id('TEAM_A'), test.id('C'), 'invited', test.id('A'))$$,
                '23514', 'Không mời được tài khoản doanh nghiệp');
select test.err($$insert into public."TeamMember" (team_id, profile_id, membership_status) values (test.id('TEAM_A'), test.id('A2'), 'active')$$,
                '42501', 'Không tự thêm thành viên active (chỉ qua lời mời / mã)');
reset role;

select test.login('C'); set role authenticated;
select test.err($$insert into public."StudentTeam" (name, created_by) values ('Nhóm của DN', test.id('C'))$$, '23514', 'Doanh nghiệp không tạo được nhóm');
reset role;

select test.login('B'); set role authenticated;
select test.err($$insert into public."TeamMember" (team_id, profile_id, membership_status, invited_by) values (test.id('TEAM_A'), test.id('A2'), 'invited', test.id('B'))$$,
                '42501', 'Người chưa vào nhóm không mời được');
update public."TeamMember" set membership_status = 'active' where team_id = test.id('TEAM_A') and profile_id = test.id('B');
reset role;
select test.ok(app.is_team_member(test.id('TEAM_A'), test.id('B')), 'B nhận lời mời -> thành viên đang hoạt động');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'team_invitation_accepted'),
               'Trưởng nhóm nhận thông báo B đã nhận lời mời');

select test.login('D'); set role authenticated;
update public."TeamMember" set membership_status = 'declined' where team_id = test.id('TEAM_A') and profile_id = test.id('D');
reset role;
select test.login('A'); set role authenticated;
update public."TeamMember" set membership_status = 'invited' where team_id = test.id('TEAM_A') and profile_id = test.id('D');
select test.ok((select membership_status from public."TeamMember" where team_id = test.id('TEAM_A') and profile_id = test.id('D')) = 'invited',
               'Trưởng nhóm mời lại người đã từ chối');
update public."TeamMember" set membership_status = 'revoked' where team_id = test.id('TEAM_A') and profile_id = test.id('D');
select test.ok((select membership_status from public."TeamMember" where team_id = test.id('TEAM_A') and profile_id = test.id('D')) = 'revoked',
               'Trưởng nhóm thu hồi lời mời');
select test.err($$update public."TeamMember" set member_role = 'leader' where team_id = test.id('TEAM_A') and profile_id = test.id('B')$$,
                '42501', 'Không đổi member_role trực tiếp (phải dùng transfer_team_leadership)');
select test.err($$update public."TeamMember" set membership_status = 'left' where team_id = test.id('TEAM_A') and profile_id = test.id('A')$$,
                '23514', 'Trưởng nhóm phải chuyển quyền trước khi rời nhóm');
select public.transfer_team_leadership(test.id('TEAM_A'), test.id('B'));
reset role;
select test.ok(app.is_team_leader(test.id('TEAM_A'), test.id('B')), 'Chuyển quyền trưởng nhóm A -> B');
select test.login('B'); set role authenticated;
select public.transfer_team_leadership(test.id('TEAM_A'), test.id('A'));
reset role;

-- mã tham gia: chỉ trưởng nhóm xem; client không đọc được cột join_code
select test.login('A'); set role authenticated;
update public."StudentTeam" set join_code = 'UIT-AITEAM01' where id = test.id('TEAM_A');
select test.ok(public.get_team_join_code(test.id('TEAM_A')) = 'UIT-AITEAM01', 'Trưởng nhóm xem được mã tham gia');
reset role;
select test.login('X'); set role authenticated;
select test.err($$select join_code from public."StudentTeam"$$, '42501', 'Client không đọc được cột join_code');
select test.err($$select public.get_team_join_code(test.id('TEAM_A'))$$, '42501', 'Người ngoài không lấy được mã tham gia');
select test.ok(public.join_team_by_code('uit-aiteam01') = test.id('TEAM_A'), 'Sinh viên vào nhóm bằng mã (không phân biệt hoa thường)');
select test.err($$select public.join_team_by_code('UIT-SAIMA')$$, 'P0002', 'Mã tham gia sai bị từ chối');
update public."TeamMember" set membership_status = 'left' where team_id = test.id('TEAM_A') and profile_id = test.id('X');
reset role;
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'team_member_joined'),
               'Trưởng nhóm được báo có người vào bằng mã');
select test.ok((select membership_status from public."TeamMember" where team_id = test.id('TEAM_A') and profile_id = test.id('X')) = 'left',
               'Thành viên tự rời nhóm');
select test.login('C'); set role authenticated;
select test.err($$select public.join_team_by_code('UIT-AITEAM01')$$, '42501', 'Doanh nghiệp không vào nhóm bằng mã');
reset role;

select test.login('A2'); set role authenticated;
do $$ declare v uuid; begin
  insert into public."StudentTeam" (name, created_by) values ('Nhóm Web A2', test.id('A2')) returning id into v;
  perform test.remember('TEAM_A2', v);
end $$;
reset role;

-- ================================================================ 4. PROJECT / PRODUCT / PAPER (chức năng 2)
select test.login('A'); set role authenticated;
select test.remember('PJ', public.create_portfolio_item(jsonb_build_object(
  'post_type', 'project', 'team_id', test.id('TEAM_A'), 'title', 'EduBot: trợ lý học tập',
  'summary', 'Chatbot hỗ trợ sinh viên tra cứu học vụ', 'description', repeat('Mô tả chi tiết dự án EduBot. ', 3),
  'project_form', 'graduation_project', 'advisor_id', test.id('L'),
  'links', jsonb_build_array(jsonb_build_object('label', 'GitHub', 'url', 'https://github.com/uit/edubot')),
  'tag_ids', jsonb_build_array(test.tag('tri-tue-nhan-tao'), test.tag('python')),
  'member_ids', jsonb_build_array(test.id('A'), test.id('B')),
  'highlights', jsonb_build_array(jsonb_build_object('metric_value', '92%', 'title', 'Độ chính xác')))));
select test.ok((select review_status from public."Post" where id = test.id('PJ')) = 'pending_review', 'Bài mới ở trạng thái chờ duyệt');
select test.ok((select count(*) from public."PostReview" where post_id = test.id('PJ') and submission_no = 1) = 1, 'Trigger tạo lượt duyệt số 01');
select test.ok((select count(*) from public."ItemMember" where item_id = test.id('PJ')) = 2, 'Ghi tác giả');
select test.ok((select count(*) from public."PostTag" where post_id = test.id('PJ')) = 2, 'Ghi nhãn');
select test.ok((select f.code from public."PortfolioItem" i join public."Faculty" f on f.id = i.faculty_id where i.id = test.id('PJ')) = 'CS',
               'Khoa của sản phẩm lấy từ người đăng');
select test.remember('PD', public.create_portfolio_item(jsonb_build_object(
  'post_type', 'product', 'team_id', test.id('TEAM_A'), 'parent_id', test.id('PJ'), 'title', 'EduBot bản demo',
  'summary', 'Bản demo chạy trên web', 'description', repeat('Sản phẩm demo của EduBot. ', 3),
  'tag_ids', jsonb_build_array(test.tag('web-mobile')))));
select test.remember('PA', public.create_portfolio_item(jsonb_build_object(
  'post_type', 'paper', 'team_id', test.id('TEAM_A'), 'title', 'Bài báo EduBot',
  'summary', 'Bài báo hội nghị về EduBot', 'description', repeat('Nội dung bài báo khoa học. ', 3),
  'paper_application', 'Ứng dụng tại phòng đào tạo')));
select test.err($$select public.create_portfolio_item(jsonb_build_object('post_type','project','team_id',test.id('TEAM_A'),'title','Sai GVHD',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40),'advisor_id',test.id('B')))$$,
                '23514', 'GVHD phải là giảng viên');
select test.err($$select public.create_portfolio_item(jsonb_build_object('post_type','project','team_id',test.id('TEAM_A'),'title','Sai nhãn',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40),'tag_ids',jsonb_build_array(test.tag('dich-vu-cntt'))))$$,
                '23514', 'Nhãn ngành (industry) không gắn được cho bài đăng');
select test.err($$select public.create_portfolio_item(jsonb_build_object('post_type','project','team_id',test.id('TEAM_A'),'title','Sai tác giả',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40),'member_ids',jsonb_build_array(test.id('X'))))$$,
                '23514', 'Tác giả phải là thành viên đang hoạt động');
select test.err($$update public."Post" set review_status = 'approved' where id = test.id('PJ')$$, '42501', 'Không tự đổi trạng thái duyệt');
reset role;

select test.login('A2'); set role authenticated;
select test.err($$select public.create_portfolio_item(jsonb_build_object('post_type','project','team_id',test.id('TEAM_A'),'title','Nhóm người khác',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40)))$$,
                '23514', 'Không đăng được cho nhóm mình không thuộc');
reset role;
select test.login('C'); set role authenticated;
select test.err($$insert into public."Post" (post_type, title, summary, description, created_by) values ('project','DN đăng project','Tóm tắt đủ dài',repeat('x',40),test.id('C'))$$,
                '23514', 'Doanh nghiệp không đăng project/product/paper');
select test.ok((select count(*) from public."Post" where id = test.id('PJ')) = 0, 'Người ngoài không thấy bài chờ duyệt');
reset role;
select test.login('B'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('PJ')) = 0, 'Thành viên không phải người đăng không thấy bài chờ duyệt (chủ bài = người đăng)');
reset role;

-- ================================================================ 5. BÀI TOÁN (chức năng 3)
select test.login('C'); set role authenticated;
select test.remember('P1', public.create_business_problem(jsonb_build_object(
  'title', 'Hệ thống gợi ý sản phẩm', 'summary', 'Gợi ý sản phẩm cho sàn thương mại điện tử',
  'description', repeat('Mô tả bài toán gợi ý sản phẩm. ', 3), 'collaboration_type', 'research_funded',
  'deadline_on', (current_date + 30)::text, 'funding_amount_vnd', 50000000, 'estimated_duration_days', 60,
  'tag_ids', jsonb_build_array(test.tag('tri-tue-nhan-tao')),
  'requirements', jsonb_build_array(jsonb_build_object('title', 'Python', 'description', 'Thành thạo')),
  'deliverables', jsonb_build_array(jsonb_build_object('title', 'Mô hình gợi ý')))));
select test.remember('P3', public.create_business_problem(jsonb_build_object(
  'title', 'Phân tích log hệ thống', 'summary', 'Phân tích log để phát hiện bất thường',
  'description', repeat('Mô tả bài toán phân tích log. ', 3), 'collaboration_type', 'internship',
  'deadline_on', (current_date + 20)::text)));
select test.remember('P4', public.create_business_problem(jsonb_build_object(
  'title', 'Chatbot chăm sóc khách hàng', 'summary', 'Chatbot trả lời câu hỏi thường gặp',
  'description', repeat('Mô tả bài toán chatbot. ', 3), 'collaboration_type', 'research_unfunded',
  'deadline_on', (current_date + 20)::text)));
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P1')) = 'open', 'Bài toán mới đang mở');
select test.ok((select count(*) from public."PostContentItem" where post_id = test.id('P1')) = 2, 'Ghi yêu cầu + bàn giao');
select test.err($$select public.create_business_problem(jsonb_build_object('title','Hạn quá khứ','summary','Tóm tắt đủ dài','description',repeat('x',40),
                  'collaboration_type','other','deadline_on',(current_date - 1)::text))$$, '23514', 'Thời hạn không được ở quá khứ');
select test.err($$update public."BusinessProblem" set solve_status = 'solved' where id = test.id('P1')$$, '42501', 'solve_status do hệ thống cập nhật');
reset role;
select test.login('C2'); set role authenticated;
select test.remember('P2', public.create_business_problem(jsonb_build_object(
  'title', 'Phân tích dữ liệu khách hàng', 'summary', 'Phân khúc khách hàng thân thiết',
  'description', repeat('Mô tả bài toán phân tích dữ liệu. ', 3), 'collaboration_type', 'internship',
  'deadline_on', (current_date + 30)::text)));
reset role;
select test.login('A'); set role authenticated;
select test.err($$select public.create_business_problem(jsonb_build_object('title','SV đăng bài toán','summary','Tóm tắt đủ dài','description',repeat('x',40),
                  'collaboration_type','other','deadline_on',(current_date + 5)::text))$$, 'P0001', 'Sinh viên không đăng được bài toán');
reset role;

-- ================================================================ 6. DUYỆT BÀI
select test.login('A'); set role authenticated;
update public."PostReview" set status = 'approved' where post_id = test.id('PJ');
reset role;
select test.ok((select review_status from public."Post" where id = test.id('PJ')) = 'pending_review', 'Sinh viên không tự duyệt được (RLS)');

select test.login('L'); set role authenticated;
update public."PostReview" set status = 'approved' where post_id = test.id('PJ') and status = 'pending_review';
update public."PostReview" set status = 'approved' where post_id in (test.id('P1'), test.id('P2'), test.id('P3'), test.id('P4')) and status = 'pending_review';
select test.err($$update public."PostReview" set status = 'rejected' where post_id = test.id('PD') and status = 'pending_review'$$,
                '23514', 'Từ chối phải có lý do + ghi chú');
select test.err($$update public."PostReview" set status = 'rejected', reason_option_id = test.reason('connection_rejection','other'), reason_note = 'x'
                  where post_id = test.id('PD') and status = 'pending_review'$$, '23514', 'Lý do phải thuộc nhóm từ chối bài đăng');
update public."PostReview" set status = 'rejected', reason_option_id = test.reason('post_rejection','insufficient_evidence'),
       reason_note = 'Bổ sung số liệu thực nghiệm', allow_resubmit = true where post_id = test.id('PD') and status = 'pending_review';
update public."PostReview" set status = 'rejected', reason_option_id = test.reason('post_rejection','duplicate_topic'),
       reason_note = 'Trùng đề tài đã nghiệm thu', allow_resubmit = false where post_id = test.id('PA') and status = 'pending_review';
reset role;
select test.ok((select review_status = 'approved' and published_at is not null from public."Post" where id = test.id('PJ')),
               'Duyệt -> Post đã đăng, có published_at');
select test.ok((select reviewer_id from public."PostReview" where post_id = test.id('PJ')) = test.id('L'), 'Ghi người duyệt');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'review_approved' and post_id = test.id('PJ')),
               'Người đăng nhận thông báo đã duyệt');
select test.ok((select review_status from public."Post" where id = test.id('PD')) = 'rejected', 'Từ chối -> Post bị từ chối');

select test.login('A'); set role authenticated;
insert into public."PostReview" (post_id, submitted_by, submission_no) values (test.id('PD'), test.id('A'), 1);
select test.ok((select max(submission_no) from public."PostReview" where post_id = test.id('PD')) = 2, 'Gửi duyệt lại -> lượt số 02');
select test.ok((select review_status from public."Post" where id = test.id('PD')) = 'pending_review', 'Gửi lại -> chờ duyệt');
select test.err($$insert into public."PostReview" (post_id, submitted_by, submission_no) values (test.id('PD'), test.id('A'), 1)$$,
                '23514', 'Không gửi lại khi đang chờ duyệt');
select test.err($$insert into public."PostReview" (post_id, submitted_by, submission_no) values (test.id('PA'), test.id('A'), 1)$$,
                '23514', 'Không gửi lại khi giảng viên không cho phép');
select test.err($$insert into public."PostReview" (post_id, submitted_by, submission_no) values (test.id('PJ'), test.id('A'), 1)$$,
                '23514', 'Bài đã duyệt không gửi duyệt lại');
select public.update_post(test.id('PJ'), jsonb_build_object('title', 'EduBot: trợ lý học tập v2', 'summary', 'Chatbot hỗ trợ sinh viên tra cứu học vụ',
  'description', repeat('Mô tả chi tiết dự án EduBot. ', 3), 'project_form', 'graduation_project', 'advisor_id', test.id('L'),
  'tag_ids', jsonb_build_array(test.tag('tri-tue-nhan-tao'))));
reset role;
select test.ok((select title = 'EduBot: trợ lý học tập v2' and review_status = 'approved' from public."Post" where id = test.id('PJ')),
               'Sửa bài đã duyệt: lưu nội dung, giữ trạng thái đã đăng (theo logic)');
select test.ok((select count(*) from public."PostTag" where post_id = test.id('PJ')) = 1, 'Sửa bài thay toàn bộ nhãn');
select test.login('L'); set role authenticated;
update public."PostReview" set status = 'approved' where post_id = test.id('PD') and status = 'pending_review';
reset role;
select test.login('B'); set role authenticated;
select test.err($$select public.update_post(test.id('PJ'), jsonb_build_object('title','B sửa bài của A','summary','Tóm tắt đủ dài','description',repeat('x',40)))$$,
                'P0002', 'Thành viên khác không sửa được bài (chủ bài = người đăng)');
select test.ok((select count(*) from public."Post" where id = test.id('PJ')) = 1, 'Bài đã duyệt hiển thị cho người khác');
reset role;

select test.logout(); set role anon;
select test.ok((select count(*) from public."Post" where id in (test.id('PJ'), test.id('P1'))) = 2, 'Khách (anon) đọc được bài đã duyệt');
select test.ok((select count(*) from public."Post" where id = test.id('PA')) = 0, 'Khách không thấy bài bị từ chối');
reset role;

-- ================================================================ 7. TÌM KIẾM THEO LĨNH VỰC (chức năng 9)
select test.login('D'); set role authenticated;
select test.ok((select count(*) from public."Post" p join public."PostTag" t on t.post_id = p.id
                 where t.tag_id = test.tag('tri-tue-nhan-tao')) = 2, 'Lọc theo nhãn lĩnh vực (1 project + 1 bài toán)');
select test.ok((select count(*) from public."Post" where search_tsv @@ to_tsquery('simple', app.f_unaccent('goi & y'))) = 1,
               'Tìm từ khóa không dấu "goi y" ra bài toán có dấu');
select test.ok((select count(*) from public.search_students('sinh vien b')) = 1, 'Tìm sinh viên theo tên không dấu');
select test.ok((select count(*) from public.search_students('24520009')) = 1, 'Tìm sinh viên theo MSSV');
reset role;

-- ================================================================ 8. GỬI YÊU CẦU KẾT NỐI (chức năng 4)
-- B (thành viên, không phải trưởng nhóm) gửi thay mặt nhóm: logic cho phép mọi thành viên đang hoạt động
select test.login('B'); set role authenticated;
select test.remember('CR_TEAM1', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, team_id, item_id, direction, requested_by, message)
values (test.id('CR_TEAM1'), test.id('P1'), 'team', test.id('TEAM_A'), test.id('PJ'), 'team_to_company', test.id('B'), 'Nhóm muốn thực hiện');
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR_TEAM1')) = 'pending', 'Thành viên gửi được yêu cầu theo nhóm');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, team_id, direction, requested_by) values (test.id('P1'),'team',test.id('TEAM_A'),'team_to_company',test.id('B'))$$,
                '23505', 'Không gửi trùng yêu cầu đang chờ (cùng nhóm, cùng bài toán)');
reset role;
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'connection_received'), 'Doanh nghiệp nhận thông báo yêu cầu mới');

select test.login('A'); set role authenticated;
select test.remember('CR_IND_A', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by, context_goal)
values (test.id('CR_IND_A'), test.id('P2'), 'individual', test.id('A'), 'team_to_company', test.id('A'), 'Muốn làm cá nhân');
select test.remember('CR_IND_A3', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by)
values (test.id('CR_IND_A3'), test.id('P3'), 'individual', test.id('A'), 'team_to_company', test.id('A'));
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, applicant_id, direction, requested_by) values (test.id('P4'),'individual',test.id('A'),'team_to_company',test.id('A'))$$,
                '23514', 'Tối đa 2 đề xuất đang chờ mỗi sinh viên (max_pending_applications)');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, applicant_id, direction, requested_by) values (test.id('P4'),'individual',test.id('B'),'team_to_company',test.id('A'))$$,
                '42501', 'Kết nối cá nhân phải do chính sinh viên đó gửi');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, team_id, direction, requested_by) values (test.id('P4'),'team',test.id('TEAM_A2'),'team_to_company',test.id('A'))$$,
                '42501', 'Không gửi thay mặt nhóm mình không thuộc');
reset role;

select test.logout();
update public."BusinessProblem" set deadline_on = current_date - 1 where id = test.id('P4');
select test.login('D'); set role authenticated;
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, applicant_id, direction, requested_by) values (test.id('P4'),'individual',test.id('D'),'team_to_company',test.id('D'))$$,
                '23514', 'Bài toán quá hạn không nhận kết nối');
reset role;
select test.logout();
update public."BusinessProblem" set deadline_on = current_date + 20 where id = test.id('P4');

-- doanh nghiệp chủ động mời
select test.login('C'); set role authenticated;
select test.remember('CR_INV_A2', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by, message)
values (test.id('CR_INV_A2'), test.id('P1'), 'individual', test.id('A2'), 'company_to_team', test.id('C'), 'Mời bạn tham gia bài toán gợi ý');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, applicant_id, direction, requested_by, message) values (test.id('P1'),'individual',test.id('D'),'company_to_team',test.id('C'),'ngắn')$$,
                '23514', 'Lời mời của doanh nghiệp cần thư ngỏ >= 10 ký tự');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, applicant_id, direction, requested_by, message) values (test.id('P2'),'individual',test.id('D'),'company_to_team',test.id('C'),'Mời bài toán của người khác')$$,
                '42501', 'Doanh nghiệp không mời bằng bài toán của doanh nghiệp khác');
reset role;
select test.login('A'); set role authenticated;
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, applicant_id, direction, requested_by, message) values (test.id('P4'),'individual',test.id('A'),'company_to_team',test.id('A'),'Sinh viên giả làm doanh nghiệp')$$,
                '42501', 'Sinh viên không tạo được lời mời chiều doanh nghiệp');
reset role;

-- ================================================================ 9. PHẢN HỒI, RÚT, MỐC TIẾN ĐỘ, KẾT THÚC
select test.login('A'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_TEAM1')$$, '42501', 'Phía gửi không tự chấp nhận yêu cầu');
select test.err($$update public."ConnectionRequest" set status = 'withdrawn' where id = test.id('CR_TEAM1')$$, '42501', 'Chỉ người gửi được rút yêu cầu');
update public."ConnectionRequest" set status = 'withdrawn' where id = test.id('CR_IND_A3');
reset role;
select test.ok((select status = 'withdrawn' and ended_at is not null from public."ConnectionRequest" where id = test.id('CR_IND_A3')), 'Người gửi rút yêu cầu');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'connection_withdrawn'), 'Bên nhận được báo yêu cầu đã rút');

select test.login('C2'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'rejected' where id = test.id('CR_IND_A')$$, '23514', 'Từ chối kết nối cần lý do + ghi chú');
select test.err($$update public."ConnectionRequest" set status = 'rejected', reason_option_id = test.reason('post_rejection','other'), reason_note = 'x' where id = test.id('CR_IND_A')$$,
                '23514', 'Lý do phải thuộc nhóm từ chối kết nối');
update public."ConnectionRequest" set status = 'rejected', reason_option_id = test.reason('connection_rejection','resource_mismatch'),
       reason_note = 'Cần người có kinh nghiệm SQL hơn' where id = test.id('CR_IND_A');
reset role;
select test.ok((select status = 'rejected' and responded_by = test.id('C2') from public."ConnectionRequest" where id = test.id('CR_IND_A')), 'Doanh nghiệp từ chối có lý do');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'connection_rejected'), 'Người gửi nhận thông báo bị từ chối');

select test.login('C'); set role authenticated;
update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_TEAM1');
reset role;
select test.ok((select status = 'in_progress' and started_at is not null
                   and expected_end_at::date = (started_at + interval '60 days')::date from public."ConnectionRequest" where id = test.id('CR_TEAM1')),
               'Đồng ý -> đang thực hiện, hạn dự kiến = bắt đầu + estimated_duration_days');
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P1')) = 'in_progress', 'Bài toán -> đang thực hiện');
select test.ok((select count(*) from public."ConnectionParticipant" where connection_id = test.id('CR_TEAM1')) = 4,
               'Người tham gia: 2 thành viên + đại diện doanh nghiệp + GVHD của sản phẩm');
select test.ok((select string_agg(target_percent::text, ',' order by seq) from public."ConnectionMilestone" where connection_id = test.id('CR_TEAM1')) = '50,75,100',
               'Sinh mốc tiến độ 50/75/100');
select test.login('A2'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_INV_A2')$$, '23505', 'Bài toán đã có kết nối đang thực hiện thì không nhận thêm');
reset role;

-- một sinh viên chỉ một kết nối đang thực hiện
select test.login('A'); set role authenticated;
select test.remember('CR_IND_A4', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by)
values (test.id('CR_IND_A4'), test.id('P4'), 'individual', test.id('A'), 'team_to_company', test.id('A'));
reset role;
select test.login('C'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_IND_A4')$$, '23514', 'Sinh viên đang thực hiện một đề tài khác thì không nhận thêm');
select test.err($$update public."ConnectionRequest" set expected_end_at = now() + interval '200 days' where id = test.id('CR_TEAM1')$$,
                '42501', 'Mốc thời gian của vòng đời do hệ thống quản lý (không tự gia hạn)');
reset role;

-- mốc tiến độ
select test.login('B'); set role authenticated;
update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 1;
reset role;
select test.ok((select status from public."ConnectionMilestone" where connection_id = test.id('CR_TEAM1') and seq = 1) = 'pending', 'Sinh viên không tự xác nhận mốc (RLS)');
select test.login('C'); set role authenticated;
select test.err($$update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 2$$, '23514', 'Xác nhận mốc theo thứ tự');
select test.err($$update public."ConnectionMilestone" set status = 'completed', disbursement_amount_vnd = 60000000 where connection_id = test.id('CR_TEAM1') and seq = 1$$,
                '23514', 'Tổng giải ngân không vượt kinh phí');
update public."ConnectionMilestone" set status = 'completed', disbursement_amount_vnd = 20000000 where connection_id = test.id('CR_TEAM1') and seq = 1;
select test.err($$update public."ConnectionRequest" set status = 'completed', deliverable_name = 'Mô hình' where id = test.id('CR_TEAM1')$$,
                '23514', 'Chưa đủ mốc thì chưa hoàn thành được');
update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 2;
update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 3;
select test.err($$update public."ConnectionRequest" set status = 'completed' where id = test.id('CR_TEAM1')$$, '23514', 'Hoàn thành cần tên sản phẩm bàn giao');
update public."ConnectionRequest" set status = 'completed', deliverable_name = 'Mô hình gợi ý v1', outcome_summary = 'Tăng 18% chuyển đổi' where id = test.id('CR_TEAM1');
reset role;
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'connection_progress'), 'Thông báo đạt mốc tiến độ');
select test.ok((select status = 'completed' and ended_at is not null from public."ConnectionRequest" where id = test.id('CR_TEAM1')), 'Doanh nghiệp hoàn thành kết nối');
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P1')) = 'solved', 'Bài toán -> đã giải quyết');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('B') and type = 'connection_completed'), 'Thành viên nhận thông báo hoàn thành');
select test.login('C'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'cancelled' where id = test.id('CR_TEAM1')$$, '23514', 'Kết nối đã ở trạng thái cuối');
reset role;

-- phía sinh viên hủy kết nối đang thực hiện (logic cho phép cả hai phía)
select test.login('C'); set role authenticated;
update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_IND_A4');
reset role;
select test.login('A'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'cancelled', reason_option_id = test.reason('connection_rejection','other'), reason_note = 'x' where id = test.id('CR_IND_A4')$$,
                '23514', 'Lý do hủy phải thuộc nhóm hủy kết nối');
update public."ConnectionRequest" set status = 'cancelled', reason_option_id = test.reason('connection_cancellation','scope_disagreement'),
       reason_note = 'Không thống nhất phạm vi' where id = test.id('CR_IND_A4');
reset role;
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR_IND_A4')) = 'cancelled', 'Sinh viên (cá nhân) hủy kết nối có lý do');
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P4')) = 'open', 'Hủy -> bài toán mở lại');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'connection_cancelled'), 'Doanh nghiệp được báo kết nối bị hủy');

select test.login('D'); set role authenticated;
select test.ok((select count(*) from public."ConnectionRequest") = 0, 'Người ngoài không thấy kết nối của người khác');
reset role;

-- lời mời theo nhóm: chỉ trưởng nhóm là bên nhận (migration 20261130000004 sửa lỗi NULL của logic)
select test.login('C2'); set role authenticated;
select test.remember('CR_INV_TEAM', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, team_id, direction, requested_by, message)
values (test.id('CR_INV_TEAM'), test.id('P2'), 'team', test.id('TEAM_A'), 'company_to_team', test.id('C2'), 'Mời nhóm phân tích dữ liệu');
reset role;
select test.login('B'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_INV_TEAM')$$, '42501',
                'Thành viên thường không chấp nhận lời mời thay trưởng nhóm');
reset role;
select test.login('C2'); set role authenticated;
update public."ConnectionRequest" set status = 'withdrawn' where id = test.id('CR_INV_TEAM');
reset role;

-- ================================================================ 10. TỆP ĐÍNH KÈM
select test.login('A'); set role authenticated;
insert into public."Attachment" (post_id, attachment_kind, label, file_name, storage_path, mime_type, size_bytes, uploaded_by)
values (test.id('PJ'), 'post_file', 'Báo cáo', 'bao-cao.pdf', test.id('PJ') || '/f1-bao-cao.pdf', 'application/pdf', 1024, test.id('A'));
select test.err(format($$insert into public."Attachment" (post_id, attachment_kind, file_name, storage_path, mime_type, size_bytes, uploaded_by)
                  values (%L, 'post_file', 'a.exe', %L, 'application/x-msdownload', 10, %L)$$, test.id('PJ'), test.id('PJ') || '/a.exe', test.id('A')),
                '23514', 'Chặn định dạng tệp không cho phép');
select test.err(format($$insert into public."Attachment" (post_id, attachment_kind, file_name, storage_path, mime_type, size_bytes, uploaded_by)
                  values (%L, 'post_file', 'lon.pdf', %L, 'application/pdf', 11 * 1024 * 1024, %L)$$, test.id('PJ'), test.id('PJ') || '/lon.pdf', test.id('A')),
                '23514', 'Chặn tệp bài đăng > 10 MB');
insert into public."Attachment" (connection_id, attachment_kind, label, external_url, uploaded_by)
values (test.id('CR_TEAM1'), 'proposal', 'Đề xuất', 'https://drive.google.com/x', test.id('A'));
reset role;
select test.login('B'); set role authenticated;
select test.err(format($$insert into public."Attachment" (post_id, attachment_kind, external_url, uploaded_by) values (%L, 'post_file', 'https://x.vn', %L)$$,
                       test.id('PJ'), test.id('B')), '42501', 'Chỉ người đăng bài được thêm tệp cho bài');
reset role;
select test.login('D'); set role authenticated;
select test.err(format($$insert into public."Attachment" (connection_id, attachment_kind, external_url, uploaded_by) values (%L, 'proposal', 'https://x.vn', %L)$$,
                       test.id('CR_TEAM1'), test.id('D')), '42501', 'Người ngoài không thêm tệp vào kết nối');
select test.ok((select count(*) from public."Attachment" where connection_id = test.id('CR_TEAM1')) = 0, 'Người ngoài không đọc tệp của kết nối');
reset role;

-- ================================================================ 11. HẾT HẠN TỰ ĐỘNG + NHẮC VIỆC (pg_cron gọi)
select test.login('A'); set role authenticated;
select test.remember('PX', public.create_portfolio_item(jsonb_build_object('post_type','product','team_id',test.id('TEAM_A'),'title','Sản phẩm quá hạn duyệt',
  'summary','Tóm tắt đủ dài','description',repeat('Mô tả sản phẩm quá hạn. ',3))));
insert into public."TeamMember" (team_id, profile_id, membership_status, invited_by) values (test.id('TEAM_A'), test.id('A2'), 'invited', test.id('A'));
reset role;
select test.logout();
update public."PostReview" set submitted_at = now() - interval '10 days', expires_at = now() - interval '1 day' where post_id = test.id('PX');
update public."TeamMember" set invited_at = now() - interval '10 days', expires_at = now() - interval '1 day'
 where team_id = test.id('TEAM_A') and profile_id = test.id('A2');
update public."ConnectionRequest" set created_at = now() - interval '10 days', expires_at = now() - interval '1 day' where id = test.id('CR_INV_A2');
select app.expire_overdue();
select test.ok((select review_status from public."Post" where id = test.id('PX')) = 'expired', 'Quá hạn duyệt -> bài hết hạn');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'review_expired'), 'Người đăng được báo hết hạn duyệt');
select test.ok((select membership_status from public."TeamMember" where team_id = test.id('TEAM_A') and profile_id = test.id('A2')) = 'expired', 'Lời mời nhóm hết hạn');
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR_INV_A2')) = 'expired', 'Yêu cầu kết nối hết hạn phản hồi');
select test.login('A'); set role authenticated;
insert into public."PostReview" (post_id, submitted_by, submission_no) values (test.id('PX'), test.id('A'), 1);
reset role;
select test.ok((select review_status from public."Post" where id = test.id('PX')) = 'pending_review', 'Bài hết hạn duyệt được gửi lại');

select test.logout();
update public."BusinessProblem" set deadline_on = current_date + 7 where id = test.id('P3');
select app.send_reminders();
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'problem_deadline_approaching' and post_id = test.id('P3')),
               'Nhắc doanh nghiệp khi bài toán còn 7 ngày nhận kết nối');
select app.send_reminders();
select test.ok((select count(*) from public."Notification" where recipient_id = test.id('C') and type = 'problem_deadline_approaching') = 1, 'Không nhắc trùng (dedupe)');

-- ================================================================ 12. DASHBOARD, THÔNG BÁO, ẨN/XÓA, QUẢN TRỊ
select test.login('L'); set role authenticated;
select test.ok((select count(*) from public."ModerationQueue") = 1, 'Giảng viên thấy hàng đợi duyệt');
select test.ok((select count(*) from public."ConnectionDashboard") = 6, 'Giảng viên thấy mọi kết nối trên dashboard');
select test.ok((select count(*) from public."FieldInterest" where approved_problems > 0) >= 1, 'Thống kê lĩnh vực quan tâm');
reset role;
select test.login('A'); set role authenticated;
select test.ok((select count(*) from public."ModerationQueue") = 1, 'Sinh viên chỉ thấy bài chờ duyệt của mình');
select test.ok((select progress_percent from public."ConnectionDashboard" where id = test.id('CR_TEAM1')) = 100, 'Tiến độ 100% khi đủ mốc');
update public."Notification" set read_at = now() where recipient_id = test.id('A');
select test.err($$update public."Notification" set title = 'sửa' where recipient_id = test.id('A')$$, '42501', 'Chỉ được đánh dấu đã đọc');
select test.ok((select count(*) from public."Notification" where recipient_id <> test.id('A')) = 0, 'Chỉ thấy thông báo của mình');
update public."Post" set hidden_at = now() where id = test.id('PD');
reset role;
select test.login('D'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('PD')) = 0, 'Bài đã ẩn không hiện với người khác');
reset role;
select test.login('A'); set role authenticated;
update public."Post" set deleted_at = now() where id = test.id('PD');
reset role;
select test.ok((select deleted_at is not null from public."Post" where id = test.id('PD')), 'Người đăng xóa mềm bài');

select test.login('Q'); set role authenticated;
update public."Profile" set is_active = false where id = test.id('X');
reset role;
select test.login('A'); set role authenticated;
select test.ok((select count(*) from public."Profile" where id = test.id('X')) = 0, 'Tài khoản bị khóa không hiện với người khác');
reset role;
select test.login('L'); set role authenticated;
select test.err($$update public."Profile" set role = 'admin' where id = test.id('L')$$, '42501', 'Giảng viên không tự nâng thành admin');
reset role;
