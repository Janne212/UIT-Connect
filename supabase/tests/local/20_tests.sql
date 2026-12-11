-- =====================================================================================
-- Bộ kiểm thử database (migration giai đoạn 1 + 2) — chạy bằng run.sh.
-- Mỗi khối: đăng nhập giả lập (test.login) -> set role authenticated -> ghi/đọc THẲNG bảng hoặc gọi RPC như client
-- (RLS + trigger áp dụng đầy đủ) -> reset role; dựng dữ liệu hệ thống bằng test.logout().
-- Mã lỗi: 23514 = check_violation, 42501 = insufficient_privilege / RLS, 23505 = trùng UNIQUE, P0002 = no_data_found.
-- Mọi phép đếm chỉ tính dữ liệu do bộ test tạo (lọc theo id trong test.ids), nên chạy được cả khi database đã nạp
-- bộ dữ liệu mock (SEED=small|large, xem docs/MOI-TRUONG.md mục 6).
-- Mã FLAW ghi ở đầu thông điệp (B-xx, L-xx, T-xx) để đối chiếu với docs/TRANG-THAI.md.
-- =====================================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;

-- tài khoản Auth gọi hook cần đọc test.ids khi chạy test
grant usage on schema test to supabase_auth_admin;
grant select on test.ids to supabase_auth_admin;
grant execute on all functions in schema test to supabase_auth_admin;

-- ================================================================ 1. TÀI KHOẢN (handle_new_user, tg_profile_guard, B-01)
select test.ok((select role from public."Profile" where id = test.id('X')) = 'student', 'Tự xưng admin qua metadata vẫn là student');
select test.ok((select role from public."Profile" where id = test.id('C')) = 'company', 'Đăng ký chọn Doanh nghiệp -> role company');
select test.ok((select student_code from public."Profile" where id = test.id('A')) = '24520001', 'MSSV sinh từ email @gm.uit.edu.vn');
select test.ok((select student_code from public."Profile" where id = test.id('A2')) is null, 'C-02: email ngoài UIT đăng ký được, không sinh MSSV');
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
select test.err($$select public.custom_access_token_hook('{"user_id":"aaaaaaaa-0000-4000-8000-000000000001","claims":{}}'::jsonb)$$,
                '42501', 'B-01: người dùng không tự gọi được hook cấp vai trò');
reset role;
select test.ok((select headline from public."Profile" where id = test.id('A')) = 'Sinh viên năm 3 KTPM', 'Sửa hồ sơ của chính mình được phép');
select test.ok((select headline from public."Profile" where id = test.id('B')) is null, 'Không sửa được hồ sơ người khác (RLS)');

-- B-01: Supabase Auth (role supabase_auth_admin) gọi hook mỗi lần cấp token
set role supabase_auth_admin;
select test.ok((public.custom_access_token_hook(jsonb_build_object('user_id', test.id('L'),
                  'claims', jsonb_build_object('sub', test.id('L'), 'role', 'authenticated'))) #>> '{claims,user_role}') = 'lecturer',
               'B-01: hook ghi vai trò lecturer vào claim user_role');
select test.ok((public.custom_access_token_hook(jsonb_build_object('user_id', test.id('X'),
                  'claims', jsonb_build_object('sub', test.id('X')))) #>> '{claims,user_role}') = 'student',
               'B-01: tự xưng admin vẫn nhận claim student');
select test.ok((public.custom_access_token_hook(jsonb_build_object('user_id', gen_random_uuid(),
                  'claims', jsonb_build_object('user_role', 'admin'))) -> 'claims' ? 'user_role') is false,
               'B-01: tài khoản không có hồ sơ -> bỏ claim user_role');
reset role;

-- B-09: "hôm nay" theo giờ Việt Nam, không phụ thuộc múi giờ của phiên / máy chủ
set timezone = 'America/Los_Angeles';
select test.ok(app.today_vn() = (now() at time zone 'Asia/Ho_Chi_Minh')::date, 'B-09: app.today_vn() theo Asia/Ho_Chi_Minh');
reset timezone;

-- B-03: khách đọc được hồ sơ / danh mục công khai, không ghi được gì
select test.logout(); set role anon;
select test.ok((select count(*) from public."Profile" where id = test.id('A')) = 1, 'B-03: khách đọc được hồ sơ công khai');
select test.ok((select full_name from public."Profile" where id = test.id('A')) = 'Sinh viên A', 'B-03: khách đọc được tên');
select test.err($$select student_code from public."Profile" limit 1$$, '42501', 'B-03: khách không đọc được MSSV');
select test.err($$select phone, contact_email from public."Profile" limit 1$$, '42501', 'B-03: khách không đọc được số điện thoại, email');
select test.err($$insert into public."Tag" (tag_kind, name, slug) values ('skill', 'Spam', 'spam')$$, '42501', 'Khách (anon) không ghi được dữ liệu');
select test.err($$update public."Company" set name = 'hack'$$, '42501', 'Khách không sửa được dữ liệu');
select test.ok((select count(*) from public."Faculty") = 7, 'Khách (anon) đọc được danh mục khoa (trang đăng ký)');
select test.err($$select * from public."ConnectionDashboard"$$, '42501', 'Khách (anon) không đọc được view dashboard');
select test.err($$select count(*) from public."Notification"$$, '42501', 'Khách không đọc được thông báo');
select test.err($$select count(*) from public."ConnectionRequest"$$, '42501', 'Khách không đọc được kết nối');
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
select id, test.tag('tri-tue-nhan-tao-ai') from public."Company" where owner_id = test.id('C');
select test.ok(true, 'Doanh nghiệp gắn được nhãn lĩnh vực (field)');
select test.err($$insert into public."CompanyTag" (company_id, tag_id) select id, test.tag('python') from public."Company" where owner_id = test.id('C')$$,
                '23514', 'Nhãn ngôn ngữ lập trình không gắn được cho doanh nghiệp');
update public."Company" set extra = '{"short_name":"CC","capabilities":[{"label":"Công nghệ chính","items":["AI"]}]}'
 where owner_id = test.id('C');
select test.err($$update public."Company" set extra = '[]' where owner_id = test.id('C')$$, '23514', 'Company.extra phải là object');
reset role;
select test.ok((select extra ->> 'short_name' from public."Company" where owner_id = test.id('C')) = 'CC',
               'Lưu được trường hiển thị của hồ sơ doanh nghiệp (Company.extra)');

select test.login('C2'); set role authenticated;
insert into public."Company" (owner_id, name, contact_email) values (test.id('C2'), 'MoMo', 'hr@c2.vn');
update public."Company" set name = 'Chiếm quyền' where owner_id = test.id('C');
reset role;
select test.ok((select name from public."Company" where owner_id = test.id('C')) = 'Công ty Cổ phần C', 'Không sửa được hồ sơ doanh nghiệp khác');

select test.login('A'); set role authenticated;
select test.err($$insert into public."Company" (owner_id, name, contact_email) values (test.id('A'), 'SV lập công ty', 'a@a.vn')$$,
                '23514', 'Sinh viên không tạo được doanh nghiệp');
reset role;

-- ================================================================ 3. NHÓM + LỜI MỜI + MÃ THAM GIA
select test.login('A'); set role authenticated;
do $$ declare v uuid; begin
  insert into public."StudentTeam" (name, description, created_by, team_type)
  values ('Nhóm AI UIT (test)', 'Nghiên cứu trí tuệ nhân tạo', test.id('A'), 'Nhóm nghiên cứu học thuật') returning id into v;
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
select test.err($$insert into public."StudentTeam" (name, created_by) values ('nhom ai uit (TEST)', test.id('B'))$$,
                '23505', 'Tên nhóm không trùng (không phân biệt hoa thường, dấu)');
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
               'L-31: lời mời đã từ chối vẫn được giữ, trưởng nhóm mời lại được');
update public."TeamMember" set membership_status = 'revoked' where team_id = test.id('TEAM_A') and profile_id = test.id('D');
select test.ok((select membership_status from public."TeamMember" where team_id = test.id('TEAM_A') and profile_id = test.id('D')) = 'revoked',
               'Trưởng nhóm thu hồi lời mời');
select test.err($$update public."TeamMember" set member_role = 'leader' where team_id = test.id('TEAM_A') and profile_id = test.id('B')$$,
                '42501', 'Không đổi member_role trực tiếp (phải dùng transfer_team_leadership)');
select test.err($$update public."TeamMember" set membership_status = 'left' where team_id = test.id('TEAM_A') and profile_id = test.id('A')$$,
                '23514', 'T-07: trưởng nhóm còn thành viên khác phải chuyển quyền trước khi rời nhóm');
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

-- B-03: khách xem nhóm và thành viên đang hoạt động, không thấy mã tham gia / lời mời
select test.logout(); set role anon;
select test.ok((select name from public."StudentTeam" where id = test.id('TEAM_A')) = 'Nhóm AI UIT (test)', 'B-03: khách đọc được tên nhóm');
select test.ok((select team_type from public."StudentTeam" where id = test.id('TEAM_A')) = 'Nhóm nghiên cứu học thuật', 'Khách đọc được loại nhóm');
select test.err($$select join_code from public."StudentTeam"$$, '42501', 'B-03: khách không đọc được mã tham gia');
select test.ok((select count(*) from public."TeamMember" where team_id = test.id('TEAM_A')) = 2,
               'B-03: khách chỉ thấy thành viên đang hoạt động (không thấy lời mời, người đã rời)');
reset role;

select test.login('A2'); set role authenticated;
do $$ declare v uuid; begin
  insert into public."StudentTeam" (name, created_by) values ('Nhóm Web A2 (test)', test.id('A2')) returning id into v;
  perform test.remember('TEAM_A2', v);
end $$;
reset role;

-- ================================================================ 4. PROJECT / PRODUCT / PAPER
select test.login('A'); set role authenticated;
select test.remember('PJ', public.create_portfolio_item(jsonb_build_object(
  'post_type', 'project', 'team_id', test.id('TEAM_A'), 'title', 'EduBot: trợ lý học tập',
  'summary', 'Chatbot hỗ trợ sinh viên tra cứu học vụ', 'description', repeat('Mô tả chi tiết dự án EduBot. ', 3),
  'project_form', 'graduation_project', 'advisor_id', test.id('L'),
  'links', jsonb_build_array(jsonb_build_object('label', 'GitHub', 'url', 'https://github.com/uit/edubot')),
  'tag_names', jsonb_build_object('fields', jsonb_build_array('Trí tuệ nhân tạo (AI)'), 'techs', jsonb_build_array('Python', 'LangChain')),
  'member_ids', jsonb_build_array(test.id('A'), test.id('B')),
  'highlights', jsonb_build_array(jsonb_build_object('metric_value', '92%', 'title', 'Độ chính xác')))));
select test.ok((select review_status from public."Post" where id = test.id('PJ')) = 'pending', 'L-01: bài mới ở trạng thái chờ duyệt (pending)');
select test.ok((select count(*) from public."PostReview" where post_id = test.id('PJ') and submission_no = 1) = 1, 'Trigger tạo lượt duyệt số 01');
select test.ok((select count(*) from public."PostTag" where post_id = test.id('PJ')) = 3, 'Ghi nhãn theo tên (lĩnh vực + công nghệ)');
select test.ok(exists (select 1 from public."Tag" where slug = 'langchain' and tag_kind = 'technology'), 'Công nghệ chưa có trong danh mục -> tạo nhãn mới');
select test.ok((select f.code from public."PortfolioItem" i join public."Faculty" f on f.id = i.faculty_id where i.id = test.id('PJ')) = 'CS',
               'Khoa của sản phẩm lấy từ người đăng');
select test.remember('PD', public.create_portfolio_item(jsonb_build_object(
  'post_type', 'product', 'team_id', test.id('TEAM_A'), 'parent_id', test.id('PJ'), 'title', 'EduBot bản demo',
  'summary', 'Bản demo chạy trên web', 'description', repeat('Sản phẩm demo của EduBot. ', 3), 'advisor_id', test.id('L'),
  'tag_ids', jsonb_build_array(test.tag('web-mobile'), test.tag('python')),
  'highlights', jsonb_build_array(jsonb_build_object('title', 'Chạy thử trên web')))));
select test.ok((select advisor_id from public."PortfolioItem" where id = test.id('PD')) = test.id('L'), 'L-26: product cũng gắn được giảng viên hướng dẫn');
select test.remember('PA', public.create_portfolio_item(test.req('item') || jsonb_build_object(
  'post_type', 'paper', 'team_id', test.id('TEAM_A'), 'title', 'Bài báo EduBot',
  'summary', 'Bài báo hội nghị về EduBot', 'description', repeat('Nội dung bài báo khoa học. ', 3),
  'paper_application', 'Ứng dụng tại phòng đào tạo')));
select test.err($$select public.create_portfolio_item(jsonb_build_object('post_type','project','team_id',test.id('TEAM_A'),'title','Sai GVHD',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40),'advisor_id',test.id('B')))$$,
                '23514', 'GVHD phải là giảng viên');
select test.err($$select public.create_portfolio_item(jsonb_build_object('post_type','project','team_id',test.id('TEAM_A'),'title','Sai nhãn',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40),'tag_ids',jsonb_build_array(test.tag('dich-vu-cntt'))))$$,
                '23514', 'Nhãn ngành (industry) không gắn được cho bài đăng');
select test.err($$select public.create_portfolio_item(jsonb_build_object('post_type','project','team_id',test.id('TEAM_A'),'title','Sai lĩnh vực',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40),'tag_names',jsonb_build_object('fields',jsonb_build_array('Lĩnh vực bịa'))))$$,
                '23514', 'Lĩnh vực phải có trong danh mục');
select test.err($$update public."Post" set review_status = 'approved' where id = test.id('PJ')$$, '42501', 'Không tự đổi trạng thái duyệt');
reset role;

-- L-25: trưởng nhóm đăng và quản lý; thành viên thường chỉ xem
select test.login('B'); set role authenticated;
select test.err($$select public.create_portfolio_item(jsonb_build_object('post_type','product','team_id',test.id('TEAM_A'),'title','B đăng cho nhóm',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40)))$$,
                '23514', 'L-25: thành viên thường không đăng sản phẩm cho nhóm');
select test.ok((select count(*) from public."Post" where id = test.id('PJ')) = 1, 'L-25: thành viên xem được sản phẩm chờ duyệt của nhóm');
select test.err($$select public.update_post(test.id('PJ'), jsonb_build_object('title','B sửa bài','summary','Tóm tắt đủ dài','description',repeat('x',40)))$$,
                'P0002', 'L-25: thành viên thường không sửa sản phẩm của nhóm');
reset role;
select test.login('A2'); set role authenticated;
select test.err($$select public.create_portfolio_item(jsonb_build_object('post_type','project','team_id',test.id('TEAM_A'),'title','Nhóm người khác',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40)))$$,
                '23514', 'Không đăng được cho nhóm mình không làm trưởng nhóm');
reset role;
select test.login('C'); set role authenticated;
select test.err($$insert into public."Post" (post_type, title, summary, description, created_by) values ('project','DN đăng project','Tóm tắt đủ dài',repeat('x',40),test.id('C'))$$,
                '23514', 'Doanh nghiệp không đăng project/product/paper');
select test.ok((select count(*) from public."Post" where id = test.id('PJ')) = 0, 'Người ngoài không thấy bài chờ duyệt');
reset role;

-- B-12: phần chi tiết của bài chưa duyệt không lộ cho khách / tài khoản khác
select test.logout(); set role anon;
select test.ok((select count(*) from public."PortfolioItem" where id = test.id('PJ')) = 0, 'B-12: khách không đọc chi tiết sản phẩm chờ duyệt');
reset role;
select test.login('C2'); set role authenticated;
select test.ok((select count(*) from public."PortfolioItem" where id = test.id('PJ')) = 0, 'B-12: tài khoản khác không đọc chi tiết sản phẩm chờ duyệt');
reset role;

-- ================================================================ 4b. SẢN PHẨM CÁ NHÂN (U-03)
-- X không làm trưởng nhóm nào (đã rời TEAM_A): đăng sản phẩm cá nhân = không gửi team_id
select test.login('X'); set role authenticated;
select test.remember('PI', public.create_portfolio_item(jsonb_build_object(
  'post_type', 'product', 'title', 'Ứng dụng ghi chú cá nhân (test)',
  'summary', 'Ứng dụng ghi chú do một sinh viên tự làm', 'description', repeat('Mô tả sản phẩm cá nhân. ', 3),
  'tag_names', jsonb_build_object('fields', jsonb_build_array('Trí tuệ nhân tạo (AI)'), 'techs', jsonb_build_array('Python')),
  'highlights', jsonb_build_array(jsonb_build_object('title', 'Đồng bộ nhiều thiết bị')))));
select test.ok((select team_id is null from public."PortfolioItem" where id = test.id('PI')), 'U-03: sản phẩm cá nhân không thuộc nhóm nào');
select test.ok((select review_status from public."Post" where id = test.id('PI')) = 'pending', 'U-03: sản phẩm cá nhân cũng chờ duyệt');
select test.ok(app.owns_post(test.id('PI')), 'U-03: người đăng là chủ bài của sản phẩm cá nhân');
select public.update_post(test.id('PI'), jsonb_build_object('title', 'Ứng dụng ghi chú cá nhân (test)',
  'summary', 'Ứng dụng ghi chú do một sinh viên tự làm', 'description', repeat('Mô tả đã sửa của sản phẩm cá nhân. ', 3),
  'tag_names', jsonb_build_object('fields', jsonb_build_array('Trí tuệ nhân tạo (AI)'), 'techs', jsonb_build_array('Python'))));
select test.ok((select description like 'Mô tả đã sửa của sản phẩm cá nhân.%' from public."Post" where id = test.id('PI')),
               'U-03: người đăng sửa được sản phẩm cá nhân');
select test.err($$select public.create_portfolio_item(jsonb_build_object('post_type','product','team_id',test.id('TEAM_A'),'title','X đăng cho nhóm cũ',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40)))$$,
                '23514', 'U-03: vẫn không đăng được cho nhóm mình không làm trưởng nhóm');
select test.err($$update public."PortfolioItem" set team_id = test.id('TEAM_A') where id = test.id('PI')$$,
                '23514', 'U-03: không đổi sản phẩm cá nhân thành sản phẩm của nhóm');
reset role;
select test.login('A'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('PI')) = 0, 'U-03: sinh viên khác không thấy sản phẩm cá nhân chờ duyệt');
select test.err($$select public.update_post(test.id('PI'), jsonb_build_object('title','A sửa bài','summary','Tóm tắt đủ dài','description',repeat('x',40)))$$,
                'P0002', 'U-03: người khác không sửa được sản phẩm cá nhân');
reset role;
select test.login('L'); set role authenticated;
select test.ok((select owner_name from public."ModerationQueue" where post_id = test.id('PI'))
               = (select full_name from public."Profile" where id = test.id('X')), 'U-03: hàng đợi duyệt ghi tên sinh viên làm chủ bài');
select public.review_post(test.id('PI'), 'approve');
reset role;
select test.ok((select link_path from public."Notification" where recipient_id = test.id('X') and type = 'review_approved'
                 and post_id = test.id('PI')) = '/products/' || test.id('PI'), 'U-03: người đăng nhận thông báo đã duyệt');
select test.logout(); set role anon;
select test.ok((select count(*) from public."PortfolioItem" where id = test.id('PI')) = 1, 'U-03: sản phẩm cá nhân đã duyệt thì khách xem được');
reset role;

-- ================================================================ 5. BÀI TOÁN
select test.login('C'); set role authenticated;
select test.remember('P1', public.create_business_problem(jsonb_build_object(
  'title', 'Hệ thống gợi ý sản phẩm', 'summary', 'Gợi ý sản phẩm cho sàn thương mại điện tử',
  'description', repeat('Mô tả bài toán gợi ý sản phẩm. ', 3), 'collaboration_type', 'research_funded',
  'deadline_on', (app.today_vn() + 30)::text, 'funding_amount_vnd', 50000000, 'estimated_duration_days', 60,
  'tag_names', jsonb_build_object('fields', jsonb_build_array('Trí tuệ nhân tạo (AI)'), 'techs', jsonb_build_array('Python')),
  'requirements', jsonb_build_array(jsonb_build_object('title', 'Python', 'description', 'Thành thạo')),
  'deliverables', jsonb_build_array(jsonb_build_object('title', 'Mô hình gợi ý')),
  'benefits', jsonb_build_array(jsonb_build_object('title', 'Hỗ trợ kinh phí')))));
select test.remember('P3', public.create_business_problem(test.req('problem') || jsonb_build_object(
  'title', 'Phân tích log hệ thống', 'summary', 'Phân tích log để phát hiện bất thường',
  'description', repeat('Mô tả bài toán phân tích log. ', 3), 'collaboration_type', 'internship',
  'deadline_on', (app.today_vn() + 20)::text)));
select test.remember('P4', public.create_business_problem(test.req('problem') || jsonb_build_object(
  'title', 'Chatbot chăm sóc khách hàng', 'summary', 'Chatbot trả lời câu hỏi thường gặp',
  'description', repeat('Mô tả bài toán chatbot. ', 3), 'collaboration_type', 'research_unfunded',
  'deadline_on', (app.today_vn() + 20)::text)));
select test.remember('P5', public.create_business_problem(test.req('problem') || jsonb_build_object(
  'title', 'Dự báo nhu cầu kho hàng', 'summary', 'Dự báo nhu cầu nhập hàng theo mùa',
  'description', repeat('Mô tả bài toán dự báo nhu cầu. ', 3), 'collaboration_type', 'internship',
  'deadline_on', (app.today_vn() + 25)::text)));
select test.remember('P6', public.create_business_problem(test.req('problem') || jsonb_build_object(
  'title', 'Nhận dạng hóa đơn tự động', 'summary', 'Trích xuất thông tin hóa đơn bằng OCR',
  'description', repeat('Mô tả bài toán nhận dạng hóa đơn. ', 3), 'collaboration_type', 'internship',
  'deadline_on', (app.today_vn() + 25)::text)));
-- L-27 + B-09: hạn chót đúng hôm nay (giờ VN) vẫn hợp lệ
select test.remember('PT', public.create_business_problem(test.req('problem') || jsonb_build_object(
  'title', 'Bài toán hạn hôm nay', 'summary', 'Bài toán có hạn nhận kết nối là hôm nay',
  'description', repeat('Mô tả bài toán hạn hôm nay. ', 3), 'collaboration_type', 'other',
  'deadline_on', app.today_vn()::text)));
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P1')) = 'open', 'Bài toán mới đang mở');
select test.ok((select count(*) from public."PostContentItem" where post_id = test.id('P1') and content_kind in ('requirement', 'deliverable')) = 2,
               'Ghi yêu cầu + bàn giao');
select test.err($$select public.create_business_problem(jsonb_build_object('title','Hạn quá khứ','summary','Tóm tắt đủ dài','description',repeat('x',40),
                  'collaboration_type','other','deadline_on',(app.today_vn() - 1)::text))$$, '23514', 'L-27: thời hạn không được ở quá khứ (giờ VN)');
select test.err($$update public."BusinessProblem" set solve_status = 'solved' where id = test.id('P1')$$, '42501', 'solve_status do hệ thống cập nhật');
reset role;
select test.login('C2'); set role authenticated;
select test.remember('P2', public.create_business_problem(test.req('problem') || jsonb_build_object(
  'title', 'Phân tích dữ liệu khách hàng', 'summary', 'Phân khúc khách hàng thân thiết',
  'description', repeat('Mô tả bài toán phân tích dữ liệu. ', 3), 'collaboration_type', 'internship',
  'deadline_on', (app.today_vn() + 30)::text)));
do $$ declare i integer; begin
  for i in 1..5 loop
    perform test.remember('S' || i, public.create_business_problem(test.req('problem') || jsonb_build_object(
      'title', 'Bài toán thử quét spam ' || i, 'summary', 'Bài toán dùng để thử quét spam',
      'description', repeat('Mô tả bài toán thử quét spam. ', 3), 'collaboration_type', 'other',
      'deadline_on', (app.today_vn() + 15)::text)));
  end loop;
end $$;
reset role;
select test.login('A'); set role authenticated;
select test.err($$select public.create_business_problem(jsonb_build_object('title','SV đăng bài toán','summary','Tóm tắt đủ dài','description',repeat('x',40),
                  'collaboration_type','other','deadline_on',(app.today_vn() + 5)::text))$$, 'P0001', 'Sinh viên không đăng được bài toán');
reset role;
select test.logout(); set role anon;
select test.ok((select count(*) from public."BusinessProblem" where id = test.id('P1')) = 0, 'B-12: khách không đọc chi tiết bài toán chờ duyệt');
reset role;

-- ================================================================ 6. DUYỆT BÀI (L-01, L-02, T-01, T-02)
select test.login('A'); set role authenticated;
update public."PostReview" set status = 'approved' where post_id = test.id('PJ');
reset role;
select test.ok((select review_status from public."Post" where id = test.id('PJ')) = 'pending', 'Sinh viên không tự duyệt được (RLS)');

select test.login('L'); set role authenticated;
update public."PostReview" set status = 'approved' where post_id = test.id('PJ') and status = 'pending';
update public."PostReview" set status = 'approved' where status = 'pending' and post_id in
  (select id from test.ids where name in ('P1','P2','P3','P4','P5','P6','PT','S1','S2','S3','S4','S5'));
select test.err($$update public."PostReview" set status = 'rejected' where post_id = test.id('PD') and status = 'pending'$$,
                '23514', 'Từ chối phải có lý do + ghi chú');
select test.err($$update public."PostReview" set status = 'rejected', reason_option_id = test.reason('connection_rejection','other'), reason_note = 'x'
                  where post_id = test.id('PD') and status = 'pending'$$, '23514', 'Lý do phải thuộc nhóm từ chối bài đăng');
update public."PostReview" set status = 'rejected', reason_option_id = test.reason('post_rejection','insufficient_evidence'),
       reason_note = 'Bổ sung số liệu thực nghiệm', allow_resubmit = true where post_id = test.id('PD') and status = 'pending';
select public.review_post(test.id('PA'), 'reject', test.reason('post_rejection','duplicate_topic'), 'Trùng đề tài đã nghiệm thu', false);
reset role;
select test.ok((select review_status = 'approved' and published_at is not null from public."Post" where id = test.id('PJ')),
               'Duyệt -> Post đã đăng, có published_at');
select test.ok((select reviewer_id from public."PostReview" where post_id = test.id('PJ')) = test.id('L'), 'Ghi người duyệt');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'review_approved' and post_id = test.id('PJ')),
               'Người quản lý bài nhận thông báo đã duyệt');
select test.ok((select review_status from public."Post" where id = test.id('PD')) = 'rejected', 'Từ chối -> Post bị từ chối');
select test.ok((select review_status from public."Post" where id = test.id('PA')) = 'rejected', 'T-01: review_post chốt được lượt đang chờ');

-- T-02: gửi duyệt lại -> mọi giảng viên nhận thông báo
select test.login('A'); set role authenticated;
insert into public."PostReview" (post_id, submitted_by, submission_no) values (test.id('PD'), test.id('A'), 1);
select test.ok((select max(submission_no) from public."PostReview" where post_id = test.id('PD')) = 2, 'Gửi duyệt lại -> lượt số 02');
select test.ok((select review_status from public."Post" where id = test.id('PD')) = 'pending', 'Gửi lại -> chờ duyệt');
select test.err($$insert into public."PostReview" (post_id, submitted_by, submission_no) values (test.id('PD'), test.id('A'), 1)$$,
                '23514', 'Không gửi lại khi đang chờ duyệt');
select test.err($$insert into public."PostReview" (post_id, submitted_by, submission_no) values (test.id('PA'), test.id('A'), 1)$$,
                '23514', 'Không gửi lại khi giảng viên không cho phép');
select test.err($$select public.update_post(test.id('PA'), jsonb_build_object('title','Bài báo EduBot','summary','Bài báo hội nghị về EduBot',
                  'description',repeat('Nội dung bài báo khoa học. ',3),'resubmit',true))$$,
                '23514', 'L-02: "Lưu và gửi lại" vẫn tôn trọng quyết định không cho gửi lại');
select test.err($$insert into public."PostReview" (post_id, submitted_by, submission_no) values (test.id('PJ'), test.id('A'), 1)$$,
                '23514', 'Bài đã duyệt không tự gửi duyệt lại (sửa bài mới mở lượt mới)');
reset role;
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('L') and type = 'review_resubmitted' and post_id = test.id('PD')),
               'T-02: giảng viên nhận thông báo bài gửi duyệt lại');
select test.login('L'); set role authenticated;
update public."PostReview" set status = 'approved' where post_id = test.id('PD') and status = 'pending';
reset role;

-- L-02: sửa bài đã duyệt -> lượt duyệt mới, bài tạm rời danh sách công khai, giữ published_at
select test.logout();
select test.remember('PJ_PUBLISHED', (select md5(published_at::text)::uuid from public."Post" where id = test.id('PJ')));
select test.login('A'); set role authenticated;
select public.update_post(test.id('PJ'), jsonb_build_object('title', 'EduBot: trợ lý học tập v2', 'summary', 'Chatbot hỗ trợ sinh viên tra cứu học vụ',
  'description', repeat('Mô tả chi tiết dự án EduBot. ', 3), 'project_form', 'graduation_project', 'advisor_id', test.id('L'),
  'tag_ids', jsonb_build_array(test.tag('tri-tue-nhan-tao-ai'), test.tag('python'))));
reset role;
select test.ok((select title = 'EduBot: trợ lý học tập v2' and review_status = 'pending' from public."Post" where id = test.id('PJ')),
               'L-02: sửa bài đã duyệt -> quay về chờ duyệt');
select test.ok((select max(submission_no) from public."PostReview" where post_id = test.id('PJ')) = 2, 'L-02: mở lượt duyệt số 02');
select test.ok((select md5(published_at::text)::uuid from public."Post" where id = test.id('PJ')) = test.id('PJ_PUBLISHED'), 'L-02: giữ nguyên ngày đăng');
select test.ok((select count(*) from public."PostTag" where post_id = test.id('PJ')) = 2, 'Sửa bài thay toàn bộ nhãn');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('L') and type = 'review_resubmitted' and post_id = test.id('PJ')),
               'L-02 + T-02: giảng viên được báo bài sửa chờ duyệt lại');
select test.logout(); set role anon;
select test.ok((select count(*) from public."Post" where id = test.id('PJ')) = 0, 'L-02: bài đang chờ duyệt lại rời danh sách công khai');
reset role;

-- T-01: giảng viên duyệt, gỡ duyệt (bắt buộc lý do), duyệt lại; lịch sử các lượt giữ nguyên
select test.login('L'); set role authenticated;
select public.review_post(test.id('PJ'), 'approve');
select test.err($$select public.review_post(test.id('PJ'), 'approve')$$, '23514', 'T-01: không duyệt lại bài đang ở trạng thái đã duyệt');
select test.err($$select public.review_post(test.id('PJ'), 'reject')$$, '23514', 'T-01: gỡ duyệt bắt buộc lý do + nhận xét');
select public.review_post(test.id('PJ'), 'reject', test.reason('post_rejection','invalid_format'), 'Cần bổ sung minh chứng', true);
reset role;
select test.ok((select review_status from public."Post" where id = test.id('PJ')) = 'rejected', 'T-01: gỡ duyệt -> bài bị từ chối');
select test.ok((select staff_initiated and submission_no = 3 from public."PostReview"
                 where post_id = test.id('PJ') order by submission_no desc limit 1), 'T-01: gỡ duyệt là một lượt mới do giảng viên mở');
select test.ok((select count(*) from public."PostReview" where post_id = test.id('PJ')) = 3, 'T-01: lịch sử các lượt trước giữ nguyên');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'review_rejected'
                        and post_id = test.id('PJ') and title = 'Bài đăng bị gỡ duyệt'), 'T-01: tác giả nhận thông báo bị gỡ duyệt');
select test.ok(not exists (select 1 from public."Notification" where recipient_id = test.id('L') and type = 'review_resubmitted'
                            and post_id = test.id('PJ') and dedupe_key = 'resubmit_' || test.id('PJ') || '_3'), 'T-02: lượt do giảng viên mở không báo giảng viên');
select test.login('L'); set role authenticated;
select public.review_post(test.id('PJ'), 'approve');
reset role;
select test.ok((select review_status from public."Post" where id = test.id('PJ')) = 'approved', 'T-01: duyệt lại bài đã từ chối');
select test.login('A'); set role authenticated;
select test.err($$select public.review_post(test.id('PD'), 'approve')$$, '42501', 'T-01: sinh viên không duyệt được');
reset role;

-- L-25: quyền quản lý đi theo trưởng nhóm hiện tại
select test.login('A'); set role authenticated;
select public.transfer_team_leadership(test.id('TEAM_A'), test.id('B'));
reset role;
select test.login('B'); set role authenticated;
select public.update_post(test.id('PD'), jsonb_build_object('title', 'EduBot bản demo', 'summary', 'Bản demo chạy trên web (cập nhật)',
  'description', repeat('Sản phẩm demo của EduBot. ', 3), 'advisor_id', test.id('L')));
reset role;
select test.ok((select summary from public."Post" where id = test.id('PD')) = 'Bản demo chạy trên web (cập nhật)', 'L-25: trưởng nhóm mới quản lý được sản phẩm');
select test.login('A'); set role authenticated;
select test.err($$select public.update_post(test.id('PD'), jsonb_build_object('title','A sửa','summary','Tóm tắt đủ dài','description',repeat('x',40)))$$,
                'P0002', 'L-25: người đăng cũ không còn quản lý sau khi chuyển quyền');
reset role;
select test.login('B'); set role authenticated;
select public.transfer_team_leadership(test.id('TEAM_A'), test.id('A'));
reset role;
select test.login('L'); set role authenticated;
update public."PostReview" set status = 'approved' where post_id = test.id('PD') and status = 'pending';
reset role;

select test.login('B'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('PJ')) = 1, 'Bài đã duyệt hiển thị cho người khác');
reset role;
select test.logout(); set role anon;
select test.ok((select count(*) from public."Post" where id in (test.id('PJ'), test.id('P1'))) = 2, 'Khách (anon) đọc được bài đã duyệt');
select test.ok((select count(*) from public."PortfolioItem" where id = test.id('PJ')) = 1, 'B-12: khách đọc chi tiết sản phẩm đã duyệt');
select test.ok((select count(*) from public."Post" where id = test.id('PA')) = 0, 'Khách không thấy bài bị từ chối');
reset role;

-- ================================================================ 7. XÓA HẲN BÀI CHỜ DUYỆT (B-10)
select test.login('A'); set role authenticated;
select test.remember('PZ', public.create_portfolio_item(test.req('item') || jsonb_build_object('post_type','product','team_id',test.id('TEAM_A'),
  'title','Sản phẩm sẽ xóa','summary','Sản phẩm dùng để thử xóa hẳn','description',repeat('Mô tả sản phẩm thử xóa. ',3))));
insert into public."Attachment" (post_id, attachment_kind, label, file_name, storage_path, mime_type, size_bytes, uploaded_by)
values (test.id('PZ'), 'post_file', 'Ảnh', 'anh.png', test.id('PZ') || '/anh.png', 'image/png', 2048, test.id('A'));
reset role;
select test.login('L'); set role authenticated;
select public.review_post(test.id('PZ'), 'reject', test.reason('post_rejection','invalid_format'), 'Sai định dạng', true);
reset role;
select test.login('A'); set role authenticated;
select public.update_post(test.id('PZ'), jsonb_build_object('title','Sản phẩm sẽ xóa','summary','Sản phẩm dùng để thử xóa hẳn',
  'description',repeat('Mô tả sản phẩm thử xóa. ',3),'resubmit',true));
reset role;
select test.ok((select review_status from public."Post" where id = test.id('PZ')) = 'pending', 'L-02: "Lưu và gửi lại" bài bị từ chối -> chờ duyệt');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('L') and post_id = test.id('PZ')), 'Giảng viên có thông báo về bài');
select test.login('B'); set role authenticated;
select test.err($$select public.delete_pending_post(test.id('PZ'))$$, 'P0002', 'B-10: thành viên thường không xóa được bài của nhóm');
reset role;
select test.login('A'); set role authenticated;
select test.err($$select public.delete_pending_post(test.id('PJ'))$$, '23514', 'B-10: chỉ xóa hẳn bài đang chờ duyệt');
select test.ok(public.delete_pending_post(test.id('PZ')) = array[test.id('PZ') || '/anh.png'], 'B-10: trả đường dẫn tệp để xóa khỏi Storage');
select test.ok((select count(*) from public."PostDeletionLog" where post_id = test.id('PZ')) = 1, 'B-10: người đăng còn 1 dòng lịch sử "Đã xóa"');
reset role;
select test.ok((select count(*) from public."Post" where id = test.id('PZ')) = 0, 'B-10: bài bị xóa hẳn');
select test.ok((select count(*) from public."PostReview" where post_id = test.id('PZ')) = 0, 'B-10: không còn lượt duyệt nào');
select test.ok((select count(*) from public."Notification" where post_id = test.id('PZ')) = 0, 'B-10: giảng viên không còn thông báo nào về bài');
select test.login('L'); set role authenticated;
select test.ok((select count(*) from public."ModerationQueue" where post_id = test.id('PZ')) = 0, 'B-10: bài không còn trong hàng đợi duyệt');
reset role;
select test.login('B'); set role authenticated;
select test.ok((select count(*) from public."PostDeletionLog" where post_id = test.id('PZ')) = 0, 'B-10: người khác không đọc được lịch sử xóa');
reset role;

-- ================================================================ 8. TÌM KIẾM
select test.login('D'); set role authenticated;
select test.ok((select count(*) from public."Post" p join public."PostTag" t on t.post_id = p.id
                 where t.tag_id = test.tag('tri-tue-nhan-tao-ai') and p.id in (test.id('PJ'), test.id('P1'), test.id('PD'))) = 2,
               'Lọc theo nhãn lĩnh vực (1 project + 1 bài toán)');
select test.ok((select count(*) from public."Post" where id in (test.id('P1'), test.id('P2'), test.id('P3'), test.id('P4'))
                   and search_tsv @@ to_tsquery('simple', app.f_unaccent('goi & y'))) = 1,
               'Tìm từ khóa không dấu "goi y" ra bài toán có dấu');
select test.ok(exists (select 1 from public.search_students('sinh vien b') where id = test.id('B')), 'L-30: tìm sinh viên theo tên không dấu');
select test.ok(exists (select 1 from public.search_students('24520009') where id = test.id('D')), 'L-30: tìm sinh viên theo MSSV');
select test.ok(exists (select 1 from public.search_students('24520002@GM.uit.edu.vn') where id = test.id('B')), 'L-30: tìm theo email (khớp chính xác, không phân biệt hoa thường)');
select test.ok(not exists (select 1 from public.search_students('24520002@gm') where id = test.id('B')), 'L-30: một phần email không ra kết quả');
select test.ok((select count(*) from public.search_students('a')) = 0, 'Chuỗi tìm < 2 ký tự không trả kết quả');
reset role;
select test.login('C'); set role authenticated;
select test.err($$select * from public.search_students('sinh vien')$$, '42501', 'L-30: chỉ sinh viên được tìm sinh viên');
reset role;

-- U-07: ô tìm kiếm khớp cả tên chủ bài (frontend: textSearch('search_tsv', từ khóa bỏ dấu) = plainto_tsquery)
select test.ok((select search_owner from public."Post" where id = test.id('P1')) = 'Công ty Cổ phần C',
               'U-07: bài toán mang tên doanh nghiệp để tìm kiếm');
select test.ok((select search_tsv @@ plainto_tsquery('simple', 'cong ty co phan c') from public."Post" where id = test.id('P1')),
               'U-07: tìm tên doanh nghiệp không dấu ra bài toán');
select test.ok((select count(*) from public."Post" where id in (test.id('P1'), test.id('P2'))
                   and search_tsv @@ plainto_tsquery('simple', 'momo')) = 1,
               'U-07: tên doanh nghiệp chỉ khớp bài của doanh nghiệp đó');
select test.ok((select count(*) from public."Post" where id in (test.id('PJ'), test.id('PD'), test.id('PA'))
                   and search_tsv @@ plainto_tsquery('simple', 'nhom ai uit')) = 3,
               'U-07: tìm theo tên nhóm ra mọi sản phẩm của nhóm');
select test.ok((select search_tsv @@ plainto_tsquery('simple', 'sinh vien b') from public."Post" where id = test.id('PJ')),
               'U-07: tìm theo tên thành viên đang hoạt động ra sản phẩm của nhóm');
select test.ok((select search_tsv @@ plainto_tsquery('simple', 'ke tu xung') from public."Post" where id = test.id('PI')),
               'U-07: tìm theo tên sinh viên ra sản phẩm cá nhân (U-03)');

-- Tên chủ bài theo kịp thay đổi; chạy trong giao dịch rồi hoàn tác để không ảnh hưởng các phần sau
begin;
create temp table u07_before on commit drop as
  select id, updated_at from public."Post" where id in (test.id('PJ'), test.id('PA'), test.id('P1'), test.id('PI'));
select test.login('X'); set role authenticated;
with u as (update public."Post" set search_owner = 'tu khoa nhoi' where id = test.id('PI') returning search_owner)
select test.ok((select search_owner from u) = 'Kẻ tự xưng', 'U-07: người đăng không tự ghi được search_owner');
reset role;
select test.login('A'); set role authenticated;
update public."StudentTeam" set name = 'EduBot Lab (test)' where id = test.id('TEAM_A');
reset role;
select test.ok((select search_tsv @@ plainto_tsquery('simple', 'edubot lab') and not search_tsv @@ plainto_tsquery('simple', 'nhom ai uit')
                  from public."Post" where id = test.id('PA')),
               'U-07: đổi tên nhóm -> tìm được theo tên mới, tên cũ không còn khớp');
select test.login('A2'); set role authenticated;
select public.join_team_by_code('UIT-AITEAM01');
reset role;
select test.ok((select search_tsv @@ plainto_tsquery('simple', 'sinh vien a2') from public."Post" where id = test.id('PJ')),
               'U-07: thành viên mới vào nhóm -> sản phẩm của nhóm tìm được theo tên người đó');
select test.login('A2'); set role authenticated;
update public."TeamMember" set membership_status = 'left' where team_id = test.id('TEAM_A') and profile_id = test.id('A2');
reset role;
select test.ok(not (select search_tsv @@ plainto_tsquery('simple', 'sinh vien a2') from public."Post" where id = test.id('PJ')),
               'U-07: thành viên rời nhóm -> không còn khớp sản phẩm của nhóm');
select test.login('C'); set role authenticated;
update public."Company" set name = 'Tập đoàn Đổi Tên' where owner_id = test.id('C');
reset role;
select test.ok((select search_tsv @@ plainto_tsquery('simple', 'tap doan doi ten') and not search_tsv @@ plainto_tsquery('simple', 'co phan')
                  from public."Post" where id = test.id('P1')),
               'U-07: đổi tên doanh nghiệp -> bài toán tìm được theo tên mới');
select test.login('X'); set role authenticated;
update public."Profile" set full_name = 'Nguyễn Tự Xưng' where id = test.id('X');
reset role;
select test.ok((select search_tsv @@ plainto_tsquery('simple', 'nguyen tu xung') from public."Post" where id = test.id('PI')),
               'U-07: sinh viên đổi họ tên -> sản phẩm cá nhân tìm được theo tên mới');
select test.logout();
update public."Profile" set is_active = false where id = test.id('B');
select test.ok(not (select search_tsv @@ plainto_tsquery('simple', 'sinh vien b') from public."Post" where id = test.id('PJ')),
               'U-07: tài khoản bị khóa không còn tìm được theo tên');
select test.ok(not exists (select 1 from u07_before b join public."Post" p using (id) where p.updated_at is distinct from b.updated_at),
               'U-07: tính lại tên chủ bài không đổi ngày cập nhật của bài');
rollback;

-- ================================================================ 9. GỬI YÊU CẦU KẾT NỐI
-- L-03: chỉ trưởng nhóm đại diện nhóm gửi
select test.login('B'); set role authenticated;
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, team_id, direction, requested_by) values (test.id('P1'),'team',test.id('TEAM_A'),'team_to_company',test.id('B'))$$,
                '42501', 'L-03: thành viên thường không gửi kết nối thay nhóm');
reset role;
select test.login('A'); set role authenticated;
select test.remember('CR_TEAM1', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, team_id, item_id, direction, requested_by, message, technical_proposal)
values (test.id('CR_TEAM1'), test.id('P1'), 'team', test.id('TEAM_A'), test.id('PJ'), 'team_to_company', test.id('A'), 'Nhóm muốn thực hiện', 'Đề xuất ban đầu');
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR_TEAM1')) = 'pending', 'L-03: trưởng nhóm gửi được yêu cầu theo nhóm');
select test.ok((select company_id from public."ConnectionRequest" where id = test.id('CR_TEAM1')) = (select id from public."Company" where owner_id = test.id('C')),
               'L-15: company_id lấy từ bài toán');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, team_id, direction, requested_by) values (test.id('P1'),'team',test.id('TEAM_A'),'team_to_company',test.id('A'))$$,
                '23505', 'Không gửi trùng yêu cầu đang chờ (cùng nhóm, cùng bài toán)');
reset role;
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'connection_received'
                        and connection_id = test.id('CR_TEAM1')), 'Doanh nghiệp nhận thông báo yêu cầu mới');

-- B-08 / L-20: không còn giới hạn số đề xuất đang chờ
select test.login('A'); set role authenticated;
select test.remember('CR_IND_A', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by, context_goal)
values (test.id('CR_IND_A'), test.id('P2'), 'individual', test.id('A'), 'team_to_company', test.id('A'), 'Muốn làm cá nhân');
select test.remember('CR_IND_A3', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by)
values (test.id('CR_IND_A3'), test.id('P3'), 'individual', test.id('A'), 'team_to_company', test.id('A'));
select test.remember('CR_IND_A4', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by)
values (test.id('CR_IND_A4'), test.id('P4'), 'individual', test.id('A'), 'team_to_company', test.id('A'));
select test.ok((select count(*) from public."ConnectionRequest" where requested_by = test.id('A') and status = 'pending'
                   and id in (test.id('CR_TEAM1'), test.id('CR_IND_A'), test.id('CR_IND_A3'), test.id('CR_IND_A4'))) = 4,
               'B-08: gửi 3 đề xuất trở lên không còn bị chặn');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, applicant_id, direction, requested_by) values (test.id('P5'),'individual',test.id('B'),'team_to_company',test.id('A'))$$,
                '42501', 'Kết nối cá nhân phải do chính sinh viên đó gửi');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, team_id, direction, requested_by) values (test.id('P5'),'team',test.id('TEAM_A2'),'team_to_company',test.id('A'))$$,
                '42501', 'Không gửi thay mặt nhóm mình không làm trưởng nhóm');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, applicant_id, direction, requested_by, expires_at) values (test.id('P5'),'individual',test.id('A'),'team_to_company',test.id('A'), now() + interval '400 days')$$,
                '23514', 'Thời hạn phản hồi phải nằm trong các lựa chọn cho phép');
reset role;

select test.logout();
update public."BusinessProblem" set deadline_on = app.today_vn() - 1 where id = test.id('P5');
select test.login('D'); set role authenticated;
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, applicant_id, direction, requested_by) values (test.id('P5'),'individual',test.id('D'),'team_to_company',test.id('D'))$$,
                '23514', 'B-09: bài toán quá hạn (giờ VN) không nhận kết nối');
select test.remember('CR_D_PT', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by)
values (test.id('CR_D_PT'), test.id('PT'), 'individual', test.id('D'), 'team_to_company', test.id('D'));
reset role;
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR_D_PT')) = 'pending', 'L-27: bài toán hạn hôm nay vẫn nhận kết nối');
select test.logout();
update public."BusinessProblem" set deadline_on = app.today_vn() + 25 where id = test.id('P5');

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

-- L-29: doanh nghiệp mời nhóm -> mọi thành viên nhận thông báo
select test.login('C2'); set role authenticated;
select test.remember('CR_INV_TEAM', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, team_id, direction, requested_by, message)
values (test.id('CR_INV_TEAM'), test.id('P2'), 'team', test.id('TEAM_A'), 'company_to_team', test.id('C2'), 'Mời nhóm phân tích dữ liệu');
reset role;
select test.ok((select count(distinct recipient_id) from public."Notification" where connection_id = test.id('CR_INV_TEAM')
                   and type = 'connection_received' and recipient_id in (test.id('A'), test.id('B'))) = 2,
               'L-29: mọi thành viên nhóm nhận thông báo lời mời kết nối');

-- L-15: doanh nghiệp kết nối thẳng tới sản phẩm
select test.login('C2'); set role authenticated;
select test.remember('CR_PROD', gen_random_uuid());
insert into public."ConnectionRequest" (id, item_id, direction, requested_by, message)
values (test.id('CR_PROD'), test.id('PD'), 'company_to_team', test.id('C2'), 'MoMo quan tâm tới sản phẩm EduBot bản demo');
select test.err($$insert into public."ConnectionRequest" (item_id, direction, requested_by, message) values (test.id('PD'), 'company_to_team', test.id('C2'), 'Gửi trùng tới sản phẩm')$$,
                '23505', 'L-15: một doanh nghiệp chỉ có một yêu cầu đang mở với một sản phẩm');
select test.err($$insert into public."ConnectionRequest" (item_id, direction, requested_by, message) values (test.id('PA'), 'company_to_team', test.id('C2'), 'Sản phẩm chưa duyệt')$$,
                '23514', 'L-15: chỉ kết nối tới sản phẩm đã duyệt');
reset role;
select test.ok((select problem_id is null and team_id = test.id('TEAM_A') and company_id = (select id from public."Company" where owner_id = test.id('C2'))
                  from public."ConnectionRequest" where id = test.id('CR_PROD')), 'L-15: kết nối sản phẩm không có bài toán, gửi tới nhóm sở hữu');
select test.ok((select count(distinct recipient_id) from public."Notification" where connection_id = test.id('CR_PROD')
                   and type = 'connection_received' and recipient_id in (test.id('A'), test.id('B'))) = 2,
               'L-15 + L-29: mọi thành viên nhóm sở hữu nhận thông báo');
select test.login('A'); set role authenticated;
select test.err($$insert into public."ConnectionRequest" (item_id, direction, requested_by, message) values (test.id('PD'), 'company_to_team', test.id('A'), 'Sinh viên kết nối sản phẩm')$$,
                '42501', 'L-15: chỉ doanh nghiệp kết nối thẳng tới sản phẩm');
reset role;

-- U-03: doanh nghiệp kết nối tới sản phẩm cá nhân -> yêu cầu gửi tới chính sinh viên đăng sản phẩm
select test.login('C2'); set role authenticated;
select test.remember('CR_PI', gen_random_uuid());
insert into public."ConnectionRequest" (id, item_id, direction, requested_by, message)
values (test.id('CR_PI'), test.id('PI'), 'company_to_team', test.id('C2'), 'Doanh nghiệp quan tâm tới ứng dụng ghi chú');
select test.err($$insert into public."ConnectionRequest" (item_id, direction, requested_by, message) values (test.id('PI'), 'company_to_team', test.id('C2'), 'Gửi trùng tới sản phẩm cá nhân')$$,
                '23505', 'U-03: một doanh nghiệp chỉ có một yêu cầu đang mở với một sản phẩm cá nhân');
reset role;
select test.ok((select applicant_type = 'individual' and applicant_id = test.id('X') and team_id is null and problem_id is null
                  from public."ConnectionRequest" where id = test.id('CR_PI')), 'U-03: kết nối tới sản phẩm cá nhân gửi tới sinh viên đăng sản phẩm');
select test.ok((select title = 'Doanh nghiệp muốn kết nối với sản phẩm của bạn' and link_path = '/connections?open=' || test.id('CR_PI')
                  from public."Notification" where recipient_id = test.id('X') and type = 'connection_received'
                   and connection_id = test.id('CR_PI')), 'U-01 + U-03: sinh viên nhận thông báo, bấm vào mở thẳng popup kết nối');
select test.login('A'); set role authenticated;
select test.ok((select count(*) from public."ConnectionRequest" where id = test.id('CR_PI')) = 0, 'U-03: sinh viên khác không thấy kết nối này');
reset role;
select test.login('X'); set role authenticated;
select test.ok((select title = 'Ứng dụng ghi chú cá nhân (test)' and target = 'product'
                       and applicant_name = (select full_name from public."Profile" where id = test.id('X'))
                  from public."ConnectionDashboard" where id = test.id('CR_PI')), 'U-03: sinh viên thấy kết nối trên dashboard');
update public."ConnectionRequest" set status = 'rejected', reason_option_id = test.reason('connection_rejection','resource_mismatch'),
       reason_note = 'Chưa sắp xếp được thời gian' where id = test.id('CR_PI');
reset role;
select test.ok((select status = 'rejected' and responded_by = test.id('X') from public."ConnectionRequest" where id = test.id('CR_PI')),
               'U-03: sinh viên tự phản hồi kết nối tới sản phẩm cá nhân');
select test.ok((select link_path from public."Notification" where recipient_id = test.id('C2') and type = 'connection_rejected'
                 and connection_id = test.id('CR_PI')) = '/connections?open=' || test.id('CR_PI') || '&tab=description',
               'U-01: thông báo kết nối bị từ chối mở popup ở thẻ mô tả');

-- ================================================================ 10. RÚT, SỬA, PHẢN HỒI
select test.login('B'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'withdrawn' where id = test.id('CR_TEAM1')$$, '42501',
                'L-03: thành viên thường không rút yêu cầu của nhóm');
reset role;
select test.login('A'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_TEAM1')$$, '42501', 'Phía gửi không tự chấp nhận yêu cầu');
update public."ConnectionRequest" set status = 'withdrawn' where id = test.id('CR_IND_A3');
reset role;
select test.ok((select status = 'withdrawn' and ended_at is not null and ended_by = test.id('A') from public."ConnectionRequest" where id = test.id('CR_IND_A3')),
               'L-07: yêu cầu đã rút giữ lại với trạng thái withdrawn');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'connection_withdrawn'
                        and connection_id = test.id('CR_IND_A3')), 'Bên nhận được báo yêu cầu đã rút');

-- L-06: sửa nội dung yêu cầu đang chờ, gửi lại
select test.login('B'); set role authenticated;
select test.err($$select public.update_connection_request(test.id('CR_TEAM1'), '{"technical_proposal":"B sửa"}')$$, '42501',
                'L-06: thành viên thường không sửa yêu cầu của nhóm');
reset role;
select test.login('C'); set role authenticated;
select test.err($$select public.update_connection_request(test.id('CR_TEAM1'), '{"technical_proposal":"DN sửa"}')$$, '42501',
                'L-06: bên nhận không sửa được yêu cầu');
reset role;
select test.logout();
select test.remember('CR_TEAM1_EXP', (select md5(expires_at::text)::uuid from public."ConnectionRequest" where id = test.id('CR_TEAM1')));
select test.login('A'); set role authenticated;
select test.err($$update public."ConnectionRequest" set technical_proposal = 'Sửa thẳng' where id = test.id('CR_TEAM1')$$, '42501',
                'L-06: không sửa thẳng nội dung (phải qua chức năng Chỉnh sửa yêu cầu)');
select public.update_connection_request(test.id('CR_TEAM1'), '{"technical_proposal":"Đề xuất kỹ thuật v2","resources_support":"GPU"}');
reset role;
select test.ok((select technical_proposal = 'Đề xuất kỹ thuật v2' and resources_support = 'GPU' and message = 'Nhóm muốn thực hiện'
                   and revision_no = 1 and revised_at is not null from public."ConnectionRequest" where id = test.id('CR_TEAM1')),
               'L-06: lưu nội dung mới, tăng số lần sửa, giữ trường không gửi');
select test.ok((select md5(expires_at::text)::uuid from public."ConnectionRequest" where id = test.id('CR_TEAM1')) <> test.id('CR_TEAM1_EXP'),
               'L-06: gửi lại -> tính lại thời hạn phản hồi');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'connection_updated'
                        and connection_id = test.id('CR_TEAM1')), 'L-06: bên nhận được báo yêu cầu đã cập nhật');

select test.login('C2'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'rejected' where id = test.id('CR_IND_A')$$, '23514', 'Từ chối kết nối cần lý do + ghi chú');
select test.err($$update public."ConnectionRequest" set status = 'rejected', reason_option_id = test.reason('post_rejection','other'), reason_note = 'x' where id = test.id('CR_IND_A')$$,
                '23514', 'Lý do phải thuộc nhóm từ chối kết nối');
update public."ConnectionRequest" set status = 'rejected', reason_option_id = test.reason('connection_rejection','resource_mismatch'),
       reason_note = 'Cần người có kinh nghiệm SQL hơn' where id = test.id('CR_IND_A');
reset role;
select test.ok((select status = 'rejected' and responded_by = test.id('C2') and phase is null from public."ConnectionRequest" where id = test.id('CR_IND_A')),
               'Doanh nghiệp từ chối có lý do');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'connection_rejected'), 'Người gửi nhận thông báo bị từ chối');

-- ================================================================ 11. TIẾN TRÌNH 3 GIAI ĐOẠN (L-04) + HOÀN THÀNH (L-05)
select test.login('C'); set role authenticated;
update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_TEAM1');
reset role;
select test.ok((select status = 'in_progress' and phase = 'proposal_review' and started_at is not null and proposal_approved_at is null
                   and expected_end_at::date = (started_at + interval '60 days')::date from public."ConnectionRequest" where id = test.id('CR_TEAM1')),
               'L-04: chấp nhận -> đang triển khai, giai đoạn Chờ phê duyệt proposal');
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P1')) = 'in_progress', 'Bài toán -> đang thực hiện');
select test.ok((select count(*) from public."ConnectionParticipant" where connection_id = test.id('CR_TEAM1')) = 4,
               'Người tham gia: 2 thành viên + đại diện doanh nghiệp + GVHD của sản phẩm');
select test.ok((select count(*) from public."ConnectionMilestone" where connection_id = test.id('CR_TEAM1')) = 0,
               'L-04: chưa có mốc tiến độ khi proposal chưa được duyệt');
select test.ok((select count(distinct recipient_id) from public."Notification" where connection_id = test.id('CR_TEAM1') and type = 'connection_accepted'
                   and recipient_id in (test.id('A'), test.id('B'))) = 2, 'Phía nhóm nhận thông báo được chấp nhận');
select test.login('A2'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_INV_A2')$$, '23505', 'Bài toán đã có kết nối đang thực hiện thì không nhận thêm');
reset role;
select test.login('C'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_IND_A4')$$, '23514', 'Sinh viên đang thực hiện một đề tài khác thì không nhận thêm');
-- U-91: bên nhận xem được ai đang bận trước khi bấm chấp nhận; chỉ người của kết nối / thành viên nhóm hỏi được
select test.ok((select array_agg(profile_id) from public.list_busy_members(test.id('CR_IND_A4'))) = array[test.id('A')],
               'U-91: doanh nghiệp thấy sinh viên của yêu cầu đang chờ đang tham gia kết nối khác');
select test.err($$select * from public.list_busy_members(p_team => test.id('TEAM_A'))$$, '42501',
                'U-91: người ngoài nhóm không hỏi được thành viên đang bận của nhóm');
reset role;
-- U-91: đang tham gia kết nối thì không gửi yêu cầu mới (cá nhân / nhóm có thành viên đang bận)
select test.login('A'); set role authenticated;
select test.ok((select count(*) from public.list_busy_members(p_team => test.id('TEAM_A'))
                 where profile_id in (test.id('A'), test.id('B'))) = 2,
               'U-91: trưởng nhóm thấy các thành viên đang tham gia kết nối khác');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, applicant_id, direction, requested_by) values (test.id('P5'),'individual',test.id('A'),'team_to_company',test.id('A'))$$,
                '23514', 'U-91: sinh viên đang tham gia kết nối không gửi được yêu cầu cá nhân mới');
select test.err($$insert into public."ConnectionRequest" (problem_id, applicant_type, team_id, direction, requested_by) values (test.id('P5'),'team',test.id('TEAM_A'),'team_to_company',test.id('A'))$$,
                '23514', 'U-91: nhóm có thành viên đang tham gia kết nối khác không gửi được yêu cầu');
reset role;
select test.login('A2'); set role authenticated;
select test.ok(not exists (select 1 from public.list_busy_members()), 'U-91: sinh viên không bận thì danh sách trống');
begin;
select test.remember('CR_U91', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by)
values (test.id('CR_U91'), test.id('P5'), 'individual', test.id('A2'), 'team_to_company', test.id('A2'));
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR_U91')) = 'pending', 'U-91: sinh viên không bận gửi yêu cầu bình thường');
rollback;
reset role;
select test.login('C'); set role authenticated;
select test.err($$update public."ConnectionRequest" set expected_end_at = now() + interval '200 days' where id = test.id('CR_TEAM1')$$,
                '42501', 'Mốc thời gian của vòng đời do hệ thống quản lý (không tự gia hạn)');
reset role;

-- giai đoạn 1: doanh nghiệp phê duyệt proposal
select test.login('A'); set role authenticated;
select test.err($$update public."ConnectionRequest" set phase = 'execution' where id = test.id('CR_TEAM1')$$, '42501', 'L-04: sinh viên không tự phê duyệt proposal');
reset role;
select test.login('C'); set role authenticated;
select test.err($$update public."ConnectionRequest" set phase = 'closing' where id = test.id('CR_TEAM1')$$, '23514', 'L-04: không nhảy cóc giai đoạn');
update public."ConnectionRequest" set phase = 'execution' where id = test.id('CR_TEAM1');
reset role;
select test.ok((select phase = 'execution' and proposal_approved_at is not null from public."ConnectionRequest" where id = test.id('CR_TEAM1')),
               'L-04: doanh nghiệp phê duyệt proposal -> giai đoạn Thực hiện');
select test.ok((select string_agg(target_percent::text, ',' order by seq) from public."ConnectionMilestone" where connection_id = test.id('CR_TEAM1')) = '25,50,75,100',
               'L-04: tạo 4 mốc báo cáo 25/50/75/100');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('B') and type = 'connection_proposal_approved'
                        and connection_id = test.id('CR_TEAM1')), 'L-04: phía nhóm được báo proposal đã duyệt');

-- giai đoạn 2: trưởng nhóm báo cáo tiến độ; doanh nghiệp chỉ ghi giải ngân
select test.login('C'); set role authenticated;
select test.err($$update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 1$$, '42501',
                'L-04: doanh nghiệp không báo cáo tiến độ thay nhóm');
reset role;
select test.login('B'); set role authenticated;
select test.err($$update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 1$$, '42501',
                'L-04: thành viên thường không báo cáo tiến độ');
reset role;
select test.login('A'); set role authenticated;
select test.err($$update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 2$$, '23514', 'Báo cáo mốc theo thứ tự');
update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 1;
select test.err($$update public."ConnectionMilestone" set disbursement_amount_vnd = 1000 where connection_id = test.id('CR_TEAM1') and seq = 1$$, '42501',
                'Sinh viên không ghi giải ngân');
select test.err($$update public."ConnectionRequest" set phase = 'closing' where id = test.id('CR_TEAM1')$$, '23514', 'L-04: chưa báo cáo đủ mốc thì chưa hoàn tất giai đoạn thực hiện');
reset role;
select test.ok((select completed_by from public."ConnectionMilestone" where connection_id = test.id('CR_TEAM1') and seq = 1) = test.id('A'), 'Ghi người báo cáo mốc');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'connection_progress'
                        and connection_id = test.id('CR_TEAM1')), 'Doanh nghiệp được báo tiến độ');
select test.login('C'); set role authenticated;
select test.err($$update public."ConnectionMilestone" set disbursement_amount_vnd = 60000000 where connection_id = test.id('CR_TEAM1') and seq = 1$$,
                '23514', 'Tổng giải ngân không vượt kinh phí');
update public."ConnectionMilestone" set disbursement_amount_vnd = 20000000 where connection_id = test.id('CR_TEAM1') and seq = 1;
reset role;
select test.ok((select disbursement_amount_vnd from public."ConnectionMilestone" where connection_id = test.id('CR_TEAM1') and seq = 1) = 20000000,
               'Doanh nghiệp ghi giải ngân theo mốc');
select test.login('A'); set role authenticated;
update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 2;
update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 3;
update public."ConnectionMilestone" set status = 'completed' where connection_id = test.id('CR_TEAM1') and seq = 4;
update public."ConnectionRequest" set phase = 'closing' where id = test.id('CR_TEAM1');
reset role;
select test.ok((select phase from public."ConnectionRequest" where id = test.id('CR_TEAM1')) = 'closing', 'L-04: hoàn tất giai đoạn thực hiện -> Kết thúc');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'connection_execution_done'
                        and connection_id = test.id('CR_TEAM1')), 'L-04: doanh nghiệp được báo nhóm đã hoàn tất');

-- giai đoạn 3: doanh nghiệp hoàn thành, bắt buộc chấm sao (kiểm tra ở cuối giao dịch)
select test.login('C');
begin;
set local role authenticated;
set constraints all immediate;
select test.err($$update public."ConnectionRequest" set status = 'completed' where id = test.id('CR_TEAM1')$$, '23514',
                'L-05: hoàn thành mà không có đánh giá bị từ chối');
rollback;
select test.login('A'); set role authenticated;
select test.err($$select public.complete_connection(test.id('CR_TEAM1'), 5)$$, '42501', 'L-05: chỉ doanh nghiệp hoàn thành kết nối');
reset role;
select test.login('C'); set role authenticated;
select test.err($$select public.complete_connection(test.id('CR_TEAM1'), 6)$$, '23514', 'L-05: điểm đánh giá 1–5');
select public.complete_connection(test.id('CR_TEAM1'), 5, 'Nhóm làm việc chủ động', null, 'Tăng 18% chuyển đổi');
reset role;
select test.ok((select status = 'completed' and ended_at is not null and deliverable_name is null from public."ConnectionRequest"
                 where id = test.id('CR_TEAM1')), 'L-05: hoàn thành không bắt buộc tên sản phẩm bàn giao');
select test.ok((select rating from public."ConnectionReview" where connection_id = test.id('CR_TEAM1') and reviewer_side = 'company') = 5,
               'L-05: lưu đánh giá của doanh nghiệp');
select test.ok((select (payload ->> 'rating')::int from public."Notification" where recipient_id = test.id('B') and type = 'connection_completed'
                 and connection_id = test.id('CR_TEAM1')) = 5, 'L-05: sinh viên nhận thông báo kèm số sao');
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P1')) = 'solved', 'Bài toán -> đã giải quyết');
select test.login('C'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'cancelled' where id = test.id('CR_TEAM1')$$, '23514', 'Kết nối đã ở trạng thái cuối');
reset role;

-- ================================================================ 12. HỦY KẾT NỐI (L-16, B-05) + TỪ CHỐI PROPOSAL (L-04)
select test.login('C'); set role authenticated;
update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_IND_A4');
reset role;
select test.login('A'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'cancelled', reason_option_id = test.reason('connection_cancellation','scope_disagreement'), reason_note = 'Không thống nhất' where id = test.id('CR_IND_A4')$$,
                '23514', 'L-16: hủy kết nối phải có biên bản đính kèm');
insert into public."Attachment" (connection_id, attachment_kind, label, external_url, uploaded_by)
values (test.id('CR_IND_A4'), 'termination_agreement', 'Biên bản dừng hợp tác', 'https://drive.google.com/bien-ban', test.id('A'));
select test.err($$update public."ConnectionRequest" set status = 'cancelled', reason_option_id = test.reason('connection_rejection','other'), reason_note = 'x' where id = test.id('CR_IND_A4')$$,
                '23514', 'Lý do hủy phải thuộc nhóm hủy kết nối');
update public."ConnectionRequest" set status = 'cancelled', reason_option_id = test.reason('connection_cancellation','scope_disagreement'),
       reason_note = 'Không thống nhất phạm vi' where id = test.id('CR_IND_A4');
reset role;
select test.ok((select status = 'cancelled' and ended_by = test.id('A') from public."ConnectionRequest" where id = test.id('CR_IND_A4')), 'Sinh viên (cá nhân) hủy kết nối có lý do + biên bản');
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P4')) = 'open', 'Hủy -> bài toán mở lại');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'connection_cancelled'
                        and connection_id = test.id('CR_IND_A4')), 'Doanh nghiệp được báo kết nối bị hủy');

-- B-05: kết nối nhóm chỉ trưởng nhóm chấp nhận / hủy
select test.login('B'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_PROD')$$, '42501', 'B-05: thành viên thường không chấp nhận thay trưởng nhóm');
reset role;
select test.login('A'); set role authenticated;
update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_PROD');
reset role;
select test.ok((select status = 'in_progress' and expected_end_at::date = (started_at + interval '70 days')::date
                  from public."ConnectionRequest" where id = test.id('CR_PROD')), 'L-15: kết nối sản phẩm dùng thời gian dự kiến mặc định');
select test.login('C2'); set role authenticated;
update public."ConnectionRequest" set phase = 'execution' where id = test.id('CR_PROD');
select test.err($$update public."ConnectionMilestone" set disbursement_amount_vnd = 1000000 where connection_id = test.id('CR_PROD') and seq = 1$$,
                '23514', 'L-15: kết nối sản phẩm không ghi giải ngân theo mốc');
reset role;
select test.login('B'); set role authenticated;
insert into public."Attachment" (connection_id, attachment_kind, label, external_url, uploaded_by)
values (test.id('CR_PROD'), 'termination_agreement', 'Biên bản', 'https://drive.google.com/bb-prod', test.id('B'));
select test.err($$update public."ConnectionRequest" set status = 'cancelled', reason_option_id = test.reason('connection_cancellation','slow_progress'), reason_note = 'Chậm' where id = test.id('CR_PROD')$$,
                '42501', 'B-05: thành viên thường không hủy kết nối của nhóm');
reset role;
select test.login('A'); set role authenticated;
update public."ConnectionRequest" set status = 'cancelled', reason_option_id = test.reason('connection_cancellation','company_changed_priority'),
       reason_note = 'Doanh nghiệp đổi ưu tiên' where id = test.id('CR_PROD');
reset role;
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR_PROD')) = 'cancelled', 'B-05: trưởng nhóm hủy kết nối của nhóm');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C2') and type = 'connection_cancelled'
                        and connection_id = test.id('CR_PROD')), 'Doanh nghiệp được báo kết nối sản phẩm bị hủy');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('B') and type = 'connection_cancelled'
                        and connection_id = test.id('CR_PROD')), 'Thành viên khác trong nhóm cũng được báo');

-- L-04: doanh nghiệp từ chối proposal
select test.login('A'); set role authenticated;
update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_INV_TEAM');
reset role;
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P2')) = 'in_progress', 'Trưởng nhóm chấp nhận lời mời của doanh nghiệp');
select test.login('C2'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'rejected' where id = test.id('CR_INV_TEAM')$$, '23514', 'L-04: từ chối proposal bắt buộc lý do');
update public."ConnectionRequest" set status = 'rejected', reason_option_id = test.reason('connection_rejection','misaligned_direction'),
       reason_note = 'Proposal chưa bám sát bài toán' where id = test.id('CR_INV_TEAM');
reset role;
select test.ok((select status = 'rejected' and phase = 'proposal_review' and ended_at is not null from public."ConnectionRequest" where id = test.id('CR_INV_TEAM')),
               'L-04: từ chối proposal -> Đã từ chối');
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P2')) = 'open', 'L-04: từ chối proposal -> bài toán mở lại');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('B') and type = 'connection_proposal_rejected'
                        and connection_id = test.id('CR_INV_TEAM')), 'L-04: phía nhóm được báo proposal bị từ chối');

select test.login('D'); set role authenticated;
select test.ok((select count(*) from public."ConnectionRequest" where id in (test.id('CR_TEAM1'), test.id('CR_PROD'), test.id('CR_IND_A4'))) = 0,
               'Người ngoài không thấy kết nối của người khác');
reset role;

-- ================================================================ 13. BÀI TOÁN BỊ XÓA (B-11)
select test.login('A'); set role authenticated;
select test.remember('CR_B11', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by)
values (test.id('CR_B11'), test.id('P6'), 'individual', test.id('A'), 'team_to_company', test.id('A'));
reset role;
select test.login('C'); set role authenticated;
update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_B11');
update public."Post" set deleted_at = now() where id = test.id('P6');
select test.err($$update public."Post" set title = 'Sửa bài đã xóa' where id = test.id('P6')$$, '23514', 'B-11: không sửa được bài đã xóa');
select test.err($$select public.update_post(test.id('P6'), jsonb_build_object('title','Sửa','summary','Tóm tắt đủ dài','description',repeat('x',40),
                  'collaboration_type','internship','deadline_on',(app.today_vn() + 9)::text))$$, 'P0002', 'B-11: update_post không sửa bài đã xóa');
update public."ConnectionRequest" set phase = 'execution' where id = test.id('CR_B11');
reset role;
select test.ok((select phase from public."ConnectionRequest" where id = test.id('CR_B11')) = 'execution', 'B-11: kết nối của bài toán đã xóa vẫn tiếp tục');
select test.login('A'); set role authenticated;
select test.ok((select problem_title = 'Nhận dạng hóa đơn tự động' and problem_deleted from public."ConnectionDashboard" where id = test.id('CR_B11')),
               'B-11: sinh viên vẫn thấy kết nối và tên bài toán đã xóa');
select test.ok((select count(*) from public."BusinessProblem" where id = test.id('P6')) = 1, 'B-11: các bên của kết nối đọc được chi tiết bài toán');
reset role;
select test.login('D'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('P6')) = 0, 'B-11: người ngoài không đọc được bài đã xóa');
select test.remember('CR_B11P', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, applicant_id, direction, requested_by)
values (test.id('CR_B11P'), test.id('P5'), 'individual', test.id('D'), 'team_to_company', test.id('D'));
reset role;
select test.login('C'); set role authenticated;
update public."Post" set deleted_at = now() where id = test.id('P5');
select test.err($$update public."ConnectionRequest" set status = 'in_progress' where id = test.id('CR_B11P')$$, '23514',
                'B-11: yêu cầu đang chờ của bài toán đã xóa không chấp nhận được');
reset role;

-- ================================================================ 14. QUÉT SPAM (B-08)
select test.login('D'); set role authenticated;
do $$ declare i integer; begin
  for i in 1..5 loop
    insert into public."ConnectionRequest"(problem_id, applicant_type, applicant_id, direction, requested_by)
    values (test.id('S' || i), 'individual', test.id('D'), 'team_to_company', test.id('D'));
  end loop;
end $$;
select test.err($$select public.scan_connection_spam()$$, '42501', 'B-08: sinh viên không gọi quét spam');
select test.err($$select * from public.list_spam_reports()$$, '42501', 'B-08: sinh viên không xem báo cáo spam');
reset role;
select test.login('A2'); set role authenticated;
insert into public."ConnectionRequest"(problem_id, applicant_type, applicant_id, direction, requested_by)
values (test.id('S1'), 'individual', test.id('A2'), 'team_to_company', test.id('A2'));
insert into public."ConnectionRequest"(problem_id, applicant_type, applicant_id, direction, requested_by)
values (test.id('S2'), 'individual', test.id('A2'), 'team_to_company', test.id('A2'));
reset role;
select test.login('L'); set role authenticated;
select test.ok(public.scan_connection_spam() >= 1, 'B-08: giảng viên quét ngay, có báo cáo mới');
select test.ok((select count(*) from public."SpamReport" where sender_id = test.id('D')) = 1, 'B-08: gửi vượt ngưỡng -> đúng 1 báo cáo');
select test.ok((select request_count >= 5 from public."SpamReport" where sender_id = test.id('D')), 'B-08: báo cáo ghi số yêu cầu trong đợt');
select public.scan_connection_spam();
select test.ok((select count(*) from public."SpamReport" where sender_id = test.id('D')) = 1, 'B-08: quét lại không tạo báo cáo trùng');
select test.ok((select count(*) from public."SpamReport" where sender_id = test.id('A2')) = 0, 'B-08: dưới ngưỡng không bị báo cáo');
select test.ok(exists (select 1 from public.list_spam_reports('open') where sender_id = test.id('D')), 'B-08: danh sách báo cáo đang mở');
select test.remember('SPAM_D', (select id from public."SpamReport" where sender_id = test.id('D')));
select public.resolve_spam_report(test.id('SPAM_D'), 'confirmed', 'Gửi hàng loạt không đọc bài toán');
select test.err($$select public.resolve_spam_report(test.id('SPAM_D'), 'dismissed')$$, 'P0002', 'B-08: báo cáo đã xử lý không xử lý lại');
reset role;
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('Q') and type = 'system'
                        and dedupe_key = 'spam_' || test.id('SPAM_D')), 'B-08: admin nhận thông báo có dấu hiệu spam');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('D') and type = 'system'
                        and dedupe_key = 'spam_warning_' || test.id('SPAM_D')), 'B-08: xác nhận spam -> cảnh báo người gửi');
select test.login('D'); set role authenticated;
select test.ok((select count(*) from public."SpamReport") = 0, 'B-08: sinh viên không đọc bảng SpamReport');
reset role;

-- ================================================================ 15. TỆP ĐÍNH KÈM (B-04)
select test.login('A'); set role authenticated;
select test.remember('ATT_PRIVATE', gen_random_uuid());
select test.remember('ATT_PUBLIC', gen_random_uuid());
insert into public."Attachment" (id, post_id, attachment_kind, label, file_name, storage_path, mime_type, size_bytes, is_public, uploaded_by)
values (test.id('ATT_PRIVATE'), test.id('PJ'), 'post_file', 'Báo cáo', 'bao-cao.pdf', test.id('PJ') || '/f1-bao-cao.pdf', 'application/pdf', 1024, false, test.id('A')),
       (test.id('ATT_PUBLIC'), test.id('PJ'), 'post_file', 'Ảnh demo', 'demo.png', test.id('PJ') || '/f2-demo.png', 'image/png', 2048, true, test.id('A'));
select test.err(format($$insert into public."Attachment" (post_id, attachment_kind, file_name, storage_path, mime_type, size_bytes, uploaded_by)
                  values (%L, 'post_file', 'a.exe', %L, 'application/x-msdownload', 10, %L)$$, test.id('PJ'), test.id('PJ') || '/a.exe', test.id('A')),
                '23514', 'Chặn định dạng tệp không cho phép');
select test.err(format($$insert into public."Attachment" (post_id, attachment_kind, file_name, storage_path, mime_type, size_bytes, uploaded_by)
                  values (%L, 'post_file', 'lon.pdf', %L, 'application/pdf', 11 * 1024 * 1024, %L)$$, test.id('PJ'), test.id('PJ') || '/lon.pdf', test.id('A')),
                '23514', 'L-11: chặn tệp bài đăng vượt hạn mức trong SystemSetting');
select test.remember('ATT_CONN', gen_random_uuid());
insert into public."Attachment" (id, connection_id, attachment_kind, label, external_url, uploaded_by)
values (test.id('ATT_CONN'), test.id('CR_TEAM1'), 'proposal', 'Đề xuất', 'https://drive.google.com/x', test.id('A'));
reset role;
select test.login('B'); set role authenticated;
select test.err(format($$insert into public."Attachment" (post_id, attachment_kind, external_url, uploaded_by) values (%L, 'post_file', 'https://x.vn', %L)$$,
                       test.id('PJ'), test.id('B')), '42501', 'L-25: chỉ trưởng nhóm thêm tệp cho sản phẩm của nhóm');
reset role;
select test.login('D'); set role authenticated;
select test.err(format($$insert into public."Attachment" (connection_id, attachment_kind, external_url, uploaded_by) values (%L, 'proposal', 'https://x.vn', %L)$$,
                       test.id('CR_TEAM1'), test.id('D')), '42501', 'Người ngoài không thêm tệp vào kết nối');
select test.ok((select count(*) from public."Attachment" where connection_id = test.id('CR_TEAM1')) = 0, 'Người ngoài không đọc tệp của kết nối');
select test.ok((public.attachment_link(test.id('ATT_PRIVATE')) ->> 'storage_path') = test.id('PJ') || '/f1-bao-cao.pdf',
               'B-04: người đã đăng nhập lấy được link tệp không công khai của bài đã duyệt');
select test.err($$select public.attachment_link(test.id('ATT_CONN'))$$, '42501', 'B-04: người ngoài không lấy link tệp của kết nối');
reset role;
select test.logout();
insert into storage.objects (bucket_id, name, owner_id) values
  ('post-attachments', test.id('PJ') || '/f1-bao-cao.pdf', test.id('A')),
  ('post-attachments', test.id('PJ') || '/f2-demo.png', test.id('A'));
set role anon;
select test.ok((select count(*) from public."Attachment" where post_id = test.id('PJ')) = 2, 'B-04: khách thấy danh sách tệp của bài công khai');
select test.err($$select storage_path from public."Attachment" limit 1$$, '42501', 'B-04: khách không đọc được đường dẫn lưu trữ');
select test.err($$select public.attachment_link(test.id('ATT_PRIVATE'))$$, '42501', 'B-04: tệp không công khai -> khách phải đăng nhập');
select test.ok((public.attachment_link(test.id('ATT_PUBLIC')) ->> 'bucket') = 'post-attachments', 'B-04: tệp công khai -> khách lấy được link');
select test.ok((select count(*) from storage.objects where bucket_id = 'post-attachments' and name like test.id('PJ') || '/%') = 1,
               'B-04: Storage chỉ cho khách đọc tệp công khai');
reset role;

-- ================================================================ 16. HỒ SƠ SINH VIÊN (T-04) + ẢNH ĐẠI DIỆN (T-05)
select test.login('A'); set role authenticated;
select public.save_student_profile(jsonb_build_object(
  'profile', jsonb_build_object('headline', 'Sinh viên năm 3 KHMT', 'github_url', 'https://github.com/sva'),
  'skills', jsonb_build_array(jsonb_build_object('group', 'languages', 'name', 'Python'),
                              jsonb_build_object('group', 'tools', 'name', 'PyTorch'),
                              jsonb_build_object('group', 'tools', 'name', 'Figma'),
                              jsonb_build_object('group', 'foreign', 'name', 'Tiếng Anh', 'level', 'IELTS 7.0')),
  'experiences', jsonb_build_array(jsonb_build_object('title', 'Thực tập sinh Dữ liệu', 'organization', 'Viettel',
                                                      'started_on', '2026-06-01', 'ended_on', '2026-09-01')),
  'achievements', jsonb_build_array(jsonb_build_object('title', 'Giải Nhất NCKH', 'year', 2026))));
reset role;
select test.ok((select headline from public."Profile" where id = test.id('A')) = 'Sinh viên năm 3 KHMT', 'T-04: lưu thông tin hồ sơ');
select test.ok((select count(*) from public."ProfileTag" where profile_id = test.id('A')) = 4, 'T-04: lưu kỹ năng theo nhóm');
select test.ok((select pt.level_label from public."ProfileTag" pt join public."Tag" t on t.id = pt.tag_id
                 where pt.profile_id = test.id('A') and t.tag_kind = 'foreign_language') = 'IELTS 7.0', 'T-04: ngoại ngữ kèm trình độ');
select test.ok(exists (select 1 from public."Tag" where slug = 'figma' and tag_kind = 'technology'), 'T-04: kỹ năng mới -> tạo nhãn');
select test.ok((select count(*) from public."ProfileExperience" where profile_id = test.id('A')) = 1, 'T-04: lưu kinh nghiệm');
select test.remember('ACH_A', (select id from public."ProfileAchievement" where profile_id = test.id('A')));
select test.login('L'); set role authenticated;
update public."ProfileAchievement" set is_featured = true where id = test.id('ACH_A');
reset role;
select test.login('A'); set role authenticated;
select public.save_student_profile(jsonb_build_object('achievements', jsonb_build_array(
  jsonb_build_object('id', test.id('ACH_A'), 'title', 'Giải Nhất NCKH cấp trường', 'year', 2026),
  jsonb_build_object('title', 'Top 10 Hackathon', 'year', 2025))));
reset role;
select test.ok((select title = 'Giải Nhất NCKH cấp trường' and is_featured from public."ProfileAchievement" where id = test.id('ACH_A')),
               'T-04: sửa thành tích giữ id và cờ hiển thị Landing');
select test.ok((select count(*) from public."ProfileAchievement" where profile_id = test.id('A')) = 2, 'T-04: thêm thành tích mới');
select test.ok((select count(*) from public."ProfileTag" where profile_id = test.id('A')) = 4, 'T-04: không gửi skills thì giữ nguyên kỹ năng');
select test.login('C'); set role authenticated;
select test.err($$select public.save_student_profile('{"skills":[]}')$$, '42501', 'T-04: chỉ sinh viên có hồ sơ kỹ năng');
reset role;
select test.logout(); set role anon;
select test.ok((select count(*) from public."ProfileAchievement" where profile_id = test.id('A')) = 2, 'B-03 + T-04: khách xem đủ thành tích trên hồ sơ');
select test.ok((select count(*) from public."ProfileTag" where profile_id = test.id('A')) = 4, 'B-03 + T-04: khách xem kỹ năng');
reset role;

select test.login('A'); set role authenticated;
insert into storage.objects (bucket_id, name, owner_id) values ('avatars', test.id('A') || '/avatar.png', test.id('A'));
select test.err(format($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', %L, %L)$$, test.id('B') || '/x.png', test.id('A')),
                '42501', 'T-05: chỉ ghi ảnh vào thư mục của chính mình');
reset role;
select test.ok((select file_size_limit from storage.buckets where id = 'avatars') = 1048576, 'T-05: bucket ảnh đại diện giới hạn 1 MB');
set role anon;
select test.ok((select count(*) from storage.objects where bucket_id = 'avatars' and name = test.id('A') || '/avatar.png') = 1, 'T-05: ảnh đại diện công khai');
reset role;

-- ================================================================ 17. GIẢI TÁN NHÓM (T-07)
select test.login('A2'); set role authenticated;
insert into public."TeamMember" (team_id, profile_id, membership_status, invited_by) values (test.id('TEAM_A2'), test.id('D'), 'invited', test.id('A2'));
update public."StudentTeam" set join_code = 'UIT-A2TEAM01' where id = test.id('TEAM_A2');
update public."TeamMember" set membership_status = 'left' where team_id = test.id('TEAM_A2') and profile_id = test.id('A2');
reset role;
select test.ok((select deleted_at is not null and join_code is null from public."StudentTeam" where id = test.id('TEAM_A2')),
               'T-07: trưởng nhóm còn một mình rời nhóm -> nhóm giải tán, tắt mã tham gia');
select test.ok((select membership_status from public."TeamMember" where team_id = test.id('TEAM_A2') and profile_id = test.id('D')) = 'revoked',
               'T-07: lời mời đang chờ bị thu hồi');
select test.login('D'); set role authenticated;
do $$ declare v uuid; begin
  insert into public."StudentTeam" (name, created_by) values ('Nhóm D (test)', test.id('D')) returning id into v;
  perform test.remember('TEAM_D', v);
end $$;
reset role;
select test.login('C2'); set role authenticated;
select test.remember('CR_TEAM_D', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, team_id, direction, requested_by, message)
values (test.id('CR_TEAM_D'), test.id('S3'), 'team', test.id('TEAM_D'), 'company_to_team', test.id('C2'), 'Mời nhóm D tham gia');
reset role;
select test.login('D'); set role authenticated;
select test.err($$update public."TeamMember" set membership_status = 'left' where team_id = test.id('TEAM_D') and profile_id = test.id('D')$$,
                '23514', 'T-07: nhóm còn yêu cầu kết nối đang chờ thì chưa giải tán được');
reset role;
select test.login('C2'); set role authenticated;
update public."ConnectionRequest" set status = 'withdrawn' where id = test.id('CR_TEAM_D');
reset role;
select test.login('D'); set role authenticated;
update public."TeamMember" set membership_status = 'left' where team_id = test.id('TEAM_D') and profile_id = test.id('D');
reset role;
select test.ok((select deleted_at is not null from public."StudentTeam" where id = test.id('TEAM_D')), 'T-07: rút hết yêu cầu -> giải tán được');

-- ================================================================ 18. HẾT HẠN TỰ ĐỘNG + NHẮC VIỆC (pg_cron gọi)
select test.login('A'); set role authenticated;
select test.remember('PX', public.create_portfolio_item(test.req('item') || jsonb_build_object('post_type','product','team_id',test.id('TEAM_A'),'title','Sản phẩm quá hạn duyệt',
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
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'review_expired' and post_id = test.id('PX')),
               'Người quản lý bài được báo hết hạn duyệt');
select test.ok((select membership_status from public."TeamMember" where team_id = test.id('TEAM_A') and profile_id = test.id('A2')) = 'expired', 'Lời mời nhóm hết hạn');
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR_INV_A2')) = 'expired', 'Yêu cầu kết nối hết hạn phản hồi');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'connection_expired'
                        and connection_id = test.id('CR_INV_A2')), 'Bên gửi được báo yêu cầu hết hạn');
select test.login('A'); set role authenticated;
select public.update_post(test.id('PX'), jsonb_build_object('title','Sản phẩm quá hạn duyệt','summary','Tóm tắt đủ dài',
  'description',repeat('Mô tả sản phẩm quá hạn. ',3),'resubmit',true));
reset role;
select test.ok((select review_status from public."Post" where id = test.id('PX')) = 'pending', 'Bài hết hạn duyệt được gửi lại');

select test.logout();
update public."BusinessProblem" set deadline_on = app.today_vn() + 7 where id = test.id('P3');
update public."ConnectionRequest" set expected_end_at = now() - interval '1 day' where id = test.id('CR_B11');
select app.send_reminders();
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('C') and type = 'problem_deadline_approaching' and post_id = test.id('P3')),
               'Nhắc doanh nghiệp khi bài toán còn 7 ngày nhận kết nối (giờ VN)');
select test.ok(exists (select 1 from public."Notification" where recipient_id = test.id('A') and type = 'connection_overdue_reminder'
                        and connection_id = test.id('CR_B11')), 'Nhắc kết nối quá thời gian dự kiến (kể cả bài toán đã xóa)');
select app.send_reminders();
select test.ok((select count(*) from public."Notification" where recipient_id = test.id('C') and type = 'problem_deadline_approaching'
                   and post_id = test.id('P3')) = 1, 'Không nhắc trùng (dedupe)');

-- ================================================================ 19. ĐƯỜNG DẪN + NHÓM THÔNG BÁO (B-02, L-21)
select test.ok((select link_path from public."Notification" where recipient_id = test.id('A') and type = 'review_approved'
                 and post_id = test.id('PJ') limit 1) = '/products/' || test.id('PJ'), 'B-02: duyệt bài -> /products/<id>');
select test.ok((select link_path from public."Notification" where recipient_id = test.id('A') and type = 'review_rejected'
                 and post_id = test.id('PJ') limit 1) = '/products/' || test.id('PJ'), 'U-02: bị từ chối / gỡ duyệt -> trang chi tiết bài');
select test.ok((select link_path from public."Notification" where recipient_id = test.id('L') and type = 'review_resubmitted'
                 and post_id = test.id('PJ') limit 1) = '/review?highlight=' || test.id('PJ'), 'B-02: gửi duyệt lại -> trang duyệt');
select test.ok((select link_path from public."Notification" where recipient_id = test.id('C') and type = 'connection_received'
                 and connection_id = test.id('CR_TEAM1')) = '/connections?open=' || test.id('CR_TEAM1'), 'B-02 + L-21: yêu cầu mới -> mở popup kết nối');
select test.ok((select link_path from public."Notification" where recipient_id = test.id('C') and type = 'connection_progress'
                 and connection_id = test.id('CR_TEAM1') limit 1) = '/connections?open=' || test.id('CR_TEAM1') || '&tab=progress',
               'L-21: tiến độ -> tab Tiến trình');
select test.ok((select link_path from public."Notification" where recipient_id = test.id('C') and type = 'connection_cancelled'
                 and connection_id = test.id('CR_IND_A4')) = '/connections?open=' || test.id('CR_IND_A4') || '&tab=description',
               'L-21: hủy -> tab Mô tả (lý do)');
select test.ok((select link_path from public."Notification" where recipient_id = test.id('B') and type = 'team_invitation_received' limit 1) = '/groups?tab=invites',
               'B-02: lời mời nhóm -> /groups?tab=invites');
select test.ok((select category from public."Notification" where recipient_id = test.id('B') and type = 'team_invitation_received' limit 1) = 'group',
               'B-02: thông báo nhóm thuộc nhóm "group"');
select test.ok((select category from public."Notification" where recipient_id = test.id('C') and type = 'problem_deadline_approaching' limit 1) = 'system',
               'B-02: nhắc hạn bài toán thuộc nhóm "system"');
select test.ok((select link_path from public."Notification" where recipient_id = test.id('C') and type = 'problem_deadline_approaching' limit 1)
               = '/problems/' || test.id('P3'), 'B-02: nhắc hạn -> trang bài toán');
select test.ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'Notification'),
               'L-21: bảng Notification nằm trong publication Realtime');

-- ================================================================ 20. DASHBOARD, ẨN/XÓA, QUẢN TRỊ
select test.login('L'); set role authenticated;
select test.ok((select count(*) from public."ModerationQueue" where post_id = test.id('PX')) = 1, 'Giảng viên thấy bài trong hàng đợi duyệt');
select test.ok((select count(*) from public."ConnectionDashboard" where id in (test.id('CR_TEAM1'), test.id('CR_PROD'), test.id('CR_IND_A4'),
                   test.id('CR_INV_TEAM'), test.id('CR_B11'), test.id('CR_INV_A2'))) = 6, 'Giảng viên thấy mọi kết nối trên dashboard');
select test.ok((select count(*) from public."FieldInterest" where approved_problems > 0) >= 1, 'Thống kê lĩnh vực quan tâm');
reset role;
select test.login('A'); set role authenticated;
select test.ok(not exists (select 1 from public."ModerationQueue" mq where mq.created_by <> test.id('A')
                            and not exists (select 1 from public."PortfolioItem" i where i.id = mq.post_id and i.team_id = test.id('TEAM_A'))),
               'Sinh viên chỉ thấy bài chờ duyệt của mình / nhóm mình');
select test.ok((select progress_percent = 100 and company_rating = 5 and title = 'Hệ thống gợi ý sản phẩm' from public."ConnectionDashboard"
                 where id = test.id('CR_TEAM1')), 'Dashboard: tiến độ 100%, điểm đánh giá, tiêu đề');
select test.ok((select target = 'product' and title = 'EduBot bản demo' from public."ConnectionDashboard" where id = test.id('CR_PROD')),
               'L-15: dashboard hiện kết nối sản phẩm (tiêu đề = tên sản phẩm)');
update public."Notification" set read_at = now() where recipient_id = test.id('A');
select test.err($$update public."Notification" set title = 'sửa' where recipient_id = test.id('A')$$, '42501', 'Chỉ được đánh dấu đã đọc');
select test.ok((select count(*) from public."Notification" where recipient_id <> test.id('A')) = 0, 'Chỉ thấy thông báo của mình');
update public."Post" set hidden_at = now() where id = test.id('PD');
reset role;
select test.login('D'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('PD')) = 0, 'Bài đã ẩn không hiện với người khác');
reset role;
select test.login('C2'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('PD')) = 1, 'B-11: bên của kết nối vẫn đọc được sản phẩm đã ẩn');
reset role;
select test.login('A'); set role authenticated;
update public."Post" set deleted_at = now() where id = test.id('PD');
select test.err($$update public."Post" set hidden_at = null where id = test.id('PD')$$, '23514', 'B-11: bài đã xóa không ai sửa được nữa');
reset role;
select test.ok((select deleted_at is not null from public."Post" where id = test.id('PD')), 'Người quản lý xóa mềm bài đã có kết nối');

select test.login('Q'); set role authenticated;
update public."Profile" set is_active = false where id = test.id('X');
reset role;
select test.login('A'); set role authenticated;
select test.ok((select count(*) from public."Profile" where id = test.id('X')) = 0, 'Tài khoản bị khóa không hiện với người khác');
reset role;
select test.login('L'); set role authenticated;
select test.err($$update public."Profile" set role = 'admin' where id = test.id('L')$$, '42501', 'Giảng viên không tự nâng thành admin');
reset role;

-- ================================================================ 21. BẢNG CON CỦA BÀI: POLICY GHI TÁCH KHỎI POLICY ĐỌC (S-06)
select test.ok(not exists (select 1 from pg_policies where schemaname = 'public' and cmd = 'ALL'
                             and tablename in ('PostTag', 'PostContentItem', 'CompanyTag')),
               'S-06: PostTag / PostContentItem / CompanyTag không còn policy FOR ALL (đọc chỉ qua *_read)');
select test.login('A'); set role authenticated;
insert into public."PostTag" (post_id, tag_id, sort_order) values (test.id('PJ'), test.tag('web-mobile'), 5);
select test.ok(exists (select 1 from public."PostTag" where post_id = test.id('PJ') and tag_id = test.tag('web-mobile')),
               'S-06: trưởng nhóm vẫn gắn được nhãn cho sản phẩm của nhóm');
reset role;
select test.login('D'); set role authenticated;
select test.err($$insert into public."PostTag" (post_id, tag_id, sort_order) values (test.id('PJ'), test.tag('langchain'), 6)$$,
                '42501', 'S-06: người ngoài nhóm không gắn được nhãn cho sản phẩm');
delete from public."PostTag" where post_id = test.id('PJ');
reset role;
select test.ok((select count(*) from public."PostTag" where post_id = test.id('PJ')) = 3, 'S-06: người ngoài nhóm không xóa được nhãn của sản phẩm');

-- ================================================================ 22. TRANG DUYỆT BÀI: INDEX VÀ POLICY ĐỌC LƯỢT DUYỆT (S-08)
select test.ok(exists (select 1 from pg_indexes where schemaname = 'public' and tablename = 'Post' and indexname = 'ix_post_recent_update'),
               'S-08: có index ix_post_recent_update cho danh sách bài đã chốt gần đây');
select test.ok((select qual from pg_policies where tablename = 'PostReview' and policyname = 'review_read') like '%SELECT app.is_staff()%',
               'S-08: review_read tính is_staff() một lần cho cả truy vấn');
select test.login('L'); set role authenticated;
select test.ok((select count(*) from public."PostReview" where post_id = test.id('PJ')) >= 1, 'S-08: giảng viên vẫn đọc được lượt duyệt của mọi bài');
reset role;
select test.login('A'); set role authenticated;
select test.ok((select count(*) from public."PostReview" where post_id = test.id('PJ')) >= 1, 'S-08: trưởng nhóm vẫn đọc được lượt duyệt bài của nhóm');
reset role;
select test.login('D'); set role authenticated;
select test.ok((select count(*) from public."PostReview" where post_id = test.id('PJ')) = 0, 'S-08: người ngoài nhóm không đọc được lượt duyệt');
reset role;

-- ================================================================ 23. KẾT NỐI KÈM EMAIL (UC1–UC3, C-05, C-06)
-- Dữ liệu riêng: nhóm M (M1 trưởng nhóm, M2 thành viên) có sản phẩm PMT; M3 có sản phẩm cá nhân PMI (đã duyệt) và
-- PMX (chờ duyệt); bài toán PM, PM2 của C2
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000b1', '24520101@gm.uit.edu.vn', '{"full_name":"Sinh viên M1","role":"student"}'),
  ('aaaaaaaa-0000-4000-8000-0000000000b2', '24520102@gm.uit.edu.vn', '{"full_name":"Sinh viên M2","role":"student"}'),
  ('aaaaaaaa-0000-4000-8000-0000000000b3', '24520103@gm.uit.edu.vn', '{"full_name":"Sinh viên M3","role":"student"}');
select test.remember('M1', 'aaaaaaaa-0000-4000-8000-0000000000b1');
select test.remember('M2', 'aaaaaaaa-0000-4000-8000-0000000000b2');
select test.remember('M3', 'aaaaaaaa-0000-4000-8000-0000000000b3');
select test.login('M1'); set role authenticated;
do $$ declare v uuid; begin
  insert into public."StudentTeam" (name, description, created_by, team_type)
  values ('Nhóm thử email kết nối (test)', 'Nhóm dùng để thử email kết nối', test.id('M1'), 'Nhóm dự án') returning id into v;
  perform test.remember('TEAM_M', v);
end $$;
insert into public."TeamMember" (team_id, profile_id, membership_status, invited_by) values (test.id('TEAM_M'), test.id('M2'), 'invited', test.id('M1'));
select test.remember('PMT', public.create_portfolio_item(test.req('product') || jsonb_build_object(
  'post_type', 'product', 'team_id', test.id('TEAM_M'), 'title', 'Sản phẩm nhóm thử email',
  'summary', 'Sản phẩm của nhóm dùng để thử email', 'description', repeat('Mô tả sản phẩm nhóm thử email. ', 3))));
reset role;
select test.login('M2'); set role authenticated;
update public."TeamMember" set membership_status = 'active' where team_id = test.id('TEAM_M') and profile_id = test.id('M2');
reset role;
select test.login('M3'); set role authenticated;
select test.remember('PMI', public.create_portfolio_item(test.req('product') || jsonb_build_object(
  'post_type', 'product', 'title', 'Sản phẩm cá nhân thử email',
  'summary', 'Sản phẩm cá nhân dùng để thử email', 'description', repeat('Mô tả sản phẩm cá nhân thử email. ', 3))));
select test.remember('PMX', public.create_portfolio_item(test.req('product') || jsonb_build_object(
  'post_type', 'product', 'title', 'Sản phẩm cá nhân chờ duyệt',
  'summary', 'Sản phẩm cá nhân chưa được duyệt', 'description', repeat('Mô tả sản phẩm cá nhân chờ duyệt. ', 3))));
reset role;
select test.login('C2'); set role authenticated;
select test.remember('PM', public.create_business_problem(test.req('problem') || jsonb_build_object(
  'title', 'Bài toán thử email kết nối', 'summary', 'Bài toán dùng để thử email kết nối',
  'description', repeat('Mô tả bài toán thử email kết nối. ', 3), 'collaboration_type', 'other',
  'deadline_on', (app.today_vn() + 20)::text)));
select test.remember('PM2', public.create_business_problem(test.req('problem') || jsonb_build_object(
  'title', 'Bài toán thử lời mời thứ hai', 'summary', 'Bài toán dùng để thử lời mời của doanh nghiệp',
  'description', repeat('Mô tả bài toán thử lời mời. ', 3), 'collaboration_type', 'other',
  'deadline_on', (app.today_vn() + 20)::text)));
reset role;
select test.login('L'); set role authenticated;
select public.review_post(test.id('PM'), 'approve');
select public.review_post(test.id('PM2'), 'approve');
select public.review_post(test.id('PMT'), 'approve');
select public.review_post(test.id('PMI'), 'approve');
reset role;

-- UC1: trưởng nhóm gửi yêu cầu, email cho doanh nghiệp kèm bản sao cho thành viên
select test.login('M1'); set role authenticated;
select test.remember('CR_M1', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, applicant_type, team_id, direction, requested_by, message, technical_proposal)
values (test.id('CR_M1'), test.id('PM'), 'team', test.id('TEAM_M'), 'team_to_company', test.id('M1'),
        'Kính gửi doanh nghiệp, nhóm muốn tham gia bài toán', 'Ý tưởng triển khai của nhóm');
select test.err($$insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids) values (test.id('CR_M1'), 'request', test.id('M1'), 'Email gửi cả người ngoài kết nối', array[test.id('C2'), test.id('A')])$$,
                '23514', 'C-06: người nhận email phải thuộc kết nối');
select test.err($$insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids) values (test.id('CR_M1'), 'request', test.id('M1'), 'Email chỉ gửi nội bộ nhóm', array[test.id('M2')])$$,
                '23514', 'C-06: email yêu cầu phải gửi tới bên nhận');
select test.err($$insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids, status) values (test.id('CR_M1'), 'request', test.id('M1'), 'Tự đánh dấu đã gửi email', array[test.id('C2')], 'sent')$$,
                '42501', 'C-06: client không tự ghi trạng thái gửi email');
insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids)
values (test.id('CR_M1'), 'request', test.id('M1'), 'Kính gửi doanh nghiệp, nhóm muốn tham gia bài toán',
        array[test.id('C2'), test.id('M2'), test.id('M2')]);
select test.err($$insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids) values (test.id('CR_M1'), 'request', test.id('M1'), 'Gửi email yêu cầu lần thứ hai', array[test.id('C2')])$$,
                '23505', 'C-06: mỗi kết nối chỉ có một email yêu cầu');
reset role;
select test.ok((select status = 'pending' and attempts = 0 and sent_at is null and cardinality(recipient_ids) = 2
                  from public."ConnectionMail" where connection_id = test.id('CR_M1') and kind = 'request'),
               'C-06 (UC1): lưu email chờ gửi, bỏ người nhận trùng');
select test.login('M2'); set role authenticated;
select test.ok((select count(*) from public."ConnectionMail" where connection_id = test.id('CR_M1')) = 1,
               'C-06: thành viên nhóm đọc được email của kết nối');
select test.err($$insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids) values (test.id('CR_M1'), 'accept', test.id('M2'), 'Thành viên gửi email đồng ý', array[test.id('C2')])$$,
                '42501', 'C-06: chỉ người vừa phản hồi yêu cầu được gửi email phản hồi');
reset role;
select test.login('A'); set role authenticated;
select test.ok((select count(*) from public."ConnectionMail" where connection_id = test.id('CR_M1')) = 0,
               'C-06: người ngoài kết nối không đọc được email');
select test.err($$insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids) values (test.id('CR_M1'), 'request', test.id('M1'), 'Giả danh người gửi email', array[test.id('C2')])$$,
                '42501', 'C-06: không gửi email dưới tên người khác');
reset role;

-- C-05 (UC2): doanh nghiệp mời chủ sản phẩm vào bài toán của mình; bên nhận lấy theo sản phẩm
select test.login('C2'); set role authenticated;
select test.remember('CR_M2', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, item_id, applicant_type, direction, requested_by, message)
values (test.id('CR_M2'), test.id('PM'), test.id('PMI'), 'team', 'company_to_team', test.id('C2'), 'Doanh nghiệp mời bạn tham gia bài toán thử email');
insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids)
values (test.id('CR_M2'), 'request', test.id('C2'), 'Doanh nghiệp mời bạn tham gia bài toán thử email', array[test.id('M3')]);
select test.remember('CR_M3', gen_random_uuid());
insert into public."ConnectionRequest" (id, problem_id, item_id, applicant_type, direction, requested_by, message)
values (test.id('CR_M3'), test.id('PM2'), test.id('PMT'), 'team', 'company_to_team', test.id('C2'), 'Doanh nghiệp mời nhóm tham gia bài toán thứ hai');
select test.err($$insert into public."ConnectionRequest" (problem_id, item_id, applicant_type, direction, requested_by, message) values (test.id('PM'), test.id('PMT'), 'team', 'company_to_team', test.id('C2'), 'Mời nhóm đã gửi yêu cầu tới bài toán')$$,
                '23505', 'C-05: nhóm đã có yêu cầu đang chờ với bài toán thì không mời trùng');
select test.err($$insert into public."ConnectionRequest" (problem_id, item_id, applicant_type, direction, requested_by, message) values (test.id('PM2'), test.id('PMX'), 'team', 'company_to_team', test.id('C2'), 'Mời bằng sản phẩm chưa duyệt')$$,
                '23514', 'C-05: chỉ mời qua sản phẩm đã duyệt');
reset role;
select test.login('C'); set role authenticated;
select test.err($$insert into public."ConnectionRequest" (problem_id, item_id, applicant_type, direction, requested_by, message) values (test.id('PM2'), test.id('PMI'), 'team', 'company_to_team', test.id('C'), 'Mời bằng bài toán của người khác')$$,
                '42501', 'C-05: chỉ doanh nghiệp đăng bài toán được mời');
reset role;
select test.ok((select applicant_type = 'individual' and applicant_id = test.id('M3') and team_id is null and item_id = test.id('PMI')
                  from public."ConnectionRequest" where id = test.id('CR_M2')), 'C-05: lời mời qua sản phẩm cá nhân gửi tới chính sinh viên');
select test.ok((select applicant_type = 'team' and team_id = test.id('TEAM_M') and applicant_id is null
                  from public."ConnectionRequest" where id = test.id('CR_M3')), 'C-05: lời mời qua sản phẩm của nhóm gửi tới nhóm sở hữu');
select test.ok((select title from public."Notification" where recipient_id = test.id('M3') and connection_id = test.id('CR_M2')
                   and type = 'connection_received') = 'Lời mời kết nối từ doanh nghiệp', 'C-05: sinh viên nhận thông báo lời mời');

-- UC3: đồng ý (kèm thông tin nhóm) / từ chối lời mời, kèm email phản hồi
select test.login('M3'); set role authenticated;
select test.err($$update public."ConnectionRequest" set team_info = 'Ghi thông tin khi chưa đồng ý' where id = test.id('CR_M2')$$,
                '23514', 'UC3: thông tin nhóm chỉ ghi khi đồng ý lời mời');
select test.err($$insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids) values (test.id('CR_M2'), 'accept', test.id('M3'), 'Đồng ý khi chưa phản hồi', array[test.id('C2')])$$,
                '42501', 'UC3: chưa phản hồi thì chưa gửi được email đồng ý');
update public."ConnectionRequest" set status = 'in_progress', team_info = 'Sinh viên M3, sản phẩm cá nhân thử email' where id = test.id('CR_M2');
insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids)
values (test.id('CR_M2'), 'accept', test.id('M3'), 'Em đồng ý tham gia và sẽ liên hệ doanh nghiệp trong 3 ngày', array[test.id('C2')]);
reset role;
select test.ok((select status = 'in_progress' and responded_by = test.id('M3') and team_info = 'Sinh viên M3, sản phẩm cá nhân thử email'
                  from public."ConnectionRequest" where id = test.id('CR_M2')), 'UC3: đồng ý lời mời kèm thông tin nhóm');
select test.login('C2'); set role authenticated;
select test.ok((select count(*) from public."ConnectionMail" where connection_id = test.id('CR_M2')) = 2,
               'C-06: doanh nghiệp đọc được email mời và email đồng ý');
select test.err($$update public."ConnectionMail" set status = 'sent', sent_at = now() where connection_id = test.id('CR_M2')$$,
                '42501', 'C-06: client không sửa được trạng thái gửi email');
select test.err($$update public."ConnectionRequest" set team_info = 'Doanh nghiệp sửa thông tin nhóm' where id = test.id('CR_M2')$$,
                '23514', 'UC3: không sửa thông tin nhóm sau khi đã đồng ý');
reset role;
select test.login('M2'); set role authenticated;
select test.err($$update public."ConnectionRequest" set status = 'rejected', reason_option_id = test.reason('connection_rejection','resource_mismatch'), reason_note = 'Thành viên từ chối thay nhóm' where id = test.id('CR_M3')$$,
                '42501', 'UC3: thành viên thường không từ chối lời mời thay nhóm');
reset role;
select test.login('M1'); set role authenticated;
update public."ConnectionRequest" set status = 'rejected', reason_option_id = test.reason('connection_rejection','resource_mismatch'),
       reason_note = 'Nhóm chưa sắp xếp được nhân lực' where id = test.id('CR_M3');
select test.err($$insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids) values (test.id('CR_M3'), 'reject', test.id('M1'), 'Email từ chối chỉ gửi nội bộ', array[test.id('M2')])$$,
                '23514', 'C-06: email phản hồi phải gửi tới bên còn lại');
insert into public."ConnectionMail" (connection_id, kind, sender_id, body, recipient_ids)
values (test.id('CR_M3'), 'reject', test.id('M1'), 'Nhóm xin phép từ chối lời mời lần này', array[test.id('C2'), test.id('M2')]);
reset role;
select test.ok((select kind = 'reject' and sender_id = test.id('M1') and status = 'pending'
                  from public."ConnectionMail" where connection_id = test.id('CR_M3')), 'UC3: trưởng nhóm từ chối kèm email');

-- UC1: tải proposal lỗi -> người gửi gỡ hẳn yêu cầu vừa tạo (giống S-04)
select test.login('M2'); set role authenticated;
select test.err($$select public.discard_connection_request(test.id('CR_M1'))$$, '42501', 'UC1: chỉ người gửi gỡ được yêu cầu vừa tạo');
reset role;
select test.login('C2'); set role authenticated;
select test.err($$select public.discard_connection_request(test.id('CR_M2'))$$, '23514', 'UC1: không gỡ được yêu cầu đã được phản hồi');
reset role;
select test.logout();
update public."ConnectionRequest" set created_at = now() - interval '1 hour' where id = test.id('CR_M1');
select test.login('M1'); set role authenticated;
select test.err($$select public.discard_connection_request(test.id('CR_M1'))$$, '23514', 'UC1: chỉ gỡ được yêu cầu vừa tạo (15 phút)');
reset role;
select test.logout();
update public."ConnectionRequest" set created_at = now() where id = test.id('CR_M1');
select test.login('M1'); set role authenticated;
select public.discard_connection_request(test.id('CR_M1'));
reset role;
select test.ok(not exists (select 1 from public."ConnectionRequest" where id = test.id('CR_M1'))
               and not exists (select 1 from public."ConnectionMail" where connection_id = test.id('CR_M1'))
               and not exists (select 1 from public."Notification" where link_path like '%' || test.id('CR_M1') || '%'),
               'UC1: gỡ yêu cầu vừa tạo xóa luôn email và thông báo của bên nhận');
-- ================================================================ 24. QUYẾT ĐỊNH 10/12/2026: ĐĂNG KÝ, ADMIN, TRƯỜNG BẮT BUỘC, TỆP
-- L-08: đăng ký doanh nghiệp có họ tên người đại diện
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000101', 'dn-moi@test.local',
   '{"role":"company","full_name":"Nguyễn Đại Diện","company_name":"Công ty Thử Nghiệm","representative_name":"Nguyễn Đại Diện","accepted_terms":true}');
insert into test.ids values ('C3', 'aaaaaaaa-0000-4000-8000-000000000101');
select test.ok((select full_name from public."Profile" where id = test.id('C3')) = 'Nguyễn Đại Diện', 'L-08: họ tên tài khoản doanh nghiệp là người đại diện');
select test.ok((select name = 'Công ty Thử Nghiệm' and representative_name = 'Nguyễn Đại Diện' from public."Company" where owner_id = test.id('C3')),
               'L-08: hồ sơ doanh nghiệp ghi tên doanh nghiệp và người đại diện');

-- L-09: chọn ngành -> khoa theo ngành; ngành phải có trong danh mục
select test.ok((select count(*) from public."Major") >= 12 and not exists (select 1 from public."Major" where faculty_id is null), 'L-09: danh mục ngành, ngành nào cũng thuộc một khoa');
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000102', '24520192@gm.uit.edu.vn',
   '{"role":"student","full_name":"Sinh viên Ngành","major":"trí tuệ nhân tạo","cohort":"K2024","accepted_terms":true}');
insert into test.ids values ('M', 'aaaaaaaa-0000-4000-8000-000000000102');
select test.ok((select p.major = 'Trí tuệ Nhân tạo' and f.code = 'CS' from public."Profile" p join public."Faculty" f on f.id = p.faculty_id
                 where p.id = test.id('M')), 'L-09: đăng ký chọn ngành -> tự gán khoa, lưu đúng tên ngành');
select test.err($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'nganh-bia@test.local',
                  '{"role":"student","full_name":"Ngành bịa","major":"Ngành bịa"}')$$, '23514', 'L-09: ngành không có trong danh mục bị từ chối');
select test.login('M'); set role authenticated;
select public.save_student_profile(jsonb_build_object('profile', jsonb_build_object('major', 'An toàn Thông tin')));
select test.ok((select f.code from public."Profile" p join public."Faculty" f on f.id = p.faculty_id where p.id = test.id('M')) = 'NC',
               'L-09: đổi ngành ở hồ sơ -> khoa đổi theo');
select public.save_student_profile(jsonb_build_object('profile', jsonb_build_object('faculty_id', (select id from public."Faculty" where code = 'SE'))));
select test.ok((select f.code from public."Profile" p join public."Faculty" f on f.id = p.faculty_id where p.id = test.id('M')) = 'NC',
               'L-09: đã có ngành thì khoa luôn theo ngành');
select test.err($$select public.save_student_profile(jsonb_build_object('profile', jsonb_build_object('major', 'Ngành bịa')))$$,
                '23514', 'L-09: không lưu được ngành ngoài danh mục');
reset role;

-- L-14: tài khoản Google / Apple mới phải hoàn tất đăng ký
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000103', 'google-dn@test.local', '{"provider":"google","providers":["google"]}',
   '{"full_name":"Trần Google","avatar_url":"https://lh3.googleusercontent.com/a/x"}'),
  ('aaaaaaaa-0000-4000-8000-000000000104', '24520104@gm.uit.edu.vn', '{"provider":"apple","providers":["apple"]}', '{}');
insert into test.ids values ('G', 'aaaaaaaa-0000-4000-8000-000000000103'), ('AP', 'aaaaaaaa-0000-4000-8000-000000000104');
select test.ok((select signup_pending and consented_at is null and avatar_url is not null and full_name = 'Trần Google'
                  from public."Profile" where id = test.id('G')), 'L-14: tài khoản Google mới chờ hoàn tất đăng ký, chưa đồng ý điều khoản');
select test.ok((select signup_pending from public."Profile" where id = test.id('C3')) = false, 'L-14: đăng ký bằng email không phải chờ');
select test.ok((public.custom_access_token_hook(jsonb_build_object('user_id', test.id('G'), 'claims', '{}'::jsonb)) -> 'claims' ->> 'signup_pending') = 'true',
               'L-14: JWT có claim signup_pending');
select test.login('G'); set role authenticated;
select test.err($$update public."Profile" set signup_pending = false where id = test.id('G')$$, '42501', 'L-14: không tự bỏ bước hoàn tất đăng ký');
select test.err($$select public.complete_signup(jsonb_build_object('role','company','full_name','Trần Google','company_name','Công ty Google Thử'))$$,
                '23514', 'L-14: phải đồng ý điều khoản');
select test.err($$select public.complete_signup(jsonb_build_object('role','lecturer','full_name','Trần Google','accepted_terms',true))$$,
                '23514', 'L-14: không tự chọn vai trò giảng viên / admin');
select test.err($$select public.complete_signup(jsonb_build_object('role','company','full_name','Trần Google','accepted_terms',true))$$,
                '23514', 'L-14: doanh nghiệp phải có tên doanh nghiệp');
select public.complete_signup(jsonb_build_object('role', 'company', 'full_name', 'Trần Google', 'company_name', 'Công ty Google Thử',
  'phone', '0901234567', 'website', 'https://google-thu.vn', 'accepted_terms', true));
select test.err($$select public.complete_signup(jsonb_build_object('role','student','full_name','Trần Google','major','Khoa học Máy tính','accepted_terms',true))$$,
                '23514', 'L-14: hoàn tất một lần');
reset role;
select test.ok((select role = 'company' and not signup_pending and consented_at is not null from public."Profile" where id = test.id('G')),
               'L-14: hoàn tất -> doanh nghiệp, đã đồng ý điều khoản');
select test.ok((select name = 'Công ty Google Thử' and representative_name = 'Trần Google' and contact_email = 'google-dn@test.local'
                  from public."Company" where owner_id = test.id('G')), 'L-14 + L-08: tạo hồ sơ doanh nghiệp, người đại diện = người đăng ký');
select test.ok((public.custom_access_token_hook(jsonb_build_object('user_id', test.id('G'), 'claims', '{}'::jsonb)) -> 'claims') ? 'signup_pending' = false,
               'L-14: hoàn tất xong JWT không còn claim signup_pending');
select test.login('AP'); set role authenticated;
select test.err($$select public.complete_signup(jsonb_build_object('role','student','full_name','Sinh viên Apple','accepted_terms',true))$$,
                '23514', 'L-14: sinh viên phải chọn ngành');
select public.complete_signup(jsonb_build_object('role', 'student', 'full_name', 'Sinh viên Apple', 'major', 'Kỹ thuật Phần mềm',
  'cohort', 'K2024', 'accepted_terms', true));
reset role;
select test.ok((select p.role = 'student' and p.student_code = '24520104' and f.code = 'SE'
                  from public."Profile" p join public."Faculty" f on f.id = p.faculty_id where p.id = test.id('AP')),
               'L-14: hoàn tất -> sinh viên, giữ MSSV theo email trường, khoa theo ngành');

-- L-13: admin quản lý tài khoản
select test.login('L'); set role authenticated;
select test.err($$select * from public.admin_list_accounts()$$, '42501', 'L-13: giảng viên không xem được danh sách tài khoản');
select test.err($$select public.admin_update_account(test.id('M'), '{"is_active":false}')$$, '42501', 'L-13: giảng viên không khóa được tài khoản');
reset role;
select test.login('Q'); set role authenticated;
select test.ok((select count(*) from public.admin_list_accounts(p_query => 'dn-moi@test')) = 1, 'L-13: admin tìm tài khoản theo email đăng nhập');
select test.ok((select email = 'dn-moi@test.local' and company_name = 'Công ty Thử Nghiệm' and total_count = 1
                  from public.admin_list_accounts(p_query => 'cong ty thu nghiem')), 'L-13: tìm theo tên doanh nghiệp không dấu, trả email + tổng số');
select test.ok((select bool_and(role = 'lecturer') and count(*) >= 1 from public.admin_list_accounts(p_role => 'lecturer')), 'L-13: lọc theo vai trò');
select test.ok((select count(*) from public.admin_list_accounts(p_limit => 2)) = 2, 'L-13: phân trang ở server');
select test.err($$select public.admin_update_account(test.id('Q'), '{"role":"student"}')$$, '23514', 'L-13: admin không tự đổi vai trò của mình');
select test.err($$select public.admin_update_account(test.id('Q'), '{"is_active":false}')$$, '23514', 'L-13: admin không tự khóa mình');
select test.err($$select public.admin_update_account(test.id('C3'), '{"role":"student"}')$$, '23514', 'L-13: không đổi vai trò tài khoản doanh nghiệp');
select test.err($$select public.admin_update_account(test.id('M'), '{"role":"company"}')$$, '23514', 'L-13: không đổi sang doanh nghiệp');
select test.err($$select public.admin_update_account(test.id('A'), '{"role":"lecturer"}')$$, '23514', 'L-13: sinh viên còn ở trong nhóm không đổi được vai trò');
select test.err($$select public.admin_update_account(test.id('M'), '{"student_code":"12ab"}')$$, '23514', 'L-13: MSSV sai định dạng');
select test.err($$select public.admin_update_account(test.id('M'), '{"student_code":"24520001"}')$$, '23505', 'L-13: MSSV trùng tài khoản khác');
select public.admin_update_account(test.id('M'), '{"student_code":"24520777"}');
select test.ok((select student_code from public."Profile" where id = test.id('M')) = '24520777', 'L-13 + L-22: admin sửa MSSV');
select public.admin_update_account(test.id('M'), '{"role":"lecturer"}');
select test.ok((select role = 'lecturer' and student_code is null from public."Profile" where id = test.id('M')),
               'L-13: nâng sinh viên thành giảng viên, MSSV bị xóa');
select public.admin_update_account(test.id('M'), '{"is_active":false}');
reset role;
select test.login('M'); set role authenticated;
select test.ok(not app.is_staff(), 'L-13: giảng viên bị khóa mất quyền giảng viên ngay');
reset role;
select test.login('Q'); set role authenticated;
select public.admin_update_account(test.id('M'), '{"is_active":true}');
reset role;
select test.login('M'); set role authenticated;
select test.ok(app.is_staff(), 'L-13: mở khóa -> có lại quyền giảng viên');
reset role;

-- L-28: bài gửi duyệt phải đủ trường bắt buộc
select test.login('C'); set role authenticated;
select test.err_commit($$select public.create_business_problem(jsonb_build_object('title','Thiếu quyền lợi','summary','Tóm tắt đủ dài',
                         'description',repeat('x',40),'collaboration_type','other','deadline_on',(app.today_vn() + 5)::text,
                         'tag_names',jsonb_build_object('fields',jsonb_build_array('Trí tuệ nhân tạo (AI)'),'techs',jsonb_build_array('Python')),
                         'deliverables',jsonb_build_array(jsonb_build_object('title','Báo cáo'))))$$,
                       '23514', 'L-28: bài toán thiếu quyền lợi không gửi duyệt được');
select test.err_commit($$select public.create_business_problem(jsonb_build_object('title','Thiếu kỹ năng','summary','Tóm tắt đủ dài',
                         'description',repeat('x',40),'collaboration_type','other','deadline_on',(app.today_vn() + 5)::text,
                         'tag_names',jsonb_build_object('fields',jsonb_build_array('Trí tuệ nhân tạo (AI)')),
                         'benefits',jsonb_build_array(jsonb_build_object('title','Chứng nhận')),
                         'deliverables',jsonb_build_array(jsonb_build_object('title','Báo cáo'))))$$,
                       '23514', 'L-28: bài toán thiếu kỹ năng mong muốn không gửi duyệt được');
select test.remember('PQ', public.create_business_problem(test.req('problem') || jsonb_build_object('title', 'Bài toán đủ trường',
  'summary', 'Bài toán có đủ trường bắt buộc', 'description', repeat('Mô tả bài toán đủ trường. ', 3), 'collaboration_type', 'other',
  'deadline_on', (app.today_vn() + 5)::text)));
select test.ok((select review_status from public."Post" where id = test.id('PQ')) = 'pending', 'L-28: bài toán đủ trường -> chờ duyệt');
select test.err($$select public.update_post(test.id('PQ'), test.req('problem') || jsonb_build_object('title','Bài toán đủ trường','summary','Tóm tắt đủ dài',
                  'description',repeat('x',40),'collaboration_type','other','deadline_on',(app.today_vn() + 5)::text,'benefits','[]'::jsonb))$$,
                '23514', 'L-28: sửa bài chờ duyệt bỏ hết quyền lợi bị chặn');
reset role;
select test.login('A'); set role authenticated;
select test.err_commit($$select public.create_portfolio_item(jsonb_build_object('post_type','product','team_id',test.id('TEAM_A'),'title','Thiếu kết quả',
                         'summary','Tóm tắt đủ dài','description',repeat('x',40),
                         'tag_names',jsonb_build_object('fields',jsonb_build_array('Trí tuệ nhân tạo (AI)'),'techs',jsonb_build_array('Python'))))$$,
                       '23514', 'L-28: sản phẩm thiếu kết quả nổi bật không gửi duyệt được');
select test.err_commit($$select public.create_portfolio_item(jsonb_build_object('post_type','product','team_id',test.id('TEAM_A'),'title','Thiếu lĩnh vực',
                         'summary','Tóm tắt đủ dài','description',repeat('x',40),
                         'tag_names',jsonb_build_object('techs',jsonb_build_array('Python')),
                         'highlights',jsonb_build_array(jsonb_build_object('title','Kết quả'))))$$,
                       '23514', 'L-28: sản phẩm thiếu lĩnh vực không gửi duyệt được');
reset role;

-- U-86: danh mục 12 lĩnh vực (20261211000003): lĩnh vực mới dùng được; lĩnh vực đã tắt và tên cũ bị chặn khi đăng bài
select test.ok((select count(*) from public."Tag" where tag_kind = 'field' and is_active) = 12, 'U-86: đúng 12 lĩnh vực đang dùng');
select test.ok((select name from public."Tag" where tag_kind = 'field' and slug = 'tri-tue-nhan-tao-ai') = 'Trí tuệ nhân tạo (AI)'
               and not exists (select 1 from public."Tag" where tag_kind = 'field' and slug = 'tri-tue-nhan-tao'),
               'U-86: "Trí tuệ nhân tạo" đổi tên tại chỗ thành "Trí tuệ nhân tạo (AI)"');
select test.login('C'); set role authenticated;
select test.ok(app.ensure_tag('Khoa học máy tính', array['field']::public."TagKind"[]) is not null, 'U-86: lĩnh vực mới có trong danh mục');
select test.err($$select public.create_business_problem(test.req('problem') || jsonb_build_object('title','Lĩnh vực đã tắt',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40),'collaboration_type','other','deadline_on',(app.today_vn() + 5)::text,
                  'tag_names',jsonb_build_object('fields',jsonb_build_array('Y tế số'),'techs',jsonb_build_array('Python'))))$$,
                '23514', 'U-86: lĩnh vực đã tắt (Y tế số) bị chặn');
select test.err($$select public.create_business_problem(test.req('problem') || jsonb_build_object('title','Tên lĩnh vực cũ',
                  'summary','Tóm tắt đủ dài','description',repeat('x',40),'collaboration_type','other','deadline_on',(app.today_vn() + 5)::text,
                  'tag_names',jsonb_build_object('fields',jsonb_build_array('Trí tuệ nhân tạo'),'techs',jsonb_build_array('Python'))))$$,
                '23514', 'U-86: tên lĩnh vực cũ (Trí tuệ nhân tạo) bị chặn');
reset role;

-- L-11: tệp bài đăng theo frontend (JPG, PNG, PDF; 10 MB); tệp kết nối giữ PDF, DOCX, PPTX… 20 MB cho đề xuất (C-05)
select test.ok((select value from public."SystemSetting" where setting_key = 'post_attachment_allowed_mime') = '["application/pdf","image/jpeg","image/png"]'::jsonb
               and (select value from public."SystemSetting" where setting_key = 'connection_attachment_max_mb') = '20'::jsonb
               and (select value ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
                      from public."SystemSetting" where setting_key = 'attachment_allowed_mime'),
               'L-11: SystemSetting cho tệp bài đăng JPG, PNG, PDF; tệp kết nối vẫn nhận PPTX, tối đa 20 MB');
select test.ok((select file_size_limit = 10485760 and allowed_mime_types = array['application/pdf','image/jpeg','image/png']
                  from storage.buckets where id = 'post-attachments')
               and (select file_size_limit = 20971520 from storage.buckets where id = 'connection-attachments'),
               'L-11: bucket post-attachments theo frontend, bucket connection-attachments giữ 20 MB');
select test.login('C'); set role authenticated;
select test.err($$insert into public."Attachment" (post_id, attachment_kind, label, file_name, storage_path, mime_type, size_bytes, uploaded_by)
                  values (test.id('PQ'), 'post_file', 'Tài liệu', 'tai-lieu.docx', test.id('PQ') || '/tai-lieu.docx',
                          'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 2048, test.id('C'))$$,
                '23514', 'L-11: không nhận tệp Word');
select test.err($$insert into public."Attachment" (post_id, attachment_kind, label, file_name, storage_path, mime_type, size_bytes, uploaded_by)
                  values (test.id('PQ'), 'post_file', 'Ảnh lớn', 'anh.png', test.id('PQ') || '/anh.png', 'image/png', 11 * 1024 * 1024, test.id('C'))$$,
                '23514', 'L-11: tệp quá 10 MB bị chặn');
reset role;

-- D-09: bỏ bảng ItemMember
select test.ok(to_regclass('public."ItemMember"') is null and to_regprocedure('app.tg_itemmember_check()') is null,
               'D-09: đã xóa bảng ItemMember và trigger của bảng');

-- ================================================================ U-41: GIAO DIỆN THEO LƯỢNG DỮ LIỆU
-- Mức dữ liệu theo số dòng bảng "Post" (không tính bài đã xóa mềm): 0 = mới lập, dưới home_few_posts = ít, còn lại = nhiều
select test.ok((select value from public."SystemSetting" where setting_key = 'home_few_posts') = '20'::jsonb,
               'U-41: ngưỡng "ít dữ liệu" là 20 dòng của bảng Post (SystemSetting.home_few_posts)');
select test.logout(); set role anon;
select test.ok(public.platform_scale() in ('empty', 'few', 'many') and public.home_overview() ->> 'scale' = public.platform_scale(),
               'U-41: khách đọc được mức dữ liệu và số liệu trang chủ');
select test.err($$select app.platform_scale()$$, '42501', 'U-41: khách không gọi thẳng hàm nội bộ app.platform_scale');
select test.ok(exists (select 1 from jsonb_array_elements(public.home_overview() -> 'showcase') s
                        where s ->> 'title' = 'Hệ thống gợi ý sản phẩm' and s ->> 'description' = 'Tăng 18% chuyển đổi'),
               'U-41: kết nối hoàn thành được chấm 5 sao là dự án tiêu biểu (kèm kết quả)');
select test.ok(not (public.home_overview() ? 'contact_email')
               and not exists (select 1 from jsonb_array_elements(public.home_overview() -> 'partners') p
                                where p ? 'contact_email' or p ? 'phone'),
               'U-41: số liệu trang chủ không kèm email, số điện thoại của doanh nghiệp');
reset role;
select test.ok((select (o ->> 'products')::int = (select count(*) from public."PortfolioItem" i join public."Post" p on p.id = i.id
                                                  where p.review_status = 'approved' and p.hidden_at is null and p.deleted_at is null)
                  and (o ->> 'connections')::int = (select count(*) from public."ConnectionRequest" where status in ('in_progress', 'completed'))
                  and (select count(*) from jsonb_object_keys(o -> 'faculty_products')) > 0
                from (select public.home_overview() as o) x),
               'U-41: số sản phẩm công khai, số kết nối đã chấp nhận, sản phẩm theo khoa đúng với dữ liệu');

-- Ba mức đổi theo số dòng; chạy trong giao dịch rồi hoàn tác để không ảnh hưởng dữ liệu
begin;
select test.logout();
create temp table u41 on commit drop as select count(*) as n from public."Post" where deleted_at is null;
-- bài chờ duyệt tính vào mức dữ liệu nhưng không vào số sản phẩm công khai, khách không đọc được bài đó
create temp table u41_before on commit drop as select (public.home_overview() ->> 'products')::int as products;
grant select on u41_before to anon;
select test.login('A'); set local role authenticated;
select test.remember('U41P', public.create_portfolio_item(test.req('item') || jsonb_build_object(
  'post_type', 'product', 'team_id', test.id('TEAM_A'), 'title', 'Sản phẩm chờ duyệt U-41',
  'summary', 'Sản phẩm vừa gửi duyệt', 'description', repeat('Sản phẩm vừa gửi duyệt của nhóm. ', 3))));
reset role;
select test.logout();
update public."SystemSetting" set value = to_jsonb((select n from u41) + 1) where setting_key = 'home_few_posts';
set local role anon;
select test.ok(public.platform_scale() = 'many', 'U-41: đủ home_few_posts dòng (tính cả bài chờ duyệt) -> nhiều');
select test.ok((public.home_overview() ->> 'products')::int = (select products from u41_before),
               'U-41: bài chờ duyệt không tính vào số sản phẩm công khai');
select test.ok(not exists (select 1 from public."Post" where id = test.id('U41P')), 'U-41: khách không đọc được bài chờ duyệt');
reset role;
update public."Post" set deleted_at = now() where id = test.id('U41P');
set local role anon;
select test.ok(public.platform_scale() = 'few', 'U-41: bài đã xóa mềm không tính -> dưới home_few_posts dòng -> ít');
reset role;
set local session_replication_role = replica;
delete from public."Post";
set local session_replication_role = origin;
set local role anon;
select test.ok(public.platform_scale() = 'empty' and public.home_overview() ->> 'scale' = 'empty'
               and (public.home_overview() ->> 'products')::int = 0,
               'U-41: chưa có bài nào -> mới lập');
reset role;
rollback;
