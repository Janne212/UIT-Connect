-- =====================================================================================
-- Bộ kiểm thử schema v1.1: RLS + trigger + RPC cho các luồng giai đoạn 1 (chạy bằng run.sh).
-- Mỗi khối: đăng nhập giả lập (test.login) -> set role authenticated -> thao tác như client
-- (RLS + quyền cột áp dụng đầy đủ) -> reset role.
-- =====================================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;

-- ================================================================ 1. TÀI KHOẢN
select test.ok((select role from public."Profile" where id = test.id('X')) = 'student', 'Đăng ký tự xưng admin qua metadata vẫn là student');
select test.ok((select role from public."Profile" where id = test.id('C')) = 'company', 'Đăng ký chọn Doanh nghiệp -> role company');
select test.ok((select student_code from public."Profile" where id = test.id('A')) = '24520001', 'MSSV sinh từ email @gm.uit.edu.vn');
select test.ok((select student_code from public."Profile" where id = test.id('A2')) is null, 'Email ngoài UIT không sinh MSSV');

select test.login('A'); set role authenticated;
select test.err($$update public."Profile" set role = 'admin' where id = test.id('A')$$, '42501', 'Sinh viên tự nâng role bị từ chối');
select test.err($$update public."Profile" set is_active = false where id = test.id('A')$$, '42501', 'Không tự đổi is_active');
select test.err($$update public."Profile" set student_code = '99999999' where id = test.id('A')$$, '42501', 'Không tự sửa MSSV');
update public."Profile" set headline = 'Sinh viên năm 3 KTPM', contact_email = 'a.personal@gmail.com' where id = test.id('A');
update public."Profile" set headline = 'hack' where id = test.id('B');
select test.err($$select public.rpc_admin_set_role(test.id('B'), 'admin')$$, '42501', 'Sinh viên không gọi được RPC admin');
reset role;
select test.ok((select headline from public."Profile" where id = test.id('A')) = 'Sinh viên năm 3 KTPM', 'Sửa cột trình bày của chính mình được phép');
select test.ok((select headline from public."Profile" where id = test.id('B')) is null, 'Không sửa được hồ sơ người khác (RLS)');

select set_config('request.jwt.claims', '', false); set role anon;
select test.err($$select id from public."Post"$$, '42501', 'Khách (anon) không đọc được bảng Post');
select test.err($$select id from public."Profile"$$, '42501', 'Khách (anon) không đọc được Profile');
select test.err($$select * from public."ConnectionDashboard"$$, '42501', 'Khách (anon) không đọc được view');
reset role;

-- ================================================================ 2. DOANH NGHIỆP
select test.login('C'); set role authenticated;
insert into public."Company" (owner_id, name, contact_email, phone, website, short_description, representative_name, representative_title)
values (test.id('C'), 'Công ty Cổ phần C', 'lienhe@c.vn', '(+84) 28 1234 5678', 'https://c.vn', 'Phần mềm doanh nghiệp', 'Trần Văn C', 'Giám đốc kỹ thuật');
select test.err($$insert into public."Company" (owner_id, name, contact_email) values (test.id('C'), 'Công ty thứ hai', 'x@c.vn')$$,
                '23505', 'Mỗi tài khoản chỉ một doanh nghiệp');
select test.err($$insert into public."Company" (owner_id, name, contact_email, representative_title) values (test.id('C'), 'Thiếu đại diện', 'x@c.vn', 'CTO')$$,
                '23514', 'Có chức vụ đại diện thì phải có tên đại diện (ck_company_rep)');
insert into public."CompanyTag" (company_id, tag_id) values (app.my_company_id(), test.tag('dich-vu-cntt'));
select test.err($$insert into public."CompanyTag" (company_id, tag_id) values (app.my_company_id(), test.tag('tri-tue-nhan-tao'))$$,
                '23514', 'Nhãn lĩnh vực (field) không gắn được cho doanh nghiệp');
select test.err($$update public."Company" set owner_id = test.id('A')$$, '42501', 'Không đổi được chủ doanh nghiệp');
reset role;

select test.login('C2'); set role authenticated;
insert into public."Company" (owner_id, name, contact_email) values (test.id('C2'), 'MoMo', 'hr@c2.vn');
select test.ok(true, 'Tên doanh nghiệp 4 ký tự được nhận (tối thiểu 2)');
reset role;

select test.login('A'); set role authenticated;
select test.err($$insert into public."Company" (owner_id, name, contact_email) values (test.id('A'), 'SV lập công ty', 'a@a.vn')$$,
                '23514', 'Sinh viên không tạo được doanh nghiệp (trigger chặn trước RLS)');
reset role;

-- ================================================================ 3. NHÓM + LỜI MỜI
select test.login('A'); set role authenticated;
do $$ declare v uuid; begin
  insert into public."StudentTeam" (name, description, created_by) values ('Nhóm AI UIT', 'Nghiên cứu trí tuệ nhân tạo', test.id('A')) returning id into v;
  perform test.remember('TEAM_A', v);
end $$;
select test.ok((select member_role::text || '/' || membership_status from public."TeamMember"
                 where team_id = test.id('TEAM_A') and profile_id = test.id('A')) = 'leader/active', 'Người tạo nhóm là trưởng nhóm đang hoạt động');
select public.rpc_invite_team_member(test.id('TEAM_A'), test.id('B'));
select test.err($$select public.rpc_invite_team_member(test.id('TEAM_A'), test.id('B'))$$, 'P0001', 'Không mời trùng khi lời mời đang chờ');
select test.err($$select public.rpc_invite_team_member(test.id('TEAM_A'), test.id('C'))$$, 'P0001', 'Không mời được tài khoản doanh nghiệp');
select public.rpc_invite_team_member(test.id('TEAM_A'), test.id('D'));
select test.err($$insert into public."TeamMember" (team_id, profile_id) values (test.id('TEAM_A'), test.id('X'))$$, '42501', 'Không thêm thành viên trực tiếp (chỉ qua RPC)');
reset role;

select test.login('B'); set role authenticated;
select test.ok(not app.is_team_member(test.id('TEAM_A')), 'Lời mời chưa nhận chưa tính là thành viên');
select test.ok((select count(*) from public."Notification" where type = 'team_invitation_received') = 1, 'Người được mời nhận thông báo');
select public.rpc_respond_team_invitation(test.id('TEAM_A'), true);
select test.ok(app.is_team_member(test.id('TEAM_A')), 'Nhận lời -> thành viên đang hoạt động');
select test.err($$select public.rpc_invite_team_member(test.id('TEAM_A'), test.id('X'))$$, '42501', 'Thành viên thường không mời được người khác');
reset role;
select test.ok((select joined_at is not null from public."TeamMember" where team_id = test.id('TEAM_A') and profile_id = test.id('B')), 'joined_at tự điền khi nhận lời');

select test.login('D'); set role authenticated;
select public.rpc_respond_team_invitation(test.id('TEAM_A'), false);
reset role;
select test.ok((select membership_status from public."TeamMember" where team_id = test.id('TEAM_A') and profile_id = test.id('D')) = 'declined', 'Từ chối lời mời -> declined');

select test.login('C'); set role authenticated;
select test.err($$insert into public."StudentTeam" (name, created_by) values ('Nhóm của DN', test.id('C'))$$, '42501', 'Doanh nghiệp không tạo được nhóm');
reset role;
select test.login('A2'); set role authenticated;
do $$ declare v uuid; begin
  insert into public."StudentTeam" (name, created_by) values ('Nhóm Web A2', test.id('A2')) returning id into v;
  perform test.remember('TEAM_A2', v);
end $$;
reset role;

select test.login('A'); set role authenticated;
select test.err($$select public.rpc_leave_team(test.id('TEAM_A'))$$, 'P0001', 'Trưởng nhóm phải chuyển quyền trước khi rời');
reset role;

-- ================================================================ 4. TẠO PROJECT / PRODUCT / PAPER (chức năng 2)
select test.login('A'); set role authenticated;
do $$ begin
  perform test.remember('ITEM_PROJECT', public.rpc_create_portfolio_item(jsonb_build_object(
    'post_type', 'project', 'team_id', test.id('TEAM_A'),
    'title', 'Chatbot trí tuệ nhân tạo hỗ trợ tuyển sinh',
    'summary', 'Chatbot trả lời câu hỏi tuyển sinh dùng mô hình ngôn ngữ lớn',
    'description', 'Hệ thống hỏi đáp tuyển sinh dùng RAG trên tài liệu quy chế của trường, triển khai trên web.',
    'project_form', 'graduation_project', 'advisor_id', test.id('L'), 'started_on', '2026-02-01', 'finished_on', '2026-06-30',
    'links', jsonb_build_array(jsonb_build_object('type','github','label','Mã nguồn','url','https://github.com/uit/chatbot')),
    'tag_ids', jsonb_build_array(test.tag('tri-tue-nhan-tao'), test.tag('python')),
    'member_ids', jsonb_build_array(test.id('A'), test.id('B')),
    'highlights', jsonb_build_array(jsonb_build_object('title','Độ chính xác','metric_value','92%')))));
  perform test.remember('ITEM_PRODUCT', public.rpc_create_portfolio_item(jsonb_build_object(
    'post_type', 'product', 'team_id', test.id('TEAM_A'), 'parent_id', test.id('ITEM_PROJECT'),
    'title', 'EduBot bản demo', 'summary', 'Bản chạy thử của chatbot tuyển sinh',
    'description', 'Bản demo triển khai trên máy chủ của khoa, hỗ trợ hỏi đáp tuyển sinh theo thời gian thực.')));
  perform test.remember('ITEM_PAPER', public.rpc_create_portfolio_item(jsonb_build_object(
    'post_type', 'paper', 'team_id', test.id('TEAM_A'),
    'title', 'Đánh giá RAG cho hỏi đáp tuyển sinh', 'summary', 'Bài báo đánh giá kiến trúc RAG',
    'description', 'Bài báo trình bày phương pháp đánh giá chất lượng câu trả lời của hệ thống RAG.',
    'paper_application', 'Tư vấn tuyển sinh tự động')));
end $$;
select test.ok((select review_status from public."Post" where id = test.id('ITEM_PROJECT')) = 'pending_review', 'Bài mới ở trạng thái chờ duyệt');
select test.ok((select submission_no from public."PostReview" where post_id = test.id('ITEM_PROJECT')) = 1, 'Tạo bài sinh lần gửi duyệt 01');
select test.ok((select post_code from public."Post" where id = test.id('ITEM_PROJECT')) ~ '^P[0-9]{6}$', 'Mã bài P000001 tự sinh');
select test.ok((select count(*) from public."ItemMember" where item_id = test.id('ITEM_PROJECT')) = 2, 'Ghi tác giả sản phẩm');
select test.ok((select count(*) from public."PostTag" where post_id = test.id('ITEM_PROJECT')) = 2, 'Ghi nhãn bài');
select test.ok((select metric_value from public."PostContentItem" where post_id = test.id('ITEM_PROJECT')) = '92%', 'Ghi kết quả nổi bật');
select test.ok((select parent_id is null from public."PortfolioItem" where id = test.id('ITEM_PAPER')), 'Paper được đứng riêng (không bắt buộc project cha)');
select test.err($$select public.rpc_create_portfolio_item(jsonb_build_object('post_type','product','team_id',test.id('TEAM_A'),
                   'title','Tác giả lạ','summary','Tác giả đã từ chối lời mời','description','Thử thêm tác giả không phải thành viên đang hoạt động của nhóm.',
                   'member_ids', jsonb_build_array(test.id('D'))))$$, '23514', 'Tác giả phải là thành viên đang hoạt động');
select test.err($$select public.rpc_create_portfolio_item(jsonb_build_object('post_type','product','team_id',test.id('TEAM_A'),
                   'title','Sai nhãn','summary','Gắn nhãn ngành cho sản phẩm','description','Nhãn ngành (industry) không thuộc nhóm nhãn của bài đăng sản phẩm.',
                   'tag_ids', jsonb_build_array(test.tag('ban-le'))))$$, '23514', 'Nhãn ngành không gắn được cho sản phẩm');
select test.err($$select public.rpc_create_portfolio_item(jsonb_build_object('post_type','project','team_id',test.id('TEAM_A'),
                   'title','Ngắn','summary','ngắn','description','ngắn'))$$, '23514', 'Tóm tắt/mô tả quá ngắn bị CHECK chặn');
select test.err($$select public.rpc_create_portfolio_item(jsonb_build_object('post_type','project','team_id',test.id('TEAM_A2'),
                   'title','Đăng hộ nhóm khác','summary','Không phải thành viên','description','Sinh viên A không thuộc nhóm A2 nên không đăng được bài.'))$$,
                '42501', 'Không đăng bài cho nhóm mình không tham gia');
select test.err($$insert into public."Post" (post_type, title, summary, description, created_by)
                   values ('project','Ghi thẳng','Ghi thẳng vào bảng','Client không được insert trực tiếp vào bảng Post.', test.id('A'))$$,
                '42501', 'Client không insert thẳng bảng Post');
select test.err($$update public."Post" set review_status = 'approved' where id = test.id('ITEM_PROJECT')$$, '42501', 'Không tự duyệt bài của mình');
reset role;
select test.ok((select faculty_id from public."PortfolioItem" where id = test.id('ITEM_PROJECT')) = (select id from public."Faculty" where code = 'CS'),
               'Khoa của sản phẩm gán từ khoa người tạo');

select test.login('A2'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('ITEM_PROJECT')) = 0, 'Nhóm khác không thấy bài chờ duyệt');
select test.err($$select public.rpc_create_portfolio_item(jsonb_build_object('post_type','product','team_id',test.id('TEAM_A2'),'parent_id',test.id('ITEM_PROJECT'),
                   'title','Cha của nhóm khác','summary','Project cha thuộc nhóm khác','description','Không được gắn project cha của nhóm khác cho sản phẩm.'))$$,
                'P0001', 'Project cha phải cùng nhóm');
reset role;

-- ================================================================ 5. TẠO BÀI TOÁN (chức năng 3)
select test.login('C'); set role authenticated;
do $$ begin
  perform test.remember('P1', public.rpc_create_business_problem(jsonb_build_object(
    'title', 'Tối ưu hóa mô hình LLM trên thiết bị biên',
    'summary', 'Chạy mô hình ngôn ngữ trên thiết bị IoT bộ nhớ thấp',
    'description', 'Doanh nghiệp cần chạy mô hình ngôn ngữ trên thiết bị biên với bộ nhớ dưới 2GB.',
    'collaboration_type', 'research_funded', 'deadline_on', (current_date + 60)::text,
    'team_size_min', 3, 'team_size_max', 5, 'funding_amount_vnd', 50000000, 'estimated_duration_days', 90,
    'extra', jsonb_build_object('work_mode','remote'),
    'tag_ids', jsonb_build_array(test.tag('tri-tue-nhan-tao')),
    'requirements', jsonb_build_array(jsonb_build_object('title','Thành thạo PyTorch')),
    'deliverables', jsonb_build_array(jsonb_build_object('title','Mô hình lượng tử hóa')),
    'benefits', jsonb_build_array(jsonb_build_object('title','Kinh phí 50 triệu')))));
  perform test.remember('P3', public.rpc_create_business_problem(jsonb_build_object(
    'title', 'Hệ thống gợi ý sản phẩm thương mại điện tử', 'summary', 'Gợi ý sản phẩm cho sàn thương mại điện tử',
    'description', 'Xây dựng hệ thống gợi ý sản phẩm dựa trên lịch sử mua hàng của khách hàng.',
    'collaboration_type', 'internship', 'deadline_on', (current_date + 30)::text,
    'tag_ids', jsonb_build_array(test.tag('web-mobile')))));
end $$;
select test.ok((select review_status from public."Post" where id = test.id('P1')) = 'pending_review', 'Bài toán mới chờ duyệt');
select test.ok((select count(*) from public."PostContentItem" where post_id = test.id('P1')) = 3, 'Ghi yêu cầu / bàn giao / quyền lợi');
select test.err($$select public.rpc_create_business_problem(jsonb_build_object('title','Thời hạn đã qua','summary','Thời hạn trong quá khứ',
                   'description','Bài toán có thời hạn trong quá khứ thì không được đăng.','collaboration_type','other','deadline_on',(current_date - 1)::text))$$,
                'P0001', 'Thời hạn trong quá khứ bị chặn');
select test.err($$select public.rpc_create_business_problem(jsonb_build_object('title','Nhóm ngược','summary','Quy mô nhóm sai thứ tự',
                   'description','Quy mô nhóm tối thiểu lớn hơn tối đa phải bị chặn bởi CHECK.','collaboration_type','other',
                   'deadline_on',(current_date + 5)::text,'team_size_min',6,'team_size_max',3))$$, '23514', 'Quy mô nhóm tối thiểu ≤ tối đa');
reset role;
select test.login('C2'); set role authenticated;
do $$ begin
  perform test.remember('P2', public.rpc_create_business_problem(jsonb_build_object(
    'title', 'Phân tích dữ liệu khách hàng thân thiết', 'summary', 'Phân khúc khách hàng thân thiết',
    'description', 'Phân tích hành vi mua sắm để đề xuất chương trình khách hàng thân thiết.',
    'collaboration_type', 'research_unfunded', 'deadline_on', (current_date + 45)::text, 'estimated_duration_days', 45)));
end $$;
update public."BusinessProblem" set deadline_on = current_date + 99 where id = test.id('P1');
reset role;
select test.ok((select deadline_on from public."BusinessProblem" where id = test.id('P1')) = current_date + 60, 'Không sửa được bài toán của doanh nghiệp khác (RLS)');

select test.login('A'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('P1')) = 0, 'Sinh viên không thấy bài toán chờ duyệt');
select test.err($$select public.rpc_create_business_problem(jsonb_build_object('title','SV đăng bài toán'))$$, '42501', 'Sinh viên không đăng được bài toán');
select test.err($$select public.rpc_review_post(test.id('P1'), true, null, null, null)$$, '42501', 'Sinh viên không duyệt được bài');
reset role;

-- ================================================================ 6. DUYỆT BÀI
select test.login('L'); set role authenticated;
select test.ok((select count(*) from public."ModerationQueue") = 6, 'Hàng đợi duyệt có 6 bài (3 sản phẩm + 3 bài toán)');
select test.err($$select public.rpc_review_post(test.id('P1'), false, null, 'Thiếu', true)$$, 'P0001', 'Từ chối thiếu lý do bị chặn');
select test.err($$select public.rpc_review_post(test.id('P1'), false, test.reason('connection_rejection','other'), 'Sai ngữ cảnh', true)$$,
                '23514', 'Lý do phải đúng ngữ cảnh post_rejection');
select public.rpc_review_post(test.id('P1'), true, null, null, null);
select public.rpc_review_post(test.id('P2'), true, null, null, null);
select public.rpc_review_post(test.id('P3'), true, null, null, null);
select public.rpc_review_post(test.id('ITEM_PROJECT'), true, null, null, null);
select public.rpc_review_post(test.id('ITEM_PRODUCT'), false, test.reason('post_rejection','insufficient_evidence'), 'Thiếu ảnh demo', true);
select public.rpc_review_post(test.id('ITEM_PAPER'), false, test.reason('post_rejection','duplicate_topic'), 'Trùng đề tài 2024', false);
select test.err($$select public.rpc_review_post(test.id('P1'), true, null, null, null)$$, 'P0002', 'Bài đã xử lý không xử lý lại');
reset role;
select test.ok((select published_at is not null from public."Post" where id = test.id('P1')), 'Duyệt lần đầu đặt published_at (Ngày đăng)');
select test.ok((select review_status from public."Post" where id = test.id('ITEM_PRODUCT')) = 'rejected', 'Post.review_status đồng bộ từ PostReview');
select test.ok((select count(*) from public."Notification" where recipient_id = test.id('B') and type = 'review_approved') = 1,
               'Thành viên nhóm nhận thông báo bài được duyệt');

select test.login('A'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('P1')) = 1, 'Duyệt xong sinh viên thấy bài toán');
select test.ok((select reason_note from public."PostReview" where post_id = test.id('ITEM_PRODUCT')) = 'Thiếu ảnh demo', 'Tác giả thấy lý do từ chối');
select public.rpc_update_post(test.id('ITEM_PRODUCT'), jsonb_build_object('summary', 'Bản chạy thử kèm ảnh demo đầy đủ'));
select test.ok((select max(submission_no) from public."PostReview" where post_id = test.id('ITEM_PRODUCT')) = 2, 'Sửa bài bị từ chối -> gửi duyệt lần 02');
select test.ok((select review_status from public."Post" where id = test.id('ITEM_PRODUCT')) = 'pending_review', 'Bài quay lại chờ duyệt');
select test.err($$select public.rpc_resubmit_post(test.id('ITEM_PAPER'))$$, 'P0001', 'Bài bị từ chối không cho gửi lại thì không gửi lại được');
select test.err($$select public.rpc_resubmit_post(test.id('ITEM_PROJECT'))$$, 'P0001', 'Không gửi lại bài đã duyệt');
reset role;
select test.login('A2'); set role authenticated;
select test.err($$select public.rpc_update_post(test.id('ITEM_PROJECT'), jsonb_build_object('title','Sửa bài người khác'))$$, '42501', 'Nhóm khác không sửa được bài');
reset role;
select test.login('L'); set role authenticated;
select public.rpc_review_post(test.id('ITEM_PRODUCT'), true, null, null, null);
reset role;

-- ================================================================ 7. TÌM KIẾM THEO LĨNH VỰC (chức năng 9)
select test.login('C'); set role authenticated;
select test.ok((select count(*) from public."Post" where search_tsv @@ plainto_tsquery('simple', 'tri tue nhan tao')) = 1, 'Tìm không dấu ra kết quả');
select test.ok((select count(*) from public."Post" where search_tsv @@ plainto_tsquery('simple', app.f_unaccent('trí tuệ nhân tạo'))) = 1, 'Tìm có dấu ra cùng kết quả');
select test.ok((select count(distinct p.id) from public."Post" p join public."PostTag" t on t.post_id = p.id
                 where t.tag_id = test.tag('tri-tue-nhan-tao') and p.post_type <> 'business_problem') = 1, 'Lọc sản phẩm theo lĩnh vực');
select test.ok((select count(*) from public."PostTag" where post_id = test.id('ITEM_PAPER')) = 0, 'Không đọc được nhãn của bài chưa công khai');
reset role;

-- ================================================================ 8. GỬI YÊU CẦU KẾT NỐI (chức năng 4)
select test.login('A'); set role authenticated;
do $$ begin
  perform test.remember('CR1', public.rpc_create_connection_request(jsonb_build_object(
    'problem_id', test.id('P1'), 'applicant_type', 'team', 'team_id', test.id('TEAM_A'), 'item_id', test.id('ITEM_PROJECT'),
    'message', 'Nhóm muốn thực hiện bài toán', 'technical_proposal', 'Lượng tử hóa 4-bit + chưng cất', 'ttl_days', 7)));
end $$;
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR1')) = 'pending', 'Yêu cầu ở trạng thái chờ phản hồi');
select test.ok((select count(*) from public."ConnectionParticipant" where connection_id = test.id('CR1')) = 3, 'Người tham gia: 2 thành viên + đại diện doanh nghiệp');
select test.err($$select public.rpc_create_connection_request(jsonb_build_object('problem_id',test.id('P1'),'applicant_type','team','team_id',test.id('TEAM_A'),'ttl_days',7))$$,
                'P0001', 'Gửi trùng yêu cầu đang chờ bị chặn');
select test.err($$select public.rpc_create_connection_request(jsonb_build_object('problem_id',test.id('P2'),'applicant_type','team','team_id',test.id('TEAM_A'),'ttl_days',5))$$,
                'P0001', 'Thời hạn ngoài danh sách cấu hình bị chặn');
select test.err($$select public.rpc_create_connection_request(jsonb_build_object('problem_id',test.id('P2'),'applicant_type','team','team_id',test.id('TEAM_A'),
                   'item_id',test.id('ITEM_PAPER'),'ttl_days',7))$$, 'P0001', 'Sản phẩm giới thiệu chưa duyệt bị chặn');
select test.err($$insert into public."ConnectionRequest" (problem_id, team_id, direction, requested_by) values (test.id('P2'), test.id('TEAM_A'), 'team_to_company', test.id('A'))$$,
                '42501', 'Client không insert thẳng ConnectionRequest');
reset role;
select test.ok((select count(*) from public."Notification" where recipient_id = test.id('C') and connection_id = test.id('CR1')) = 1, 'Doanh nghiệp nhận thông báo yêu cầu mới');

select test.login('B'); set role authenticated;
select test.err($$select public.rpc_create_connection_request(jsonb_build_object('problem_id',test.id('P3'),'applicant_type','team','team_id',test.id('TEAM_A'),'ttl_days',7))$$,
                '42501', 'Thành viên thường không gửi yêu cầu theo nhóm');
select test.ok((select count(*) from public."ConnectionRequest" where id = test.id('CR1')) = 1, 'Thành viên nhóm thấy yêu cầu của nhóm');
reset role;

-- kết nối cá nhân
select test.login('D'); set role authenticated;
do $$ begin
  perform test.remember('CR_D', public.rpc_create_connection_request(jsonb_build_object(
    'problem_id', test.id('P1'), 'applicant_type', 'individual', 'message', 'Em muốn tham gia cá nhân', 'ttl_days', 3)));
end $$;
select test.ok((select applicant_type::text || '/' || (team_id is null)::text from public."ConnectionRequest" where id = test.id('CR_D')) = 'individual/true',
               'Kết nối cá nhân: applicant_id = mình, không có nhóm');
select test.err($$select public.rpc_create_connection_request(jsonb_build_object('problem_id',test.id('P1'),'applicant_type','individual',
                   'item_id',test.id('ITEM_PROJECT'),'ttl_days',3))$$, 'P0001', 'Cá nhân chỉ giới thiệu sản phẩm của nhóm mình (và không gửi trùng)');
reset role;

select test.login('A2'); set role authenticated;
do $$ begin
  perform test.remember('CR_A2', public.rpc_create_connection_request(jsonb_build_object(
    'problem_id', test.id('P1'), 'applicant_type', 'team', 'team_id', test.id('TEAM_A2'), 'ttl_days', 3)));
end $$;
select test.ok((select count(*) from public."ConnectionRequest" where id = test.id('CR1')) = 0, 'Nhóm khác không đọc được kết nối của A');
select test.ok((select count(*) from public."ConnectionDashboard" where id = test.id('CR1')) = 0, 'View dashboard cũng không lộ');
reset role;

-- ================================================================ 9. PHẢN HỒI, RÚT, MỐC TIẾN ĐỘ, KẾT THÚC
select test.login('A'); set role authenticated;
select test.err($$select public.rpc_respond_connection(test.id('CR1'), true, null, null)$$, '42501', 'Người gửi không tự chấp nhận');
reset role;
select test.login('C'); set role authenticated;
select public.rpc_respond_connection(test.id('CR1'), true, null, null);
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR1')) = 'in_progress', 'Đồng ý -> đang thực hiện');
select test.ok((select expected_end_at > now() + interval '89 days' from public."ConnectionRequest" where id = test.id('CR1')), 'Hạn dự kiến theo ước lượng 90 ngày');
select test.ok((select string_agg(target_percent::text, ',' order by seq) from public."ConnectionMilestone" where connection_id = test.id('CR1')) = '50,75,100',
               'Sinh 3 mốc tiến độ mặc định 50/75/100');
reset role;
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P1')) = 'in_progress', 'Bài toán chuyển đang thực hiện');
select test.ok((select string_agg(status::text, ',') from public."ConnectionRequest" where id in (test.id('CR_A2'), test.id('CR_D'))) = 'rejected,rejected',
               'Các yêu cầu chờ khác tự bị từ chối (kèm lý do hệ thống)');

select test.login('A2'); set role authenticated;
select test.err($$select public.rpc_create_connection_request(jsonb_build_object('problem_id',test.id('P1'),'applicant_type','team','team_id',test.id('TEAM_A2'),'ttl_days',7))$$,
                'P0001', 'Bài toán đã có nhóm không nhận thêm yêu cầu');
reset role;

-- doanh nghiệp mời cá nhân / mời nhóm
select test.login('C2'); set role authenticated;
select test.err($$select public.rpc_create_connection_request(jsonb_build_object('problem_id',test.id('P2'),'applicant_type','individual','applicant_id',test.id('D'),
                   'message','Ngắn','ttl_days',7))$$, 'P0001', 'Lời mời của doanh nghiệp cần thư ngỏ >= 10 ký tự');
do $$ begin
  perform test.remember('INV_D', public.rpc_create_connection_request(jsonb_build_object(
    'problem_id', test.id('P2'), 'applicant_type', 'individual', 'applicant_id', test.id('D'),
    'message', 'Công ty muốn mời bạn phân tích dữ liệu', 'ttl_days', 7)));
  perform test.remember('INV_A', public.rpc_create_connection_request(jsonb_build_object(
    'problem_id', test.id('P2'), 'applicant_type', 'team', 'team_id', test.id('TEAM_A'),
    'message', 'Công ty muốn mời nhóm phân tích dữ liệu', 'ttl_days', 14)));
end $$;
reset role;
select test.login('D'); set role authenticated;
select test.err($$select public.rpc_respond_connection(test.id('INV_D'), false, null, 'Không có lý do')$$, 'P0001', 'Từ chối thiếu lý do bị chặn');
select public.rpc_respond_connection(test.id('INV_D'), false, test.reason('connection_rejection','resource_mismatch'), 'Em đang bận thực tập');
reset role;
select test.login('B'); set role authenticated;
select test.err($$select public.rpc_respond_connection(test.id('INV_A'), true, null, null)$$, '42501', 'Thành viên thường không phản hồi lời mời');
reset role;
select test.login('A'); set role authenticated;
select test.err($$select public.rpc_respond_connection(test.id('INV_A'), true, null, null)$$, '23514', 'Sinh viên đang thực hiện kết nối khác không nhận thêm (1 đề tài/sinh viên)');
reset role;
select test.login('C'); set role authenticated;
select test.err($$select public.rpc_withdraw_connection(test.id('INV_A'))$$, '42501', 'Người không gửi không rút được lời mời');
reset role;
select test.login('C2'); set role authenticated;
select public.rpc_withdraw_connection(test.id('INV_A'));
select test.ok((select status::text || '/' || (ended_at is not null)::text from public."ConnectionRequest" where id = test.id('INV_A')) = 'withdrawn/true', 'Rút lời mời -> withdrawn');
reset role;

-- mốc tiến độ + hoàn thành
select test.login('A'); set role authenticated;
select test.err($$select public.rpc_complete_milestone((select id from public."ConnectionMilestone" where connection_id = test.id('CR1') and seq = 1), null)$$,
                '42501', 'Sinh viên không xác nhận được mốc tiến độ');
reset role;
select test.login('C'); set role authenticated;
select test.err($$select public.rpc_end_connection(test.id('CR1'), 'completed', null, null, 'Mô hình lượng tử hóa', null)$$, 'P0001', 'Chưa đủ mốc thì chưa hoàn thành được');
select test.err($$select public.rpc_complete_milestone((select id from public."ConnectionMilestone" where connection_id = test.id('CR1') and seq = 2), null)$$,
                'P0001', 'Mốc phải xác nhận theo thứ tự');
select public.rpc_complete_milestone((select id from public."ConnectionMilestone" where connection_id = test.id('CR1') and seq = 1), 20000000);
select test.ok((select progress_percent from public."ConnectionProgress" where connection_id = test.id('CR1')) = 50, 'Tiến độ 50%');
select test.err($$select public.rpc_complete_milestone((select id from public."ConnectionMilestone" where connection_id = test.id('CR1') and seq = 2), 40000000)$$,
                '23514', 'Tổng giải ngân không vượt kinh phí bài toán');
select public.rpc_complete_milestone((select id from public."ConnectionMilestone" where connection_id = test.id('CR1') and seq = 2), 20000000);
select public.rpc_complete_milestone((select id from public."ConnectionMilestone" where connection_id = test.id('CR1') and seq = 3), null);
select test.err($$select public.rpc_end_connection(test.id('CR1'), 'completed', null, null, '  ', null)$$, 'P0001', 'Hoàn thành cần tên sản phẩm bàn giao');
select public.rpc_end_connection(test.id('CR1'), 'completed', null, null, 'Mô hình LLM lượng tử hóa 4-bit', 'Giảm 60% bộ nhớ');
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR1')) = 'completed', 'Kết nối hoàn thành');
reset role;
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P1')) = 'solved', 'Hoàn thành -> bài toán solved');
select test.ok((select count(*) from public."Notification" where recipient_id = test.id('B') and type = 'connection_progress') = 3, 'Nhóm nhận thông báo từng mốc');

-- dừng kết nối
select test.login('A'); set role authenticated;
do $$ begin perform test.remember('CR3', public.rpc_create_connection_request(jsonb_build_object(
  'problem_id', test.id('P3'), 'applicant_type', 'team', 'team_id', test.id('TEAM_A'), 'ttl_days', 30))); end $$;
reset role;
select test.login('C'); set role authenticated;
select public.rpc_respond_connection(test.id('CR3'), true, null, null);
select test.ok((select expected_end_at::date >= current_date + 29 from public."ConnectionRequest" where id = test.id('CR3')), 'Không có ước lượng -> hạn dự kiến theo Thời hạn bài toán');
select test.err($$select public.rpc_delete_post(test.id('P3'))$$, 'P0001', 'Không xóa bài toán đang có nhóm thực hiện');
select test.err($$select public.rpc_end_connection(test.id('CR3'), 'cancelled', null, 'Không có lý do', null, null)$$, 'P0001', 'Dừng cần chọn lý do');
select test.err($$select public.rpc_end_connection(test.id('CR3'), 'cancelled', test.reason('connection_rejection','other'), 'Sai ngữ cảnh', null, null)$$,
                '23514', 'Lý do dừng phải đúng ngữ cảnh connection_cancellation');
select public.rpc_end_connection(test.id('CR3'), 'cancelled', test.reason('connection_cancellation','company_changed_priority'), 'Đổi ưu tiên quý 4', null, null);
reset role;
select test.ok((select solve_status from public."BusinessProblem" where id = test.id('P3')) = 'open', 'Dừng -> bài toán mở lại');

-- rút yêu cầu của chính mình
select test.login('A'); set role authenticated;
do $$ begin perform test.remember('CR4', public.rpc_create_connection_request(jsonb_build_object(
  'problem_id', test.id('P3'), 'applicant_type', 'team', 'team_id', test.id('TEAM_A'), 'ttl_days', 7))); end $$;
reset role;
select test.login('C'); set role authenticated;
select test.err($$select public.rpc_withdraw_connection(test.id('CR4'))$$, '42501', 'Bên nhận không "rút" được yêu cầu (phải từ chối)');
reset role;

-- ================================================================ 10. TỆP ĐÍNH KÈM
select test.login('A'); set role authenticated;
insert into storage.objects (bucket_id, name, owner_id) values ('connection-attachments', test.id('CR1')::text || '/0001-proposal.pdf', test.id('A')::text);
insert into public."Attachment" (connection_id, attachment_kind, file_name, storage_path, mime_type, size_bytes, uploaded_by)
values (test.id('CR1'), 'proposal', 'proposal.pdf', test.id('CR1')::text || '/0001-proposal.pdf', 'application/pdf', 1024, test.id('A'));
select test.err($$insert into public."Attachment" (connection_id, attachment_kind, file_name, storage_path, mime_type, size_bytes, uploaded_by)
                   values (test.id('CR1'), 'proposal', 'virus.exe', 'x/virus.exe', 'application/x-msdownload', 10, test.id('A'))$$, '23514', 'MIME không cho phép bị chặn');
select test.err($$insert into public."Attachment" (connection_id, attachment_kind, file_name, storage_path, mime_type, size_bytes, uploaded_by)
                   values (test.id('CR1'), 'proposal', 'big.pdf', 'x/big.pdf', 'application/pdf', 21 * 1024 * 1024, test.id('A'))$$, '23514', 'Tệp kết nối > 20 MB bị chặn');
select test.err($$insert into public."Attachment" (post_id, attachment_kind, file_name, storage_path, mime_type, size_bytes, uploaded_by)
                   values (test.id('ITEM_PROJECT'), 'post_file', 'big.pdf', 'y/big.pdf', 'application/pdf', 11 * 1024 * 1024, test.id('A'))$$, '23514', 'Tệp bài đăng > 10 MB bị chặn');
insert into public."Attachment" (connection_id, attachment_kind, external_url, uploaded_by) values (test.id('CR1'), 'deliverable', 'https://github.com/uit/llm-edge', test.id('A'));
reset role;
select test.login('A2'); set role authenticated;
select test.ok((select count(*) from storage.objects where bucket_id = 'connection-attachments') = 0, 'Người ngoài không đọc được tệp kết nối');
select test.ok((select count(*) from public."Attachment" where connection_id = test.id('CR1')) = 0, 'Người ngoài không thấy dòng đính kèm');
select test.err($$insert into storage.objects (bucket_id, name, owner_id) values ('connection-attachments', test.id('CR1')::text || '/hack.pdf', test.id('A2')::text)$$,
                '42501', 'Người ngoài không tải tệp vào kết nối của người khác');
reset role;
select test.login('C'); set role authenticated;
select test.ok((select count(*) from public."Attachment" where connection_id = test.id('CR1')) = 2, 'Doanh nghiệp đọc được tệp/liên kết của kết nối');
reset role;

-- ================================================================ 11. HẾT HẠN TỰ ĐỘNG (cron)
select test.login('A'); set role authenticated;
select test.err($$select app.fn_expire_overdue()$$, '42501', 'Client không gọi được hàm cron');
reset role;
update public."ConnectionRequest" set created_at = now() - interval '9 days', expires_at = now() - interval '1 day' where id = test.id('CR4');
select test.login('A'); set role authenticated;
do $$ begin perform test.remember('ITEM_EXP', public.rpc_create_portfolio_item(jsonb_build_object('post_type','paper','team_id',test.id('TEAM_A'),
  'title','Paper sẽ hết hạn duyệt','summary','Paper để kiểm thử hết hạn','description','Paper này được đặt hạn duyệt trong quá khứ để kiểm thử cron.'))); end $$;
select public.rpc_invite_team_member(test.id('TEAM_A'), test.id('X'));
reset role;
update public."PostReview" set submitted_at = now() - interval '9 days', expires_at = now() - interval '1 day' where post_id = test.id('ITEM_EXP');
update public."TeamMember" set invited_at = now() - interval '9 days', expires_at = now() - interval '1 day' where profile_id = test.id('X');
select app.fn_expire_overdue();
select test.ok((select status from public."ConnectionRequest" where id = test.id('CR4')) = 'expired', 'Yêu cầu quá hạn phản hồi -> expired');
select test.ok((select review_status from public."Post" where id = test.id('ITEM_EXP')) = 'expired', 'Bài quá hạn duyệt -> expired');
select test.ok((select membership_status from public."TeamMember" where profile_id = test.id('X')) = 'expired', 'Lời mời vào nhóm quá hạn -> expired');
select test.ok((select count(*) from public."Notification" where connection_id = test.id('CR4') and type = 'connection_expired') = 1, 'Bên gửi nhận thông báo hết hạn');
select test.login('A'); set role authenticated;
select public.rpc_resubmit_post(test.id('ITEM_EXP'));
select test.ok((select review_status from public."Post" where id = test.id('ITEM_EXP')) = 'pending_review', 'Đăng lại bài hết hạn duyệt');
reset role;

-- ================================================================ 12. DASHBOARD, THÔNG BÁO, XÓA, QUẢN TRỊ
select test.login('L'); set role authenticated;
select test.ok((select count(*) from public."ConnectionDashboard") = 7, 'Giảng viên thấy mọi kết nối trên dashboard');
select test.ok((select progress_percent from public."ConnectionDashboard" where id = test.id('CR1')) = 100, 'Dashboard có tiến độ 100%');
select test.ok((select approved_problems from public."FieldInterest" where field_name = 'Trí tuệ nhân tạo') = 1, 'Thống kê lĩnh vực quan tâm');
reset role;
select test.login('A2'); set role authenticated;
select test.ok((select count(*) from public."ConnectionDashboard") = 1, 'Sinh viên chỉ thấy kết nối của mình');
reset role;

select test.login('A'); set role authenticated;
update public."Notification" set read_at = now() where recipient_id = test.id('A');
select test.err($$update public."Notification" set title = 'sửa' where recipient_id = test.id('A')$$, '42501', 'Chỉ sửa được read_at của thông báo');
select test.ok((select count(*) from public."Notification" where recipient_id <> test.id('A')) = 0, 'Chỉ đọc thông báo của mình');
select public.rpc_delete_post(test.id('ITEM_PRODUCT'));
reset role;
select test.login('C'); set role authenticated;
select test.ok((select count(*) from public."Post" where id = test.id('ITEM_PRODUCT')) = 0, 'Bài xóa mềm biến khỏi danh mục');
reset role;

select test.login('A'); set role authenticated;
select public.rpc_transfer_team_leader(test.id('TEAM_A'), test.id('B'));
select test.err($$select public.rpc_transfer_team_leader(test.id('TEAM_A'), test.id('A'))$$, '42501', 'Cựu trưởng nhóm không còn quyền chuyển');
select public.rpc_leave_team(test.id('TEAM_A'));
select test.ok(not app.is_team_member(test.id('TEAM_A')), 'Rời nhóm -> không còn là thành viên');
reset role;

select test.login('Q'); set role authenticated;
select test.err($$select public.rpc_admin_set_active(test.id('Q'), false)$$, '42501', 'Admin không tự khóa chính mình');
select public.rpc_admin_set_active(test.id('A2'), false);
reset role;
select test.ok((select banned_until > now() from auth.users where id = test.id('A2')), 'Khóa tài khoản đặt banned_until');
select test.login('A2'); set role authenticated;
select test.err($$insert into public."StudentTeam" (name, created_by) values ('Nhóm của tài khoản khóa', test.id('A2'))$$, '42501', 'Tài khoản bị khóa không tạo được dữ liệu');
select test.err($$select public.rpc_create_connection_request(jsonb_build_object('problem_id',test.id('P3'),'applicant_type','team','team_id',test.id('TEAM_A2'),'ttl_days',7))$$,
                '42501', 'Tài khoản bị khóa không gửi được yêu cầu');
reset role;
