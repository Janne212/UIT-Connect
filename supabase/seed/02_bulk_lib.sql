-- =====================================================================================
-- DỮ LIỆU MOCK SỐ LƯỢNG LỚN — thư viện sinh hai bộ "small" và "large" (xem docs/MOI-TRUONG.md mục 6)
--
-- CHỈ dùng cho Supabase local / database test. Thứ tự nạp:
--   supabase/seed/01_demo.sql  ->  02_bulk_lib.sql (file này)  ->  03_small.sql  hoặc  03_large.sql
-- File này chỉ tạo schema seed_bulk (hàm + từ vựng). 03_*.sql gọi seed_bulk.run(cấu hình) rồi xóa schema.
--
-- Giá trị "ngẫu nhiên" lấy từ md5 của một khóa cố định nên mỗi lần nạp ra cùng một bộ dữ liệu; mọi mốc thời gian
-- tính lùi từ lúc nạp. Dữ liệu được ghi với session_replication_role = replica (trigger và khóa ngoại không chạy),
-- vì vậy các hàm tự ghi đủ phần trigger thường sinh (lượt duyệt, người tham gia, mốc tiến độ, đánh giá, thông báo,
-- solve_status) và seed_bulk.verify() kiểm tra lại khóa ngoại + quy tắc nghiệp vụ trước khi kết thúc.
-- Tài khoản dùng tên miền .test (RFC 2606) nên không thể gửi thư tới người thật. Mật khẩu chung: 12345678.
-- =====================================================================================

drop schema if exists seed_bulk cascade;
create schema seed_bulk;

-- ---------------------------------------------------------------- 1. HÀM CƠ BẢN
-- số trong [0, 1) suy từ khóa
create function seed_bulk.r(p_key text) returns double precision
language sql immutable parallel safe
as $$ select ('x' || substr(md5(p_key), 1, 8))::bit(32)::bigint / 4294967296.0 $$;

create function seed_bulk.u(p_key text, p_lo double precision, p_hi double precision) returns double precision
language sql immutable parallel safe
as $$ select p_lo + seed_bulk.r(p_key) * (p_hi - p_lo) $$;

create function seed_bulk.ri(p_key text, p_lo integer, p_hi integer) returns integer
language sql immutable parallel safe
as $$ select p_lo + floor(seed_bulk.r(p_key) * (p_hi - p_lo + 1))::integer $$;

create function seed_bulk.pick(p_arr anyarray, p_key text) returns anyelement
language sql immutable parallel safe
as $$ select p_arr[1 + floor(seed_bulk.r(p_key) * cardinality(p_arr))::integer] $$;

-- chọn theo trọng số: p_vals[i] có trọng số p_w[i]
create function seed_bulk.wpick(p_vals anyarray, p_w integer[], p_key text) returns anyelement
language plpgsql immutable parallel safe as $$
declare v_x double precision; v_acc integer := 0; v_total integer := 0;
begin
  for i in 1 .. cardinality(p_w) loop v_total := v_total + p_w[i]; end loop;
  v_x := seed_bulk.r(p_key) * v_total;
  for i in 1 .. cardinality(p_w) loop
    v_acc := v_acc + p_w[i];
    if v_x < v_acc then return p_vals[i]; end if;
  end loop;
  return p_vals[cardinality(p_vals)];
end $$;

-- UUID cố định, đúng định dạng v4 (Zod z.uuid() kiểm tra cả version và variant)
create function seed_bulk.uid(p_kind text, p_n bigint) returns uuid
language sql immutable parallel safe as $$
  select (substr(m, 1, 12) || '4' || substr(m, 14, 3)
          || substr('89ab', 1 + ('x' || substr(m, 17, 1))::bit(4)::integer % 4, 1) || substr(m, 18, 15))::uuid
    from (select md5('uitc-bulk/' || p_kind || '/' || p_n) as m) s $$;

create function seed_bulk.days(p_x double precision) returns interval
language sql immutable parallel safe as $$ select p_x * interval '1 day' $$;

create function seed_bulk.cap(p_t text) returns text
language sql immutable parallel safe as $$ select upper(left(p_t, 1)) || substr(p_t, 2) $$;

create function seed_bulk.phone(p_key text) returns text
language sql immutable parallel safe as $$
  select '09' || lpad(seed_bulk.ri(p_key || ':a', 0, 99)::text, 2, '0') || ' '
         || lpad(seed_bulk.ri(p_key || ':b', 0, 999)::text, 3, '0') || ' ' || lpad(seed_bulk.ri(p_key || ':c', 0, 999)::text, 3, '0') $$;

-- ---------------------------------------------------------------- 2. TỪ VỰNG
create table seed_bulk.vocab (key text primary key, vals text[] not null);

create function seed_bulk.v(p_key text) returns text[]
language sql stable as $$ select coalesce((select vals from seed_bulk.vocab where key = p_key), '{}') $$;

insert into seed_bulk.vocab (key, vals) values
('surname', array['Nguyễn','Nguyễn','Nguyễn','Nguyễn','Nguyễn','Nguyễn','Nguyễn','Nguyễn','Trần','Trần','Trần','Lê','Lê','Lê',
  'Phạm','Phạm','Hoàng','Huỳnh','Huỳnh','Phan','Vũ','Võ','Võ','Đặng','Bùi','Đỗ','Hồ','Ngô','Dương','Lý','Trương','Đinh',
  'Lâm','Mai','Cao','Tạ','Châu','Quách','Thái','Lương','Hà','Tô','Kiều','La','Từ']),
('middle_m', array['Văn','Minh','Quốc','Đức','Hữu','Gia','Hoàng','Thanh','Tuấn','Anh','Công','Trọng','Nhật','Quang','Duy',
  'Khánh','Bảo','Tấn','Thành','Đăng']),
('middle_f', array['Thị','Ngọc','Thu','Phương','Bảo','Minh','Thanh','Thùy','Hồng','Khánh','Mai','Kim','Diệu','Quỳnh','Hoài',
  'Mỹ','Thảo','Hải','Gia','Như']),
('given_m', array['An','Bình','Cường','Dũng','Duy','Đạt','Hải','Hiếu','Hoàng','Huy','Hùng','Khang','Khoa','Khôi','Kiệt','Long',
  'Lộc','Minh','Nam','Nghĩa','Nhân','Phát','Phong','Phúc','Quân','Quang','Sơn','Tài','Tâm','Thắng','Thịnh','Thông','Tiến',
  'Toàn','Trí','Trung','Tuấn','Tùng','Việt','Vinh','Vũ','Hưng']),
('given_f', array['Anh','Châu','Chi','Diệp','Dung','Giang','Hà','Hạnh','Hằng','Hân','Hiền','Hoa','Hương','Lan','Linh','Loan',
  'Ly','Mai','My','Ngân','Ngọc','Nhi','Nhung','Oanh','Phương','Quỳnh','Tâm','Thảo','Thư','Thy','Trang','Trâm','Trinh','Uyên',
  'Vân','Vy','Xuân','Yến']),
('major_CS', array['Khoa học Máy tính','Trí tuệ Nhân tạo']),
('major_SE', array['Kỹ thuật Phần mềm']),
('major_IS', array['Hệ thống Thông tin','Thương mại Điện tử','Khoa học Dữ liệu']),
('major_NC', array['Mạng máy tính và Truyền thông dữ liệu','An toàn Thông tin']),
('major_FCE', array['Kỹ thuật Máy tính']),
('major_FIT', array['Công nghệ Thông tin']),
('major_TL', array['Thiết kế Vi mạch']),
('student_bio', array[
  'Mình thích xây dựng sản phẩm giải quyết vấn đề thực tế và luôn muốn học hỏi từ các dự án của doanh nghiệp.',
  'Mình đang tìm cơ hội tham gia dự án thực tế để áp dụng kiến thức đã học trên lớp.',
  'Mình yêu thích nghiên cứu, đọc bài báo và thử nghiệm các mô hình mới.',
  'Mình từng tham gia nhiều cuộc thi lập trình và hackathon cùng các bạn trong khoa.',
  'Mình quan tâm tới trải nghiệm người dùng và chất lượng mã nguồn.']),
('lecturer_topic', array['học máy và xử lý ngôn ngữ tự nhiên','thị giác máy tính','hệ thống thông tin doanh nghiệp',
  'an toàn mạng và điều tra số','hệ thống nhúng và IoT','kỹ nghệ phần mềm','khoa học dữ liệu','điện toán đám mây']),
('context', array['chuỗi bán lẻ','ngân hàng số','bệnh viện tư','trường đại học','sàn thương mại điện tử','công ty logistics',
  'nhà máy điện tử','chuỗi cà phê','công ty bảo hiểm','khu công nghiệp','nông trại công nghệ cao','tòa nhà văn phòng',
  'chuỗi siêu thị','công ty vận tải','nhà máy dệt may','trung tâm dữ liệu']),
('product_name', array['NovaSight','SmartFarm','EduMate','MediTrack','ShopSense','FinGuard','GreenWatt','SafeSite','TrafficEye',
  'AgriVision','CareBot','LogiRoute','DataPulse','SecuScan','HomeIQ','AquaSense','FactoryEye','StudyBuddy','CampusHub','VietOCR',
  'ParkEasy','FoodScan','RetailMind','HealthNote','TourMate','WasteWise','PetCare','HireMatch','LegalLens','EnergyHub',
  'ClassPulse','BookFlow','QueueFree','ChatMate','FarmLink','ColdChain','BusTrack','SkillMap','EcoBin','CodeMentor']),
('paper_suffix', array['',' trên dữ liệu tiếng Việt',' trong điều kiện thiếu dữ liệu',' với tài nguyên tính toán hạn chế',' theo thời gian thực']),
-- tên thương hiệu tự đặt (không lấy tên doanh nghiệp có thật)
('brand', array['An Vĩnh','Bình Nguyên','Sao Khuê','Tân Lộc','Hưng Lợi','Phương Khánh','Đông Phát','Thiên Phúc','Hoàng Phát',
  'Minh Viễn','Việt Khang','Nam Phong','Kim Lộc','Thành Nhân','Gia Thụy','Hòa An','Trường Phát','Hải Yến','Sông Tiền','Hàn Giang',
  'Lunaris','Novaris','Orionis','Zenitha','Apexa','Vegara','Lumivia','Aurorix','Nexora','Vertexa','Bluewave','Greenova','Sunvale',
  'Silvera','Ironvale','Cedrix','Maplex','Polarix','Atlora','Helixa','Quantix','Pixelon','Cloudnine','Datarise','Bytevia',
  'Codevia','Smartora','Netvia','Infinita','Kiteon','Rubikon','Saphira','Topazio','Indiva','Coralis','Tân Duệ','Đại Lâm','Phú An',
  'Thăng Hoa','Cửu An']),
('rep_title', array['Giám đốc Công nghệ','Trưởng phòng Nhân sự','Trưởng nhóm Phát triển sản phẩm','Quản lý Đổi mới sáng tạo',
  'Giám đốc Vận hành','Trưởng phòng Dữ liệu','Đại diện kết nối']),
('team_prefix', array['Alpha','Beta','Gamma','Delta','Sigma','Omega','Nova','Orion','Phoenix','Falcon','Titan','Aurora','Comet',
  'Pulsar','Quasar','Nebula','Vortex','Zenith','Apex','Summit','Voyager','Matrix','Vector','Pixel','Kernel','Lambda','Tensor',
  'Neuron','Cortex','Spark','Blaze','Ember','Frost','Storm','Thunder','River','Ocean','Cosmos','Galaxy','Meteor','Atlas','Helix',
  'Prism','Echo','Radiant','Velocity','Momentum','Infinity','Polaris','Lyra','Sao Mai','Bình Minh','Hải Đăng','Ánh Dương',
  'Tre Xanh','Mây Trắng','Đại Bàng','Kim Cương','Cánh Diều','Hoa Sen','Gió Mới','Tia Chớp','Sao Băng','Ngân Hà','Rồng Xanh',
  'Hạt Mầm','Chim Ưng','Lửa Hồng','Biển Xanh','Núi Cao','Mặt Trời','Trăng Non','Sóng Mới','Phù Sa','Cỏ Mây','Hướng Dương',
  'Tia Sáng','Đom Đóm','Sơn Ca','Thiên Thanh']),
('team_word', array['AI','Vision','Data','IoT','Web','Secure','Cloud','Mobile','Robotics','Analytics','Edge','Green','Health',
  'Fintech','Edu']),
('team_suffix', array['Lab','Team','Studio','Squad','Crew','Hub','Labs','Works','Garage','Force','Makers','Group','Collective',
  'Guild','Circle','Forge','Nest','Factory','Unit','Club']),
('team_type', array['Nhóm dự án','Nhóm nghiên cứu học thuật','Nhóm khởi nghiệp','Nhóm thi đấu','Câu lạc bộ học thuật']),
('note_insufficient_evidence', array['Cần bổ sung số liệu thực nghiệm và cách đánh giá kết quả.',
  'Thiếu minh chứng cho các kết quả nêu trong phần mô tả.']),
('note_missing_advisor_confirmation', array['Bổ sung xác nhận của giảng viên hướng dẫn trước khi gửi lại.']),
('note_duplicate_topic', array['Nội dung trùng với một đề tài đã được nghiệm thu, cần làm rõ điểm mới.']),
('note_invalid_format', array['Mô tả chưa theo mẫu: thiếu mục tiêu, phạm vi và kết quả mong đợi.',
  'Cần bổ sung tiêu chí nghiệm thu và mốc thời gian dự kiến.']),
('note_other', array['Tiêu đề chưa phản ánh đúng nội dung, đề nghị chỉnh sửa.','Cần viết lại phần tóm tắt cho rõ ràng hơn.']),
('cnote_misaligned_direction', array['Hướng tiếp cận đề xuất chưa bám sát yêu cầu của bài toán.']),
('cnote_resource_mismatch', array['Thời gian thực hiện của nhóm chưa phù hợp với kế hoạch của doanh nghiệp.',
  'Nhóm đang tập trung cho đồ án tốt nghiệp nên chưa thể nhận thêm dự án.']),
('cnote_chose_other_partner', array['Doanh nghiệp đã chọn một nhóm khác phù hợp hơn cho giai đoạn này.']),
('cnote_other', array['Doanh nghiệp tạm dừng bài toán để điều chỉnh phạm vi.']),
('cnote_team_not_meeting_requirements', array['Kết quả các mốc đầu chưa đạt yêu cầu kỹ thuật đã thống nhất.']),
('cnote_slow_progress', array['Tiến độ chậm nhiều tuần so với kế hoạch đã cam kết.']),
('cnote_company_changed_priority', array['Doanh nghiệp thay đổi ưu tiên nội bộ nên tạm dừng dự án.']),
('cnote_scope_disagreement', array['Hai bên chưa thống nhất được phạm vi của giai đoạn tiếp theo.']),
('cnote_cancel_other', array['Nhóm có thành viên đi trao đổi học thuật nên không thể tiếp tục.']),
('review_good', array['Nhóm làm việc chủ động, báo cáo tiến độ đều đặn.','Sản phẩm bàn giao đúng hạn, tài liệu đầy đủ.',
  'Nhóm tiếp thu góp ý nhanh, chất lượng mã nguồn tốt.','Nhóm có tinh thần học hỏi, phù hợp để hợp tác lâu dài.']),
('review_bad', array['Kết quả đáp ứng một phần yêu cầu, cần cải thiện khâu kiểm thử.',
  'Cần cải thiện kỹ năng giao tiếp và ước lượng thời gian.']),
('review_team', array['Doanh nghiệp hỗ trợ dữ liệu và phản hồi rất nhanh.','Đầu mối kỹ thuật nhiệt tình, nhóm học được nhiều kinh nghiệm thực tế.',
  'Yêu cầu rõ ràng, lịch họp đều đặn.','Mong doanh nghiệp cung cấp dữ liệu sớm hơn ở giai đoạn đầu.']),
('outcome', array['Hoàn thành đủ các mốc, doanh nghiệp đã thử nghiệm nội bộ và đánh giá tích cực.',
  'Nguyên mẫu chạy ổn định trên môi trường thử nghiệm của doanh nghiệp.',
  'Bàn giao mã nguồn, tài liệu và hướng dẫn vận hành; doanh nghiệp tiếp tục phát triển nội bộ.']),
('highlight_text', array['Đạt giải tại cuộc thi Sáng tạo Khoa học Công nghệ của trường','Được triển khai thử nghiệm tại doanh nghiệp đối tác',
  'Mã nguồn mở với hơn 100 lượt gắn sao trên GitHub','Bài báo liên quan được chấp nhận tại hội nghị trong nước',
  'Vào chung kết cuộc thi khởi nghiệp sinh viên','Được hội đồng đánh giá xuất sắc trong học phần đồ án']),
('experience', array['Thực tập sinh Backend','Trợ giảng môn Cấu trúc dữ liệu và giải thuật','Thành viên CLB Lập trình',
  'Thực tập sinh Data Analyst','Cộng tác viên nghiên cứu tại phòng thí nghiệm','Thực tập sinh Mobile Developer',
  'Thực tập sinh Kiểm thử phần mềm','Tình nguyện viên Mùa hè xanh']),
('achievement', array['Giải Nhất cuộc thi Sáng tạo Khoa học Công nghệ cấp trường','Giải Ba Olympic Tin học Sinh viên',
  'Top 10 Hackathon Chuyển đổi số','Học bổng Khuyến khích học tập','Giải Khuyến khích Nghiên cứu khoa học sinh viên',
  'Chung kết cuộc thi An toàn thông tin sinh viên']);

create function seed_bulk.person_name(p_key text) returns text
language sql stable as $$
  select seed_bulk.pick(seed_bulk.v('surname'), p_key || ':sn') || ' ' ||
         case when seed_bulk.r(p_key || ':g') < 0.5
              then seed_bulk.pick(seed_bulk.v('middle_m'), p_key || ':mn') || ' ' || seed_bulk.pick(seed_bulk.v('given_m'), p_key || ':gn')
              else seed_bulk.pick(seed_bulk.v('middle_f'), p_key || ':mn') || ' ' || seed_bulk.pick(seed_bulk.v('given_f'), p_key || ':gn')
         end $$;

-- ---------------------------------------------------------------- 3. LĨNH VỰC VÀ NGÀNH
-- Đủ 12 lĩnh vực của danh mục (FIELD_CATALOG ở src/constants/options.ts, U-86), viết đúng tên trong danh mục. Mỗi lĩnh vực:
-- công nghệ (chỉ lấy tên trong SKILL_GROUPS, bảng seed_bulk.skill bên dưới), yêu cầu, kết quả bàn giao, mục tiêu,
-- 6 mẫu tiêu đề bài toán (ptpl, mỗi mẫu 6 giá trị pa), 6 mẫu mô tả sản phẩm (itpl, ia), phương pháp + bài toán của bài báo.
-- Công nghệ đầu danh sách là công nghệ chính (mô tả bài lấy 3–4 công nghệ đầu).
create table seed_bulk.domain (
  d integer primary key, field text not null, techs text[] not null, reqs text[] not null, dels text[] not null,
  goals text[] not null, ptpl text[] not null, pa text[] not null, itpl text[] not null, ia text[] not null,
  methods text[] not null, tasks text[] not null,
  field_tag integer, tech_tags integer[], company_tags integer[]);

insert into seed_bulk.domain (d, field, techs, reqs, dels, goals, ptpl, pa, itpl, ia, methods, tasks) values
(1, 'Trí tuệ nhân tạo (AI)',
 array['Python','PyTorch','TensorFlow','Machine Learning','Deep Learning','Generative AI','Large Language Models (LLM)','LangChain',
       'Hugging Face','Scikit-learn','FastAPI','MLOps','Docker'],
 array['Nắm vững Python và các thư viện học máy','Có kinh nghiệm huấn luyện mô hình học sâu','Hiểu biết về xử lý ngôn ngữ tự nhiên tiếng Việt',
       'Biết triển khai mô hình dưới dạng API','Đọc hiểu tốt tài liệu tiếng Anh','Kỹ năng làm việc nhóm và báo cáo tiến độ'],
 array['Mô hình đã huấn luyện kèm báo cáo đánh giá','Mã nguồn và tài liệu hướng dẫn triển khai','API dự đoán chạy trên môi trường thử nghiệm',
       'Bộ dữ liệu đã làm sạch và gán nhãn','Báo cáo so sánh các phương pháp tiếp cận'],
 array['giảm thời gian xử lý thủ công','nâng cao trải nghiệm khách hàng','tự động hóa các tác vụ lặp lại','cải thiện độ chính xác của dự báo'],
 array['Chatbot tư vấn %s cho %s','Dự báo %s bằng học máy cho %s','Trích xuất thông tin từ %s cho %s','Tóm tắt tự động %s cho %s',
       'Hệ thống gợi ý %s cho %s','Phân loại %s tự động cho %s'],
 array['khách hàng','tuyển sinh','sản phẩm bảo hiểm','chính sách nhân sự','dịch vụ hậu mãi','thủ tục hành chính',
       'nhu cầu nhập hàng','doanh thu theo tuần','tỷ lệ khách hàng rời bỏ','lưu lượng truy cập','mức tiêu thụ điện','thời gian giao hàng',
       'hóa đơn điện tử','hợp đồng lao động','hồ sơ bệnh án','chứng từ hải quan','đơn khiếu nại','báo cáo tài chính',
       'phản hồi khách hàng','biên bản cuộc họp','tin tức thị trường','đánh giá sản phẩm','email hỗ trợ','tài liệu kỹ thuật',
       'sản phẩm cá nhân hóa','khóa học trực tuyến','món ăn','gói cước','nội dung video','việc làm phù hợp',
       'yêu cầu hỗ trợ','bình luận tiêu cực','văn bản pháp lý','ý kiến khách hàng','hồ sơ ứng viên','giao dịch bất thường'],
 array['trợ lý ảo %s cho %s','mô hình dự báo %s cho %s','công cụ tóm tắt %s cho %s','hệ gợi ý %s cho %s',
       'mô hình phân loại %s cho %s','hệ thống hỏi đáp %s cho %s'],
 array['tư vấn tuyển sinh','hỏi đáp quy chế','chăm sóc khách hàng','hỗ trợ học tập','tra cứu thủ tục','luyện phỏng vấn',
       'nhu cầu nhập hàng','doanh thu','tỷ lệ bỏ học','lưu lượng truy cập','tiêu thụ điện','thời gian giao hàng',
       'bài giảng','tin tức','phản hồi khách hàng','biên bản họp','tài liệu pháp lý','báo cáo nghiên cứu',
       'môn học tự chọn','sản phẩm','món ăn','khóa học','việc làm','bài báo khoa học',
       'cảm xúc bình luận','văn bản pháp luật','tin giả','email rác','yêu cầu hỗ trợ','hồ sơ ứng viên',
       'tài liệu nội bộ','quy chế đào tạo','sản phẩm bảo hiểm','chính sách nhân sự','hướng dẫn kỹ thuật','luật giao thông'],
 array['mô hình Transformer nhẹ','học tương phản','chưng cất tri thức','tinh chỉnh tham số hiệu quả (LoRA)','học bán giám sát',
       'tăng cường truy xuất (RAG)'],
 array['phân loại văn bản tiếng Việt','hỏi đáp trên tài liệu dài','tóm tắt tin tức','nhận dạng thực thể có tên','phát hiện tin giả',
       'dịch máy Anh – Việt','sinh câu hỏi tự động','phân tích cảm xúc']),
(2, 'Dữ liệu & Phân tích',
 array['SQL','Python','Pandas','NumPy','Apache Spark','Apache Kafka','PostgreSQL','MySQL','Hadoop','Scikit-learn','R','Elasticsearch'],
 array['Thành thạo SQL và mô hình hóa dữ liệu','Biết dùng Python để xử lý dữ liệu','Có kinh nghiệm với công cụ trực quan hóa',
       'Hiểu quy trình ETL/ELT','Tư duy phân tích và trình bày số liệu','Cẩn thận với dữ liệu nhạy cảm của khách hàng'],
 array['Dashboard tương tác kèm hướng dẫn sử dụng','Pipeline dữ liệu tự động chạy hằng ngày','Báo cáo phân tích và đề xuất hành động',
       'Tài liệu mô tả mô hình dữ liệu','Mã nguồn xử lý dữ liệu có kiểm thử'],
 array['ra quyết định dựa trên dữ liệu','giảm chi phí vận hành','phát hiện sớm rủi ro kinh doanh','nắm bắt xu hướng thị trường'],
 array['Xây dựng dashboard %s cho %s','Phân tích %s từ dữ liệu giao dịch của %s','Xây dựng kho dữ liệu %s cho %s',
       'Phát hiện %s trong dữ liệu vận hành của %s','Tối ưu %s dựa trên dữ liệu cho %s','Chuẩn hóa và làm sạch dữ liệu %s cho %s'],
 array['doanh thu thời gian thực','tồn kho đa kho','hiệu suất bán hàng','chất lượng dịch vụ','chi phí vận hành','hành vi người dùng',
       'hành vi mua sắm','giỏ hàng','dòng tiền','mức độ trung thành','xu hướng tiêu dùng','rủi ro tín dụng',
       'khách hàng hợp nhất','bán hàng đa kênh','vận hành','nhân sự','tài chính','marketing',
       'gian lận thanh toán','giao dịch bất thường','bản ghi trùng lặp','sai lệch tồn kho','lỗi nhập liệu','rò rỉ doanh thu',
       'giá bán','lộ trình giao hàng','lịch làm việc nhân sự','chiến dịch khuyến mãi','phân bổ ngân sách marketing','bố trí hàng trong kho',
       'khách hàng','sản phẩm','nhà cung cấp','đơn hàng','hợp đồng','tài sản'],
 array['dashboard theo dõi %s cho %s','công cụ phân tích %s cho %s','pipeline dữ liệu %s cho %s','mô hình phát hiện %s cho %s',
       'hệ thống báo cáo %s cho %s','công cụ tối ưu %s cho %s'],
 array['doanh thu','tồn kho','chất lượng dịch vụ','hiệu suất nhân viên','chi phí vận hành','hành vi người dùng',
       'giỏ hàng','dòng tiền','khảo sát khách hàng','nhật ký truy cập','dữ liệu bán hàng','phản hồi mạng xã hội',
       'bán hàng đa kênh','cảm biến','giao dịch thanh toán','nhật ký ứng dụng','khách hàng hợp nhất','chuỗi cung ứng',
       'gian lận thanh toán','giao dịch bất thường','khách hàng rời bỏ','sai lệch tồn kho','đơn hàng ảo','tài khoản giả',
       'tài chính tự động','KPI theo thời gian thực','vận hành hằng ngày','tuyển sinh','marketing đa kênh','chất lượng dữ liệu',
       'giá bán','lộ trình giao hàng','lịch ca làm việc','ngân sách quảng cáo','bố trí kho','kế hoạch nhập hàng'],
 array['mô hình Gradient Boosting','phân cụm có ràng buộc','chuỗi thời gian đa biến','học sâu trên dữ liệu bảng','suy luận nhân quả',
       'phát hiện điểm thay đổi'],
 array['dự báo doanh số bán lẻ','phân khúc khách hàng','chấm điểm tín dụng','dự báo nhu cầu điện','phát hiện gian lận thẻ',
       'dự đoán khách hàng rời bỏ','tối ưu tồn kho','dự báo giá nông sản']),
(3, 'Web / Mobile',
 array['TypeScript','React','Next.js','Node.js','Flutter','JavaScript','React Native','Vue.js','Angular','Kotlin','Swift',
       'PostgreSQL','MongoDB','Docker'],
 array['Thành thạo một framework web hoặc di động','Có kinh nghiệm thiết kế REST API','Hiểu nguyên tắc thiết kế giao diện người dùng',
       'Biết dùng Git và quy trình review mã','Có khả năng viết kiểm thử tự động','Chủ động trao đổi với đội ngũ sản phẩm'],
 array['Ứng dụng chạy được trên môi trường thử nghiệm','Mã nguồn kèm tài liệu kiến trúc','Bộ thiết kế giao diện trên Figma',
       'Kịch bản kiểm thử và báo cáo kết quả','Hướng dẫn triển khai và vận hành'],
 array['rút ngắn thời gian xử lý yêu cầu','tăng mức độ hài lòng của người dùng','giảm sai sót do thao tác thủ công','mở rộng kênh tiếp cận khách hàng'],
 array['Phát triển ứng dụng di động %s cho %s','Xây dựng cổng thông tin %s cho %s','Số hóa quy trình %s cho %s',
       'Xây dựng nền tảng %s cho %s','Thiết kế lại trải nghiệm %s cho %s','Tích hợp %s vào hệ thống của %s'],
 array['đặt lịch dịch vụ','quản lý đơn hàng','chăm sóc khách hàng','chấm công nhân viên','học tập trực tuyến','theo dõi sức khỏe',
       'đối tác','nhân viên nội bộ','khách hàng doanh nghiệp','tuyển dụng','nhà cung cấp','cựu sinh viên',
       'phê duyệt chứng từ','quản lý tài sản','tiếp nhận yêu cầu','đánh giá nhân sự','mua hàng','quản lý hợp đồng',
       'quản lý dự án Agile','đặt chỗ trực tuyến','khảo sát ý kiến','quản lý sự kiện','học trực tuyến','thương mại xã hội',
       'thanh toán','đăng ký tài khoản','tìm kiếm sản phẩm','chăm sóc sau bán','quản lý hồ sơ','đặt hàng',
       'thanh toán QR','định danh điện tử eKYC','bản đồ số','chữ ký số','thông báo đẩy','hóa đơn điện tử'],
 array['ứng dụng di động %s cho %s','nền tảng %s cho %s','cổng thông tin %s cho %s','hệ thống quản lý %s cho %s','website %s cho %s',
       'ứng dụng %s cho %s'],
 array['đặt lịch dịch vụ','quản lý đơn hàng','chăm sóc khách hàng','chấm công','học từ vựng','theo dõi sức khỏe',
       'quản lý dự án Agile','đặt chỗ trực tuyến','khảo sát ý kiến','quản lý sự kiện','học trực tuyến','tuyển dụng',
       'đối tác','nhân viên nội bộ','khách hàng doanh nghiệp','cựu sinh viên','nhà cung cấp','tình nguyện viên',
       'tài sản','hợp đồng','thư viện','phòng thí nghiệm','ký túc xá','đồ án tốt nghiệp',
       'thương mại điện tử','giới thiệu sản phẩm','đặt món trực tuyến','đấu giá trực tuyến','chia sẻ tài liệu','đặt vé',
       'thanh toán QR','định danh eKYC','bản đồ số','chữ ký số','nhắc lịch thông minh','hóa đơn điện tử'],
 array['kiến trúc micro-frontend','kết xuất phía máy chủ','đồng bộ dữ liệu ngoại tuyến','kiểm thử tự động bằng học máy',
       'tối ưu hiệu năng WebAssembly','thiết kế hướng sự kiện'],
 array['ứng dụng thương mại điện tử','hệ thống học trực tuyến','ứng dụng ngân hàng số','nền tảng đặt lịch','ứng dụng y tế từ xa',
       'hệ thống quản lý bệnh viện','ứng dụng giao đồ ăn','cổng dịch vụ công']),
(4, 'An toàn thông tin',
 array['Network Security','Penetration Testing','Python','Linux','Ethical Hacking','Cryptography','Elasticsearch','Apache Kafka',
       'Docker','Kubernetes','Machine Learning'],
 array['Nắm vững kiến thức mạng máy tính và giao thức','Có kinh nghiệm với công cụ kiểm thử bảo mật','Hiểu các lỗ hổng phổ biến theo OWASP Top 10',
       'Biết phân tích nhật ký hệ thống','Cam kết bảo mật thông tin của doanh nghiệp','Có giải thưởng CTF là lợi thế'],
 array['Báo cáo đánh giá rủi ro và mức độ nghiêm trọng','Bộ quy tắc phát hiện đã kiểm thử','Hệ thống giám sát chạy trên môi trường thử nghiệm',
       'Hướng dẫn khắc phục từng lỗ hổng','Tài liệu quy trình ứng phó sự cố'],
 array['giảm nguy cơ rò rỉ dữ liệu','đáp ứng yêu cầu tuân thủ','phát hiện sớm tấn công mạng','nâng cao nhận thức an toàn thông tin'],
 array['Đánh giá an toàn %s của %s','Phát hiện xâm nhập %s cho %s','Xây dựng hệ thống giám sát %s cho %s','Triển khai mô hình %s cho %s',
       'Phát hiện %s cho %s','Kiểm thử xâm nhập %s của %s'],
 array['ứng dụng web','hạ tầng mạng nội bộ','API thanh toán','ứng dụng di động','hệ thống email','dịch vụ đám mây',
       'dựa trên học máy','theo thời gian thực','trên lưu lượng mã hóa','ở tầng ứng dụng','cho thiết bị IoT','từ nhật ký hệ thống',
       'sự kiện an ninh SIEM','truy cập bất thường','lỗ hổng phần mềm','rò rỉ dữ liệu','cấu hình máy chủ','tài khoản đặc quyền',
       'Zero Trust','phân quyền tối thiểu','sao lưu chống mã độc tống tiền','xác thực đa yếu tố','quản lý bí mật tập trung','phân vùng mạng',
       'email lừa đảo','mã độc trên máy trạm','tên miền giả mạo','chiếm đoạt tài khoản','bot tấn công đăng nhập','ứng dụng giả mạo',
       'cổng thanh toán','hệ thống CRM','mạng Wi-Fi văn phòng','ứng dụng nội bộ','API đối tác','hệ thống camera'],
 array['công cụ quét lỗ hổng %s cho %s','hệ thống phát hiện xâm nhập %s cho %s','nền tảng giám sát %s cho %s',
       'tiện ích phát hiện %s cho %s','giải pháp %s cho %s','bộ công cụ huấn luyện %s cho %s'],
 array['ứng dụng web','API','ứng dụng di động','cấu hình máy chủ','mã nguồn','container',
       'dựa trên học máy','theo thời gian thực','cho mạng nội bộ','cho thiết bị IoT','từ nhật ký hệ thống','trên lưu lượng mã hóa',
       'sự kiện an ninh','truy cập bất thường','rò rỉ dữ liệu','tài khoản đặc quyền','lỗ hổng phần mềm','tên miền giả mạo',
       'email lừa đảo','mã độc','trang web giả mạo','ứng dụng giả mạo','tin nhắn lừa đảo','bot tấn công',
       'xác thực đa yếu tố','quản lý bí mật','sao lưu an toàn','phân quyền tối thiểu','mã hóa dữ liệu','ghi nhật ký tập trung',
       'nhận thức an toàn thông tin','ứng phó sự cố','kiểm thử xâm nhập','phân tích mã độc','điều tra số','CTF'],
 array['học sâu trên đồ thị','phân tích hành vi','học liên kết','mô hình ngôn ngữ lớn','phát hiện bất thường không giám sát',
       'khai thác luật kết hợp'],
 array['phát hiện mã độc Android','phát hiện xâm nhập mạng','phát hiện email lừa đảo','phân tích nhật ký web','phát hiện botnet IoT',
       'đánh giá lỗ hổng hợp đồng thông minh','phát hiện tên miền độc hại','phân loại lưu lượng mã hóa']),
(5, 'Hệ nhúng & IoT',
 array['C','ESP32','Arduino','Raspberry Pi','C++','Microcontrollers','Python','NVIDIA Jetson','Computer Hardware','Linux',
       'Node.js','MongoDB'],
 array['Có kinh nghiệm lập trình vi điều khiển','Hiểu các giao thức truyền thông IoT','Biết thiết kế mạch và đọc sơ đồ nguyên lý',
       'Có khả năng xây dựng dashboard giám sát','Sẵn sàng thử nghiệm tại hiện trường','Kỹ năng ghi chép và báo cáo kỹ thuật'],
 array['Thiết bị mẫu hoạt động ổn định','Firmware và mã nguồn backend','Dashboard theo dõi dữ liệu thời gian thực',
       'Báo cáo thử nghiệm tại hiện trường','Hướng dẫn lắp đặt và bảo trì'],
 array['giảm thời gian dừng máy ngoài kế hoạch','tiết kiệm năng lượng','giám sát vận hành từ xa','nâng cao an toàn tại hiện trường'],
 array['Hệ thống giám sát %s bằng cảm biến IoT cho %s','Thiết bị đo %s kết nối không dây cho %s','Điều khiển %s thông minh cho %s',
       'Bảo trì dự đoán %s cho %s','Theo dõi %s theo thời gian thực cho %s','Thu thập dữ liệu %s qua mạng LoRa cho %s'],
 array['nhiệt độ kho lạnh','chất lượng không khí','mực nước','độ ẩm đất','rung động máy móc','tiêu thụ điện năng',
       'điện năng','lưu lượng nước','nồng độ khí gas','nhịp tim','độ ồn','bụi mịn PM2.5',
       'chiếu sáng','tưới tiêu','điều hòa không khí','băng chuyền','khóa cửa','bơm nước',
       'động cơ điện','máy nén khí','thang máy','máy CNC','trạm biến áp','đội xe tải',
       'vị trí đội xe','năng suất dây chuyền','tình trạng pin','hàng tồn trên kệ','lượng khách ra vào','tiêu thụ nhiên liệu',
       'cảm biến môi trường','đồng hồ nước','trạm thời tiết','thiết bị an ninh','máy phát điện','bồn chứa nhiên liệu'],
 array['thiết bị giám sát %s cho %s','hệ thống điều khiển %s cho %s','giải pháp bảo trì dự đoán %s cho %s','hệ thống theo dõi %s cho %s',
       'trạm đo %s cho %s','robot %s cho %s'],
 array['nhiệt độ kho lạnh','chất lượng không khí','mực nước','độ ẩm đất','rung động máy móc','điện năng tiêu thụ',
       'chiếu sáng thông minh','tưới tiêu tự động','điều hòa','băng chuyền','khóa cửa thông minh','bơm nước',
       'động cơ điện','máy nén khí','thang máy','máy CNC','trạm biến áp','đội xe tải',
       'vị trí đội xe','năng suất dây chuyền','tình trạng pin','hàng tồn trên kệ','lượng khách ra vào','nhiên liệu',
       'thời tiết mini','bụi mịn PM2.5','chất lượng nước','độ ồn','bức xạ mặt trời','khí thải',
       'giao hàng trong nhà','kiểm kho','vệ sinh tự động','hướng dẫn khách','tuần tra an ninh','phân loại hàng'],
 array['học máy trên vi điều khiển (TinyML)','mạng cảm biến năng lượng thấp','điện toán biên','tối ưu lịch truyền LoRa',
       'hợp nhất dữ liệu cảm biến','điều khiển dự báo'],
 array['giám sát nông nghiệp thông minh','bảo trì dự đoán động cơ','quản lý năng lượng tòa nhà','giám sát chất lượng nước',
       'theo dõi sức khỏe người cao tuổi','cảnh báo cháy sớm','quản lý bãi đỗ xe','giám sát kho lạnh']),
(6, 'Thị giác máy tính',
 array['Computer Vision','OpenCV','PyTorch','Deep Learning','Python','TensorFlow','Keras','NVIDIA Jetson','FastAPI','Docker'],
 array['Nắm vững xử lý ảnh và học sâu','Có kinh nghiệm với các mô hình phát hiện đối tượng','Biết tối ưu mô hình để chạy trên thiết bị biên',
       'Có khả năng thu thập và gán nhãn dữ liệu ảnh','Hiểu các độ đo đánh giá mô hình thị giác','Kỹ năng trình bày kết quả thực nghiệm'],
 array['Mô hình nhận diện kèm báo cáo độ chính xác','Ứng dụng demo chạy với camera thực tế','Bộ dữ liệu ảnh đã gán nhãn',
       'Mã nguồn huấn luyện và suy luận','Hướng dẫn tích hợp vào hệ thống hiện có'],
 array['giảm tỷ lệ lỗi lọt khâu kiểm tra','tự động hóa giám sát hiện trường','tiết kiệm nhân lực kiểm đếm','nâng cao độ chính xác so với kiểm tra thủ công'],
 array['Kiểm tra lỗi %s bằng thị giác máy tính cho %s','Nhận diện %s từ camera cho %s','Đếm và phân loại %s bằng camera cho %s',
       'Số hóa %s bằng OCR cho %s','Giám sát %s qua video cho %s','Ước lượng %s từ ảnh cho %s'],
 array['bề mặt sản phẩm','mối hàn','bao bì','vải dệt','linh kiện điện tử','nhãn chai',
       'biển số xe','khách hàng thân thiết','hành vi bất thường','đồ bảo hộ lao động','hàng hóa trên kệ','phương tiện vi phạm',
       'lượt khách','phương tiện giao thông','nông sản','kiện hàng','vật nuôi','sản phẩm trên băng chuyền',
       'hồ sơ giấy','phiếu xuất kho','giấy tờ tùy thân','hóa đơn bán lẻ','bản vẽ kỹ thuật','sổ sách kế toán',
       'an toàn lao động','luồng di chuyển khách hàng','tình trạng giao thông','hàng đợi thanh toán','hoạt động kho','tiến độ thi công',
       'kích thước kiện hàng','mức độ hư hại xe','chất lượng trái cây','diện tích cây trồng','độ chín nông sản','tồn kho trên kệ'],
 array['hệ thống kiểm tra lỗi %s cho %s','camera nhận diện %s cho %s','công cụ đếm %s cho %s','ứng dụng OCR %s cho %s',
       'hệ thống giám sát %s qua video cho %s','mô hình ước lượng %s từ ảnh cho %s'],
 array['bề mặt sản phẩm','mối hàn','bao bì','vải dệt','linh kiện điện tử','nhãn chai',
       'biển số xe','khuôn mặt','hành vi bất thường','đồ bảo hộ lao động','hàng hóa trên kệ','phương tiện vi phạm',
       'lượt khách','phương tiện giao thông','nông sản','kiện hàng','vật nuôi','sản phẩm trên băng chuyền',
       'hồ sơ giấy','phiếu xuất kho','giấy tờ tùy thân','hóa đơn bán lẻ','bản vẽ kỹ thuật','chữ viết tay',
       'an toàn lao động','luồng khách hàng','giao thông','hàng đợi thanh toán','hoạt động kho','tiến độ thi công',
       'kích thước kiện hàng','hư hại xe','chất lượng trái cây','diện tích cây trồng','độ chín nông sản','tồn kho'],
 array['mạng YOLO cải tiến','Vision Transformer','học ít mẫu','lượng tử hóa mô hình','phân đoạn ảnh ngữ nghĩa','theo vết đa đối tượng'],
 array['nhận dạng biển số xe Việt Nam','phát hiện lỗi bề mặt sản phẩm','đếm phương tiện giao thông','nhận dạng chữ viết tay tiếng Việt',
       'phát hiện người không đội mũ bảo hiểm','phân loại bệnh trên lá lúa','nhận diện khuôn mặt đeo khẩu trang','ước lượng tư thế người']),
(7, 'Khoa học máy tính',
 array['C++','Python','Java','Go','Rust','Apache Spark','Hadoop','Linux','Redis','Git'],
 array['Nắm vững cấu trúc dữ liệu và giải thuật','Có kinh nghiệm lập trình C++ hoặc Java','Hiểu nguyên lý hệ thống phân tán',
       'Biết đo đạc và phân tích hiệu năng chương trình','Đọc hiểu tốt bài báo khoa học tiếng Anh','Kỹ năng trình bày và viết báo cáo kỹ thuật'],
 array['Thuật toán cài đặt kèm phân tích độ phức tạp','Mã nguồn có kiểm thử và số liệu đo hiệu năng','Báo cáo so sánh với lời giải hiện tại',
       'Bộ dữ liệu kiểm thử và kịch bản đánh giá','Tài liệu mô tả thiết kế hệ thống'],
 array['rút ngắn thời gian tính toán','giảm chi phí hạ tầng','xử lý được lượng dữ liệu lớn hơn','nâng cao độ tin cậy của hệ thống'],
 array['Tối ưu thuật toán %s cho %s','Xây dựng hệ thống xử lý phân tán %s cho %s','Tăng tốc %s bằng tính toán song song cho %s',
       'Thiết kế cấu trúc dữ liệu %s cho %s','Giải bài toán lập lịch %s cho %s','Đánh giá hiệu năng %s cho %s'],
 array['xếp lịch giao hàng','tìm đường ngắn nhất','phân bổ hàng vào kho','sắp xếp ca làm việc','ghép cặp đơn hàng','tìm kiếm sản phẩm',
       'nhật ký truy cập','dữ liệu giao dịch','dữ liệu cảm biến','tìm kiếm toàn văn','báo cáo hằng ngày','đồng bộ đa chi nhánh',
       'mô phỏng tài chính','xử lý ảnh hàng loạt','tính giá sản phẩm','phân tích nhật ký','đối soát giao dịch','tính toán tồn kho',
       'chỉ mục tìm kiếm','bộ đệm truy vấn','đồ thị quan hệ khách hàng','hàng đợi ưu tiên đơn hàng','bản đồ tuyến đường','cây danh mục sản phẩm',
       'ca trực nhân viên','phòng họp','xe giao hàng','dây chuyền sản xuất','lịch thi','bảo trì thiết bị',
       'cơ sở dữ liệu','hệ thống tìm kiếm','dịch vụ API','hàng đợi tin nhắn','bộ nhớ đệm','cụm máy chủ'],
 array['thư viện thuật toán %s cho %s','hệ thống phân tán %s cho %s','công cụ mô phỏng %s cho %s','bộ giải %s cho %s',
       'công cụ đo hiệu năng %s cho %s','công cụ trực quan hóa thuật toán %s cho %s'],
 array['đồ thị','tìm đường','so khớp chuỗi','nén dữ liệu','sắp xếp ngoài','quy hoạch động',
       'lưu trữ khóa giá trị','xử lý luồng sự kiện','tính toán MapReduce','đồng thuận Raft','hàng đợi tin nhắn','bộ đệm phân tán',
       'hàng đợi khách hàng','giao thông đô thị','mạng máy tính','lập lịch CPU','quản lý bộ nhớ','luồng hàng trong kho',
       'xếp thời khóa biểu','định tuyến xe','phân ca làm việc','bài toán ràng buộc','cắt vật liệu','xếp hàng vào container',
       'cơ sở dữ liệu','dịch vụ API','ứng dụng web','hàng đợi tin nhắn','truy vấn SQL','mã nguồn Python',
       'sắp xếp','đồ thị','cây nhị phân','quy hoạch động','tìm kiếm','học máy'],
 array['thuật toán xấp xỉ','tìm kiếm cục bộ có ràng buộc','lập trình song song trên GPU','thuật toán ngẫu nhiên hóa',
       'học tăng cường cho tối ưu tổ hợp','cấu trúc dữ liệu bền vững'],
 array['định tuyến xe có khung thời gian','xếp thời khóa biểu đại học','đồng thuận trong hệ phân tán','tìm kiếm gần đúng trên vector',
       'nén chỉ mục văn bản','phân hoạch đồ thị lớn','lập lịch tác vụ trên cụm máy','so khớp chuỗi trên dữ liệu gen']),
(8, 'Phát triển phần mềm',
 array['Java','Spring Boot','C#','.NET','TypeScript','Node.js','PostgreSQL','MySQL','Redis','Git','GitHub','CI/CD','Docker','PHP','Django'],
 array['Thành thạo ít nhất một ngôn ngữ hướng đối tượng','Hiểu nguyên tắc thiết kế phần mềm và mẫu thiết kế','Có kinh nghiệm viết kiểm thử đơn vị',
       'Biết dùng Git và quy trình review mã','Quen làm việc theo quy trình Scrum','Chủ động trao đổi với người dùng nội bộ'],
 array['Phần mềm chạy được trên môi trường thử nghiệm','Mã nguồn kèm tài liệu kiến trúc','Bộ kiểm thử tự động và báo cáo độ phủ',
       'Tài liệu đặc tả yêu cầu đã thống nhất','Hướng dẫn cài đặt và vận hành'],
 array['giảm sai sót do thao tác thủ công','rút ngắn thời gian phát hành','dễ bảo trì và mở rộng hệ thống','chuẩn hóa quy trình làm việc'],
 array['Xây dựng phần mềm quản lý %s cho %s','Hiện đại hóa hệ thống %s của %s','Phát triển module %s cho %s',
       'Tự động hóa kiểm thử %s cho %s','Xây dựng API %s cho %s','Tách hệ thống %s thành microservice cho %s'],
 array['kho hàng','nhân sự','tài sản','hợp đồng','công văn','bảo hành',
       'kế toán','bán hàng','quản lý kho','chấm công','tính lương','quản lý khách hàng',
       'báo cáo tự động','phân quyền người dùng','phê duyệt nhiều cấp','nhắc việc','xuất hóa đơn','nhập liệu hàng loạt',
       'ứng dụng web','API nội bộ','ứng dụng di động','hệ thống thanh toán','phần mềm kế toán','cổng khách hàng',
       'đặt hàng','tra cứu tồn kho','quản lý khách hàng','tích hợp đối tác','thanh toán','vận chuyển',
       'bán hàng','quản lý đơn hàng','quản lý kho','chăm sóc khách hàng','đặt lịch','thanh toán'],
 array['phần mềm quản lý %s cho %s','hệ thống %s cho %s','công cụ tự động %s cho %s','module %s cho %s','bộ kiểm thử %s cho %s',
       'nền tảng %s cho %s'],
 array['kho hàng','thư viện','phòng khám','nhà hàng','ký túc xá','câu lạc bộ',
       'quản lý đồ án','đặt phòng họp','quản lý công việc','quản lý tài liệu','chấm công','quản lý văn bản',
       'sinh báo cáo','sinh mã nguồn','review mã','triển khai phần mềm','sao lưu dữ liệu','nhập liệu',
       'phân quyền','phê duyệt','thanh toán','thông báo','tìm kiếm','xuất hóa đơn',
       'giao diện web','API','hiệu năng','bảo mật','hồi quy','ứng dụng di động',
       'quản lý dự án','hỏi đáp nội bộ','đánh giá nhân sự','quản lý học phần','đặt lịch','chia sẻ mã nguồn'],
 array['kiến trúc hướng miền (DDD)','kiểm thử dựa trên thuộc tính','phân tích tĩnh mã nguồn','sinh mã bằng mô hình ngôn ngữ lớn',
       'tái cấu trúc tự động','kiểm thử đột biến'],
 array['phát hiện mã xấu','dự đoán lỗi phần mềm','ước lượng công sức dự án','sinh ca kiểm thử tự động','phát hiện mã trùng lặp',
       'tách hệ thống nguyên khối','đánh giá chất lượng mã nguồn','sửa lỗi tự động']),
(9, 'Xử lý ngôn ngữ tự nhiên',
 array['Natural Language Processing (NLP)','Large Language Models (LLM)','Python','Hugging Face','PyTorch','LangChain','Generative AI',
       'Deep Learning','Elasticsearch','FastAPI'],
 array['Nắm vững Python và thư viện Hugging Face','Hiểu kiến trúc Transformer và mô hình ngôn ngữ lớn','Có kinh nghiệm xử lý văn bản tiếng Việt',
       'Biết đánh giá mô hình bằng các độ đo phù hợp','Biết xây dựng hệ thống hỏi đáp có truy xuất tài liệu','Đọc hiểu tốt tài liệu tiếng Anh'],
 array['Mô hình ngôn ngữ đã tinh chỉnh kèm báo cáo đánh giá','Bộ dữ liệu văn bản đã gán nhãn','API xử lý văn bản trên môi trường thử nghiệm',
       'Mã nguồn huấn luyện và suy luận','Báo cáo phân tích lỗi của mô hình'],
 array['giảm thời gian đọc và xử lý văn bản','trả lời khách hàng nhanh hơn','khai thác tri thức từ tài liệu nội bộ',
       'nâng cao chất lượng chăm sóc khách hàng'],
 array['Xây dựng trợ lý hỏi đáp %s cho %s','Phân tích cảm xúc %s cho %s','Tóm tắt %s bằng mô hình ngôn ngữ cho %s',
       'Trích xuất thông tin từ %s cho %s','Phân loại %s tiếng Việt cho %s','Tìm kiếm ngữ nghĩa trên %s cho %s'],
 array['quy trình nội bộ','chính sách bảo hành','sản phẩm','thủ tục hành chính','quy chế nhân sự','hướng dẫn sử dụng',
       'bình luận mạng xã hội','đánh giá sản phẩm','phản hồi khách hàng','khảo sát nhân viên','tin tức thương hiệu','cuộc gọi tổng đài',
       'biên bản cuộc họp','báo cáo tài chính','tin tức thị trường','hồ sơ bệnh án','hợp đồng','email khách hàng',
       'hóa đơn','hợp đồng lao động','hồ sơ ứng viên','văn bản pháp lý','đơn khiếu nại','chứng từ vận chuyển',
       'yêu cầu hỗ trợ','email đến','tin tức','phản ánh khách hàng','văn bản hành chính','câu hỏi thường gặp',
       'tài liệu nội bộ','kho văn bản pháp luật','cơ sở tri thức kỹ thuật','hồ sơ sản phẩm','lịch sử hỗ trợ khách hàng','kho bài giảng'],
 array['chatbot %s cho %s','công cụ tóm tắt %s cho %s','mô hình phân tích cảm xúc %s cho %s','hệ thống trích xuất %s cho %s',
       'công cụ kiểm tra %s cho %s','hệ thống tìm kiếm ngữ nghĩa %s cho %s'],
 array['tư vấn tuyển sinh','hỏi đáp quy chế','chăm sóc khách hàng','hỗ trợ học tập','tra cứu thủ tục','luyện phỏng vấn',
       'bài giảng','tin tức','biên bản họp','bài báo khoa học','tài liệu pháp lý','email',
       'bình luận mạng xã hội','đánh giá sản phẩm','phản hồi sinh viên','đánh giá khóa học','bình luận phim','phản hồi khách hàng',
       'thông tin hóa đơn','thực thể có tên','từ khóa','thông tin hợp đồng','lý lịch ứng viên','thông tin y khoa',
       'chính tả tiếng Việt','ngữ pháp tiếng Anh','đạo văn','tin giả','văn bản do AI sinh ra','lỗi dịch thuật',
       'tài liệu nội bộ','văn bản pháp luật','bài báo khoa học','quy chế đào tạo','câu hỏi thường gặp','hướng dẫn kỹ thuật'],
 array['tinh chỉnh tham số hiệu quả (LoRA)','tăng cường truy xuất (RAG)','học tương phản','chưng cất tri thức','học đa nhiệm',
       'tăng cường dữ liệu văn bản'],
 array['phân loại văn bản tiếng Việt','hỏi đáp trên tài liệu dài','tóm tắt văn bản pháp luật','nhận dạng thực thể có tên',
       'phát hiện tin giả','sửa lỗi chính tả tiếng Việt','sinh câu hỏi tự động','phân tích cảm xúc theo khía cạnh']),
(10, 'Robotics & Tự động hóa',
 array['ROS / ROS 2','C++','Python','PLC','NVIDIA Jetson','Raspberry Pi','Computer Vision','OpenCV','Reinforcement Learning','Arduino',
       'Microcontrollers','Linux'],
 array['Có kinh nghiệm lập trình ROS hoặc ROS 2','Hiểu động học và điều khiển robot','Biết lập trình PLC và đọc bản vẽ điện',
       'Có kinh nghiệm với cảm biến LiDAR, camera','Sẵn sàng thử nghiệm tại nhà xưởng','Kỹ năng làm việc nhóm và báo cáo kỹ thuật'],
 array['Robot mẫu hoặc mô hình mô phỏng hoạt động ổn định','Chương trình điều khiển và mã nguồn','Báo cáo thử nghiệm tại hiện trường',
       'Tài liệu vận hành và bảo trì','Video minh họa kết quả'],
 array['giảm công việc nặng nhọc cho người lao động','tăng năng suất dây chuyền','giảm sai sót trong khâu thủ công','nâng cao an toàn lao động'],
 array['Robot %s tự hành cho %s','Tự động hóa khâu %s cho %s','Cánh tay robot %s cho %s','Điều khiển %s bằng PLC cho %s',
       'Mô phỏng %s trên ROS cho %s','Tự động hóa %s bằng phần mềm RPA cho %s'],
 array['giao hàng','vận chuyển pallet','dọn vệ sinh','tuần tra an ninh','kiểm kho','dẫn đường',
       'đóng gói','phân loại hàng','dán nhãn','kiểm đếm','chiết rót','xếp pallet',
       'gắp và đặt sản phẩm','hàn','sơn','lắp ráp linh kiện','phân loại trái cây','đóng thùng',
       'băng chuyền','trạm bơm','lò sấy','máy đóng gói','hệ thống chiếu sáng','dây chuyền chiết rót',
       'đội robot kho hàng','robot di động','cánh tay robot','xe tự hành','dây chuyền lắp ráp','drone kiểm tra',
       'đối soát hóa đơn','nhập liệu đơn hàng','xử lý email','lập báo cáo','duyệt hồ sơ','tính lương'],
 array['robot %s cho %s','hệ thống tự động %s cho %s','cánh tay robot %s cho %s','xe tự hành %s cho %s','bộ điều khiển %s cho %s',
       'phần mềm RPA %s cho %s'],
 array['giao hàng trong nhà','hướng dẫn khách','dọn vệ sinh','tuần tra','phục vụ bàn','hỗ trợ người cao tuổi',
       'phân loại hàng','đóng gói','tưới cây','cho cá ăn','kiểm đếm sản phẩm','pha chế đồ uống',
       'gắp vật thể','phân loại rác','vẽ tranh','chơi cờ','lắp ráp','phân loại trái cây',
       'dò line','vận chuyển hàng','tránh vật cản','kiểm kho','đi theo người','đỗ xe tự động',
       'động cơ bước','cân bằng','nhiệt độ lò sấy','băng chuyền','cánh tay robot','drone',
       'nhập liệu','đối soát','xử lý email','lập báo cáo','tải hóa đơn','tổng hợp điểm'],
 array['học tăng cường sâu','lập kế hoạch chuyển động','định vị và lập bản đồ đồng thời (SLAM)','học bắt chước',
       'điều khiển dự báo mô hình','thị giác robot'],
 array['gắp vật thể chưa biết trước','điều hướng robot trong nhà','tránh vật cản động','phối hợp nhiều robot trong kho',
       'điều khiển cánh tay robot','phân loại rác tự động','cân bằng robot hai bánh','lái xe tự hành mô hình']),
(11, 'Điện toán đám mây & DevOps',
 array['Docker','Kubernetes','AWS','CI/CD','Terraform','Linux','Microsoft Azure','Google Cloud Platform','GitLab','GitHub','Go','Redis'],
 array['Thành thạo Linux và dòng lệnh','Có kinh nghiệm với Docker và Kubernetes','Biết xây dựng pipeline CI/CD',
       'Hiểu các dịch vụ cơ bản của AWS, Azure hoặc GCP','Biết viết hạ tầng dưới dạng mã (Terraform)','Có ý thức về bảo mật và chi phí hạ tầng'],
 array['Pipeline CI/CD chạy tự động','Mã hạ tầng Terraform kèm tài liệu','Hệ thống giám sát và cảnh báo',
       'Báo cáo chi phí và đề xuất tối ưu','Hướng dẫn vận hành và khôi phục sự cố'],
 array['rút ngắn thời gian triển khai','giảm chi phí hạ tầng','tăng độ sẵn sàng của hệ thống','phát hiện sự cố sớm'],
 array['Chuyển hệ thống %s lên đám mây cho %s','Xây dựng pipeline CI/CD cho %s của %s','Triển khai %s trên Kubernetes cho %s',
       'Giám sát %s tập trung cho %s','Tối ưu chi phí %s cho %s','Tự động hóa %s cho %s'],
 array['bán hàng','kế toán','quản lý kho','website','email nội bộ','lưu trữ tài liệu',
       'ứng dụng web','ứng dụng di động','hệ thống microservice','cổng thanh toán','ứng dụng nội bộ','hệ thống API',
       'hệ thống bán hàng','dịch vụ API','ứng dụng web','hệ thống AI','cổng thông tin','hệ thống đặt lịch',
       'nhật ký ứng dụng','hiệu năng máy chủ','dịch vụ API','cơ sở dữ liệu','hạ tầng mạng','chi phí đám mây',
       'hạ tầng đám mây','máy chủ','lưu trữ dữ liệu','cơ sở dữ liệu','băng thông','sao lưu',
       'cấp phát hạ tầng bằng Terraform','môi trường thử nghiệm','sao lưu và khôi phục','cấp phát máy chủ','mở rộng theo tải',
       'cập nhật bản vá bảo mật'],
 array['nền tảng triển khai %s cho %s','pipeline CI/CD %s dùng cho %s','hệ thống giám sát %s cho %s','công cụ tối ưu chi phí %s cho %s',
       'mẫu hạ tầng %s cho %s','cụm Kubernetes %s cho %s'],
 array['ứng dụng web','microservice','mô hình học máy','website tĩnh','ứng dụng di động','API',
       'có kiểm thử tự động','có quét bảo mật','đa môi trường','triển khai không gián đoạn','tự động khôi phục phiên bản','đa nhánh Git',
       'nhật ký ứng dụng','hiệu năng máy chủ','dịch vụ API','cơ sở dữ liệu','container','chi phí đám mây',
       'máy chủ đám mây','lưu trữ','cơ sở dữ liệu','băng thông','GPU','sao lưu',
       'Terraform','máy chủ web','cụm cơ sở dữ liệu','mạng riêng ảo','môi trường thử nghiệm','sao lưu tự động',
       'tự mở rộng theo tải','triển khai tại chỗ','đa vùng','chi phí thấp','có giám sát tập trung','dùng máy ảo'],
 array['tự động mở rộng dựa trên dự báo tải','lập lịch container tiết kiệm năng lượng','phát hiện bất thường trên số liệu giám sát',
       'kiến trúc không máy chủ (serverless)','tối ưu chi phí bằng học tăng cường','kỹ thuật hỗn loạn (chaos engineering)'],
 array['tự động mở rộng microservice','dự báo tải máy chủ','phát hiện sự cố từ nhật ký','lập lịch container trên cụm',
       'tối ưu chi phí đám mây','khởi động nguội của hàm serverless','di chuyển máy ảo','phân tích nguyên nhân gốc sự cố']),
(12, 'Blockchain & Fintech',
 array['Solidity','Ethereum','Smart Contracts','Cryptography','TypeScript','Node.js','Go','Python','PostgreSQL','Apache Kafka',
       'Java','Spring Boot'],
 array['Hiểu nguyên lý blockchain và hợp đồng thông minh','Có kinh nghiệm lập trình Solidity hoặc Go',
       'Nắm kiến thức cơ bản về nghiệp vụ tài chính, thanh toán','Biết các lỗ hổng phổ biến của hợp đồng thông minh',
       'Cẩn thận với dữ liệu tài chính của khách hàng','Kỹ năng làm việc nhóm và báo cáo tiến độ'],
 array['Hợp đồng thông minh đã kiểm thử trên mạng thử nghiệm','Ứng dụng demo kết nối ví điện tử','Báo cáo kiểm toán bảo mật mã nguồn',
       'Mã nguồn kèm tài liệu kiến trúc','Báo cáo đánh giá hiệu năng giao dịch'],
 array['minh bạch hóa giao dịch','giảm chi phí đối soát','rút ngắn thời gian thanh toán','phát hiện sớm gian lận tài chính'],
 array['Truy xuất nguồn gốc %s bằng blockchain cho %s','Xây dựng hợp đồng thông minh %s cho %s','Phát hiện gian lận %s cho %s',
       'Số hóa %s cho %s','Xây dựng ví điện tử %s cho %s','Chấm điểm %s cho %s'],
 array['nông sản','thuốc','hàng nhập khẩu','thực phẩm tươi sống','linh kiện điện tử','cà phê',
       'chia sẻ doanh thu','thanh toán theo tiến độ','quản lý điểm thưởng','ký quỹ giao dịch','bảo hiểm tự động','phát hành chứng chỉ',
       'giao dịch thẻ','hoàn tiền','khuyến mãi','yêu cầu bồi thường','chuyển khoản','tài khoản ảo',
       'chứng từ thanh toán','hợp đồng tín dụng','sổ cái nội bộ','hồ sơ vay vốn','điểm thưởng khách hàng','hóa đơn đối tác',
       'đa tiền tệ','khách hàng thân thiết','thanh toán QR','tích điểm','nạp rút tự động','trả sau',
       'tín dụng khách hàng','rủi ro khoản vay','uy tín người bán','rủi ro đối tác','khả năng trả nợ','mức độ gian lận'],
 array['hệ thống truy xuất nguồn gốc %s cho %s','hợp đồng thông minh %s cho %s','ứng dụng ví %s cho %s',
       'mô hình phát hiện gian lận %s cho %s','nền tảng %s trên blockchain cho %s','công cụ quản lý %s cho %s'],
 array['nông sản','thuốc','thực phẩm','cà phê','hàng thủ công','dược liệu',
       'bỏ phiếu','đấu giá','gây quỹ','ký quỹ','chia sẻ doanh thu','điểm thưởng',
       'điểm thưởng','học bổng','thanh toán QR','đa tiền tệ','tiết kiệm','trả sau',
       'giao dịch thẻ','hoàn tiền','khuyến mãi','chuyển khoản','tài khoản ảo','yêu cầu bồi thường',
       'cấp văn bằng','xác thực chứng chỉ','bỏ phiếu điện tử','quản lý tài sản số','gây quỹ cộng đồng','vé sự kiện',
       'chi tiêu cá nhân','ngân sách nhóm','danh mục đầu tư','khoản vay','hóa đơn','dòng tiền'],
 array['kiểm chứng hình thức','học sâu trên đồ thị giao dịch','bằng chứng không tiết lộ (zero-knowledge proof)','học liên kết',
       'phân tích tĩnh mã nguồn','mô hình Gradient Boosting'],
 array['phát hiện lỗ hổng hợp đồng thông minh','phát hiện gian lận thẻ','chấm điểm tín dụng','truy xuất nguồn gốc nông sản',
       'phát hiện rửa tiền','dự báo giá tiền mã hóa','tối ưu phí giao dịch','xác thực văn bằng số']);

-- ngành của doanh nghiệp: tên hiển thị, tên pháp lý, nhãn ngành (CompanyTag), lĩnh vực bài toán thường đăng
create table seed_bulk.sector (
  s integer primary key, display text not null, legal text not null, industry text not null, domains integer[] not null,
  industry_tag integer);
insert into seed_bulk.sector (s, display, legal, industry, domains) values
  (1,'Software','Phần mềm','Dịch vụ CNTT',array[8,3,1,11]),          (2,'Technology','Công nghệ','Dịch vụ CNTT',array[3,11,8,1]),
  (3,'Digital','Giải pháp Số','Dịch vụ CNTT',array[3,8,2]),        (4,'Data','Dữ liệu và Phân tích','Dịch vụ CNTT',array[2,1,7]),
  (5,'AI Lab','Trí tuệ Nhân tạo','Dịch vụ CNTT',array[1,9,6,2]),     (6,'Fintech','Công nghệ Tài chính','Tài chính - Ngân hàng',array[12,2,4]),
  (7,'Pay','Thanh toán Điện tử','Tài chính - Ngân hàng',array[12,4,3]), (8,'Insurance','Bảo hiểm','Bảo hiểm',array[2,9,12,1]),
  (9,'Logistics','Logistics','Logistics',array[2,7,10,5]),           (10,'Express','Giao nhận','Logistics',array[3,10,7]),
  (11,'Retail','Bán lẻ','Bán lẻ',array[2,1,9]),                   (12,'Mart','Siêu thị','Bán lẻ',array[2,6,10]),
  (13,'Commerce','Thương mại Điện tử','Thương mại điện tử',array[3,9,11]), (14,'Manufacturing','Sản xuất','Sản xuất',array[10,6,5]),
  (15,'Electronics','Điện tử','Sản xuất',array[5,6,10]),             (16,'Energy','Năng lượng','Năng lượng',array[5,2,11]),
  (17,'Healthcare','Y tế','Y tế',array[9,6,3]),                   (18,'Pharma','Dược phẩm','Y tế',array[2,12,6]),
  (19,'Education','Giáo dục','Giáo dục',array[9,1,8]),            (20,'Telecom','Viễn thông','Viễn thông',array[11,4,2]),
  (21,'Agritech','Nông nghiệp Công nghệ cao','Nông nghiệp',array[5,10,12]), (22,'Foods','Thực phẩm','Sản xuất',array[10,6,12]),
  (23,'Travel','Du lịch','Du lịch - Khách sạn',array[3,9,1]),     (24,'Property','Bất động sản','Bất động sản',array[3,12,8]),
  (25,'Cyber','An ninh mạng','Dịch vụ CNTT',array[4,11,12]);

-- ---------------------------------------------------------------- 4. BẢNG TẠM (xóa cùng schema)
create table seed_bulk.cohort (i integer primary key, yy integer not null, enroll_at timestamptz not null, n integer not null);
create table seed_bulk.person (
  id uuid primary key, kind text not null, k integer not null, email text not null unique, full_name text not null,
  faculty_id integer, faculty_code text, cohort_yy integer, created_at timestamptz not null, unique (kind, k));
create table seed_bulk.company (
  k integer primary key, id uuid not null unique, owner_id uuid not null unique, name text not null, brand text not null,
  sector integer not null, domains integer[] not null, created_at timestamptz not null);
create table seed_bulk.team (
  k integer primary key, id uuid not null unique, name text not null, prefix text not null, domain integer not null,
  leader_k integer not null, leader_id uuid not null, created_at timestamptz not null, deleted_at timestamptz);
create table seed_bulk.member (
  team_k integer not null, team_id uuid not null, profile_id uuid not null, member_role text not null, status text not null,
  invited_by uuid, invited_at timestamptz, expires_at timestamptz, responded_at timestamptz, joined_at timestamptz,
  left_at timestamptz, primary key (team_id, profile_id));
create index on seed_bulk.member (team_k);
create index on seed_bulk.member (profile_id);

-- ---------------------------------------------------------------- 5. NHÃN
-- Danh mục công nghệ / kỹ năng: chép đúng SKILL_GROUPS (src/constants/options.ts, U-86), sửa một nơi thì sửa cả nơi kia.
-- Bài đăng và hồ sơ sinh viên của bộ mock chỉ dùng nhãn trong danh mục này (không dùng nhãn cũ "NLP", "LLM", "Security"…).
-- Nhóm nhãn khi tạo mới: ngôn ngữ lập trình → programming_language, AI & Machine Learning → skill, còn lại → technology.
create table seed_bulk.skill (name text primary key, kind public."TagKind" not null, ord integer not null, tag_id integer);
insert into seed_bulk.skill (name, kind, ord)
select t.name, g.kind::public."TagKind", (g.o * 100 + t.o)::integer
  from (values
    (1, 'skill', array['Machine Learning','Deep Learning','Generative AI','Large Language Models (LLM)',
                       'Natural Language Processing (NLP)','Computer Vision','Reinforcement Learning','MLOps']),
    (2, 'programming_language', array['Python','Java','JavaScript','TypeScript','C','C++','C#','PHP','Go','Rust','Kotlin','Swift','R','SQL']),
    (3, 'technology', array['PyTorch','TensorFlow','Keras','Scikit-learn','OpenCV','Hugging Face','LangChain','React','Next.js','Vue.js',
                            'Angular','Node.js','Django','FastAPI','Spring Boot','.NET','Flutter','React Native']),
    (4, 'technology', array['Pandas','NumPy','Apache Spark','Apache Kafka','Hadoop','PostgreSQL','MySQL','MongoDB','Redis','Elasticsearch']),
    (5, 'technology', array['Docker','Kubernetes','Git','GitHub','GitLab','Linux','AWS','Microsoft Azure','Google Cloud Platform','CI/CD',
                            'Terraform']),
    (6, 'technology', array['Network Security','Ethical Hacking','Penetration Testing','Cryptography','Solidity','Ethereum','Smart Contracts']),
    (7, 'technology', array['Arduino','ESP32','Raspberry Pi','ROS / ROS 2','NVIDIA Jetson','Microcontrollers','PLC','Computer Hardware'])
  ) as g(o, kind, items)
  cross join lateral unnest(g.items) with ordinality as t(name, o);

-- Tạo nhãn còn thiếu đúng nhóm (ngôn ngữ lập trình / kỹ năng / công nghệ / ngoại ngữ / ngành / giải pháp) rồi ghi id vào bảng tạm
create function seed_bulk.prepare_tags() returns void language plpgsql as $$
declare v_t text; v_bad text;
begin
  -- nhãn đã có (cùng slug, nhóm bất kỳ trong 3 nhóm công nghệ) thì dùng lại, giống app.replace_post_children khi đăng bài
  update seed_bulk.skill s
     set tag_id = app.ensure_tag(s.name, array['programming_language','skill','technology']::public."TagKind"[], s.kind);
  select d.field || ': ' || t.name into v_bad
    from seed_bulk.domain d cross join unnest(d.techs) t(name)
   where not exists (select 1 from seed_bulk.skill s where s.name = t.name) limit 1;
  if v_bad is not null then raise exception 'Dữ liệu mock: công nghệ "%" không có trong danh mục SKILL_GROUPS', v_bad; end if;
  select d.field into v_bad from seed_bulk.domain d
   where app.ensure_tag(d.field, array['field']::public."TagKind"[]) is null limit 1;
  if v_bad is not null then raise exception 'Dữ liệu mock: lĩnh vực "%" không có trong danh mục (migration U-86)', v_bad; end if;
  foreach v_t in array array['Tiếng Anh','Tiếng Nhật','Tiếng Hàn','Tiếng Trung'] loop
    perform app.ensure_tag(v_t, array['foreign_language']::public."TagKind"[], 'foreign_language');
  end loop;
  foreach v_t in array array['Hyperautomation','Digital Platforms','Chuyển đổi số','Điện toán đám mây','Tự động hóa quy trình'] loop
    perform app.ensure_tag(v_t, array['solution']::public."TagKind"[], 'solution');
  end loop;
  update seed_bulk.domain d
     set field_tag = app.ensure_tag(d.field, array['field']::public."TagKind"[]),
         tech_tags = array(select s.tag_id from unnest(d.techs) with ordinality as t(name, o)
                             join seed_bulk.skill s on s.name = t.name order by t.o);
  update seed_bulk.domain d
     set company_tags = array(select x from unnest(d.tech_tags) x join public."Tag" g on g.id = x where g.tag_kind = 'technology');
  update seed_bulk.sector s set industry_tag = app.ensure_tag(s.industry, array['industry']::public."TagKind"[], 'industry');
end $$;

-- ---------------------------------------------------------------- 6. TÀI KHOẢN (giảng viên, sinh viên, quản trị)
-- Sinh viên thứ k thuộc khóa (k - 1) % số_khóa; MSSV = <năm>52<5000 + thứ tự trong khóa> (không trùng tài khoản thử 2452000x).
create function seed_bulk.gen_people(cfg jsonb) returns void language plpgsql as $$
declare
  v_span double precision := (cfg ->> 'span_days')::double precision;
  v_launch timestamptz := now() - seed_bulk.days(v_span);
  v_cohorts integer[] := array(select x::integer from jsonb_array_elements_text(cfg -> 'cohorts') x order by 1);
  v_s integer := (cfg ->> 'students')::integer;
  v_l integer := (cfg ->> 'lecturers')::integer;
  v_nc integer := cardinality(v_cohorts);
  v_fac integer[] := array(select id from public."Faculty" order by sort_order, id);
  v_fcode text[] := array(select code from public."Faculty" order by sort_order, id);
begin
  if v_s / v_nc > 4999 then raise exception 'Tối đa % sinh viên cho % khóa', 4999 * v_nc, v_nc; end if;
  insert into seed_bulk.cohort (i, yy, enroll_at, n)
  select c.o - 1, c.yy, make_timestamptz(2000 + c.yy, 9, 5, 8, 0, 0, 'Asia/Ho_Chi_Minh'),
         case when v_s >= c.o then (v_s - c.o) / v_nc + 1 else 0 end
    from unnest(v_cohorts) with ordinality as c(yy, o);

  insert into seed_bulk.person (id, kind, k, email, full_name, created_at)
  values (seed_bulk.uid('admin', 1), 'admin', 1, 'quantri@uit-connect.test', 'Phòng Quản trị UIT Connect', v_launch - interval '40 days');

  insert into seed_bulk.person (id, kind, k, email, full_name, faculty_id, faculty_code, created_at)
  select seed_bulk.uid('lecturer', k), 'lecturer', k, 'gv' || lpad(k::text, 3, '0') || '@uit-connect.test',
         seed_bulk.person_name('lt' || k), v_fac[1 + (k - 1) % cardinality(v_fac)], v_fcode[1 + (k - 1) % cardinality(v_fac)],
         v_launch - seed_bulk.days(seed_bulk.u('lt:' || k || ':age', 1, 30))
    from generate_series(1, v_l) k;

  insert into seed_bulk.person (id, kind, k, email, full_name, faculty_id, faculty_code, cohort_yy, created_at)
  select seed_bulk.uid('student', k), 'student', k, w.mssv || '@sv.uit-connect.test', seed_bulk.person_name('st' || k),
         v_fac[w.fi], v_fcode[w.fi], c.yy,
         greatest(c.enroll_at, v_launch, now() - seed_bulk.days(v_span * power(seed_bulk.r('st:' || k || ':age'), 1.3)))
    from generate_series(1, v_s) k
    join seed_bulk.cohort c on c.i = (k - 1) % v_nc
    cross join lateral (select c.yy::text || '52' || lpad((5000 + (k - 1) / v_nc)::text, 4, '0') as mssv,
                               seed_bulk.wpick(array[1,2,3,4,5,6,7], array[20,20,15,15,12,12,6], 'st:' || k || ':fac') as fi) w;
end $$;

-- sinh viên ngẫu nhiên đã nhập học trước thời điểm p_at (khóa cũ nhất trước)
create function seed_bulk.student_at(p_key text, p_at timestamptz) returns integer language plpgsql stable as $$
declare v_e integer; v_nc integer; v_ci integer; v_n integer;
begin
  select count(*) filter (where enroll_at <= p_at), count(*) into v_e, v_nc from seed_bulk.cohort;
  v_ci := floor(seed_bulk.r(p_key || ':c') * greatest(v_e, 1))::integer;
  select n into v_n from seed_bulk.cohort where i = v_ci;
  return floor(seed_bulk.r(p_key || ':s') * v_n)::integer * v_nc + v_ci + 1;
end $$;

-- ---------------------------------------------------------------- 7. DOANH NGHIỆP
-- Tên = thương hiệu tự đặt + ngành; (k - 1) * 7919 mod (60 * 25) là hoán vị nên 1500 doanh nghiệp đầu không trùng tên.
create function seed_bulk.gen_companies(cfg jsonb) returns void language plpgsql as $$
declare
  v_span double precision := (cfg ->> 'span_days')::double precision;
  v_c integer := (cfg ->> 'companies')::integer;
  v_brands text[] := seed_bulk.v('brand');
  v_nb integer := cardinality(seed_bulk.v('brand'));
  v_cap integer := cardinality(seed_bulk.v('brand')) * (select count(*) from seed_bulk.sector)::integer;
begin
  insert into seed_bulk.company (k, id, owner_id, name, brand, sector, domains, created_at)
  select k, seed_bulk.uid('company', k), seed_bulk.uid('company-owner', k),
         b.brand || ' ' || s.display || case when k > v_cap then ' ' || ((k - 1) / v_cap + 1) else '' end,
         b.brand, s.s, s.domains,
         now() - seed_bulk.days(greatest(1, v_span * power(seed_bulk.r('co:' || k || ':age'), 0.9)))
    from generate_series(1, v_c) k
    cross join lateral (select (((k - 1)::bigint * 7919) % v_cap)::integer as j) z
    cross join lateral (select v_brands[1 + z.j % v_nb] as brand) b
    join seed_bulk.sector s on s.s = 1 + z.j / v_nb;

  insert into seed_bulk.person (id, kind, k, email, full_name, created_at)
  select c.owner_id, 'company', c.k, 'dn' || lpad(c.k::text, 4, '0') || '@dn.uit-connect.test', c.name, c.created_at
    from seed_bulk.company c;

  insert into public."Company" (id, owner_id, name, short_description, contact_email, phone, website, description,
                                partner_since_year, representative_name, representative_title, representative_email,
                                representative_phone, extra, created_at, updated_at)
  select c.id, c.owner_id, c.name,
         format('Doanh nghiệp %s · Hợp tác cùng UIT từ %s', lower(s.legal), y.yr),
         'lienhe.' || app.slugify(c.brand) || '.' || c.k || '@dn.uit-connect.test',
         format('(+84) 28 %s %s', seed_bulk.ri('co:' || c.k || ':p1', 3000, 9999), lpad(seed_bulk.ri('co:' || c.k || ':p2', 0, 9999)::text, 4, '0')),
         'https://' || app.slugify(c.name) || '.example.com',
         format(E'%s là doanh nghiệp hoạt động trong lĩnh vực %s, phục vụ khách hàng tại TP.HCM và các tỉnh phía Nam.\n\n'
                'Tại UIT Connect, %s đặt hàng các bài toán thực tiễn về %s và đồng hành cùng sinh viên trong các dự án nghiên cứu, thực tập.',
                c.name, lower(s.legal), c.brand, lower(d.field)),
         y.yr, seed_bulk.person_name('rep' || c.k), seed_bulk.pick(seed_bulk.v('rep_title'), 'co:' || c.k || ':rt'),
         'daidien.' || c.k || '@dn.uit-connect.test', seed_bulk.phone('co:' || c.k || ':rp'),
         jsonb_build_object(
           'short_name', c.brand,
           'legal_name', 'Công ty ' || case when seed_bulk.r('co:' || c.k || ':lg') < 0.5 then 'TNHH ' else 'Cổ phần ' end || s.legal || ' ' || c.brand,
           'capabilities', jsonb_build_array(
              jsonb_build_object('label', 'Công nghệ chính', 'items', to_jsonb(d.techs[1:4])),
              jsonb_build_object('label', 'Lĩnh vực dịch vụ', 'items', jsonb_build_array(s.industry))),
           'directions', jsonb_build_array(
              jsonb_build_object('label', 'Bài toán', 'title', 'Kết nối bài toán thực tiễn',
                                 'description', 'Đặt hàng bài toán ' || d.field || ' từ hoạt động thực tế của doanh nghiệp.'),
              jsonb_build_object('label', 'Nhân lực', 'title', 'Phát triển nhân lực công nghệ',
                                 'description', 'Mở cơ hội thực tập và dự án thực tế cho sinh viên công nghệ.'))),
         c.created_at, c.created_at
    from seed_bulk.company c
    join seed_bulk.sector s on s.s = c.sector
    join seed_bulk.domain d on d.d = c.domains[1]
    cross join lateral (select greatest(2015, extract(year from c.created_at)::integer - seed_bulk.ri('co:' || c.k || ':yr', 0, 3)) as yr) y;

  insert into public."CompanyTag" (company_id, tag_id)
  select distinct c.id, t.tag_id
    from seed_bulk.company c
    join seed_bulk.sector s on s.s = c.sector
    join seed_bulk.domain d on d.d = c.domains[1]
    cross join lateral (
      select d.field_tag as tag_id
      union all select s.industry_tag
      union all select d.company_tags[1 + (seed_bulk.ri('co:' || c.k || ':ct', 0, 50) + i) % cardinality(d.company_tags)]
                  from generate_series(0, 1) i
      union all select g.id from public."Tag" g
                 where g.tag_kind = 'solution' and g.slug = app.slugify(seed_bulk.pick(array['Hyperautomation','Digital Platforms',
                       'Chuyển đổi số','Điện toán đám mây','Tự động hóa quy trình'], 'co:' || c.k || ':sl'))
                   and seed_bulk.r('co:' || c.k || ':so') < 0.35) t
   where t.tag_id is not null;
end $$;

-- ---------------------------------------------------------------- 8. NHÓM SINH VIÊN
-- Tên nhóm = tiền tố + chủ đề + hậu tố; (k - 1) * 7919 mod 24000 là hoán vị nên tên không trùng (uq_team_name_active).
create function seed_bulk.gen_teams(cfg jsonb) returns void language plpgsql as $$
declare
  v_now timestamptz := now();
  v_nd integer := (select count(*) from seed_bulk.domain);
  v_span double precision := (cfg ->> 'span_days')::double precision;
  v_t integer := (cfg ->> 'teams')::integer;
  v_dis double precision := coalesce((cfg ->> 'dissolved_pct')::double precision, 0.015);
  v_pre text[] := seed_bulk.v('team_prefix'); v_word text[] := seed_bulk.v('team_word'); v_suf text[] := seed_bulk.v('team_suffix');
  v_np integer; v_nw integer; v_cap integer;
  v_kp text; v_sk text; v_j bigint; v_name text; v_age double precision; v_created timestamptz; v_dom integer;
  v_leader integer; v_leader_id uuid; v_team_id uuid; v_deleted timestamptz; v_size integer; v_stud integer; v_status text;
  v_joined timestamptz; v_left timestamptz; v_inv_at timestamptz; v_inv_by uuid; v_exp timestamptz; v_resp timestamptz;
begin
  v_np := cardinality(v_pre); v_nw := cardinality(v_word); v_cap := v_np * v_nw * cardinality(v_suf);
  if v_t > v_cap then raise exception 'Tối đa % nhóm (để tên không trùng)', v_cap; end if;
  for t in 1 .. v_t loop
    v_kp := 'team:' || t || ':';
    v_j := ((t - 1)::bigint * 7919) % v_cap;
    v_name := v_pre[1 + v_j % v_np] || ' ' || v_word[1 + (v_j / v_np) % v_nw] || ' ' || v_suf[1 + v_j / (v_np * v_nw)];
    v_age := greatest(0.05, v_span * power(seed_bulk.r(v_kp || 'age'), 1.2));
    v_created := v_now - seed_bulk.days(v_age);
    v_dom := 1 + floor(seed_bulk.r(v_kp || 'dom') * v_nd)::integer;
    v_leader := seed_bulk.student_at(v_kp || 'leader', v_created);
    v_leader_id := seed_bulk.uid('student', v_leader);
    v_team_id := seed_bulk.uid('team', t);
    v_deleted := case when v_age > 90 and seed_bulk.r(v_kp || 'del') < v_dis
                      then v_created + seed_bulk.days(seed_bulk.u(v_kp || 'dla', 30, v_age - 1)) end;
    insert into seed_bulk.team values (t, v_team_id, v_name, v_pre[1 + v_j % v_np], v_dom, v_leader, v_leader_id, v_created, v_deleted);
    -- trưởng nhóm (nhóm đã giải tán: trưởng nhóm là người rời cuối cùng)
    insert into seed_bulk.member (team_k, team_id, profile_id, member_role, status, joined_at, left_at)
    values (t, v_team_id, v_leader_id, case when v_deleted is null then 'leader' else 'member' end,
            case when v_deleted is null then 'active' else 'left' end, v_created, v_deleted);
    v_size := seed_bulk.wpick(array[2,3,4,5,6], array[15,30,30,18,7], v_kp || 'size');
    for s in 1 .. v_size - 1 loop
      v_sk := 'tm:' || t || ':' || s || ':';
      v_stud := seed_bulk.student_at(v_sk || 'who', v_created);
      continue when v_stud = v_leader;
      v_status := case when v_deleted is not null then 'left'
                       else seed_bulk.wpick(array['active','left','invited','declined','expired','revoked'], array[80,7,5,4,3,1], v_sk || 'st') end;
      if v_status = 'expired' and v_age < 7.5 then v_status := 'declined'; end if;
      v_joined := null; v_left := null; v_inv_at := null; v_inv_by := null; v_exp := null; v_resp := null;
      if v_status in ('active', 'left') then
        if v_deleted is not null then
          v_joined := v_created + (v_deleted - v_created) * seed_bulk.u(v_sk || 'j', 0.01, 0.5);
          v_left := v_joined + (v_deleted - v_joined) * seed_bulk.u(v_sk || 'l', 0.3, 0.99);
        else
          v_joined := v_created + seed_bulk.days(seed_bulk.u(v_sk || 'j', 0.02, least(30, v_age * 0.8)));
          if v_status = 'left' then
            if v_now - v_joined < interval '2 days' then v_status := 'active';
            else v_left := v_joined + (v_now - interval '1 hour' - v_joined) * seed_bulk.u(v_sk || 'l', 0.1, 0.95); end if;
          end if;
        end if;
        if seed_bulk.r(v_sk || 'via') < 0.6 then     -- vào nhóm bằng lời mời; còn lại bằng mã tham gia
          v_inv_by := v_leader_id;
          v_inv_at := greatest(v_created, v_joined - seed_bulk.days(seed_bulk.u(v_sk || 'ia', 0.02, 3)));
          v_exp := v_inv_at + interval '7 days';
        end if;
      else
        v_inv_by := v_leader_id;
        if v_status = 'invited' then
          v_inv_at := greatest(v_created + interval '10 minutes', v_now - seed_bulk.days(seed_bulk.u(v_sk || 'iv', 0.02, 6.5)));
        elsif v_status = 'expired' then
          v_inv_at := v_created + seed_bulk.days(seed_bulk.u(v_sk || 'iv', 0, v_age - 7.2));
        else
          v_inv_at := v_created + seed_bulk.days(seed_bulk.u(v_sk || 'iv', 0, v_age * 0.9));
        end if;
        v_exp := v_inv_at + interval '7 days';
        if v_status = 'declined' then
          v_resp := v_inv_at + (least(v_exp, v_now) - v_inv_at) * seed_bulk.u(v_sk || 'rs', 0.05, 0.9);
        end if;
      end if;
      insert into seed_bulk.member values (t, v_team_id, seed_bulk.uid('student', v_stud), 'member', v_status, v_inv_by, v_inv_at,
                                           v_exp, v_resp, v_joined, v_left)
      on conflict do nothing;
    end loop;
  end loop;

  insert into public."StudentTeam" (id, name, description, join_code, created_by, deleted_at, created_at, updated_at, team_type)
  select t.id, t.name,
         format('%s là nhóm sinh viên UIT tập trung vào %s, thường xuyên tham gia dự án thực tế và các cuộc thi công nghệ.', t.name, d.field),
         case when t.deleted_at is null and seed_bulk.r('team:' || t.k || ':code') < 0.9
              then 'UIT-' || upper(left(regexp_replace(app.f_unaccent(t.prefix), '[^A-Za-z0-9]', '', 'g'), 8)) || '-'
                   || lpad(upper(to_hex(((t.k::bigint * 7919) % 1048576)::integer)), 5, '0') end,
         t.leader_id, t.deleted_at, t.created_at, coalesce(t.deleted_at, t.created_at),
         seed_bulk.wpick(seed_bulk.v('team_type'), array[45,30,10,10,5], 'team:' || t.k || ':type')
    from seed_bulk.team t join seed_bulk.domain d on d.d = t.domain;

  insert into public."TeamMember" (team_id, profile_id, member_role, membership_status, invited_by, invited_at, expires_at,
                                   responded_at, joined_at, left_at)
  select team_id, profile_id, member_role::public."TeamRole", status::public."TeamMembershipStatus", invited_by, invited_at,
         expires_at, responded_at, joined_at, left_at
    from seed_bulk.member;
end $$;

-- ---------------------------------------------------------------- 9. BÀI ĐĂNG + LƯỢT DUYỆT
create table seed_bulk.post (
  n integer primary key, id uuid not null unique, post_type text not null, domain integer not null, owner_id uuid not null,
  company_k integer, team_k integer, title text not null, summary text not null, description text not null,
  created_at timestamptz not null, r_status text[] not null, r_sub timestamptz[] not null, r_dec timestamptz[] not null,
  r_by uuid[] not null, r_reviewer uuid[] not null, r_staff boolean[] not null, r_reason text[] not null, r_note text[] not null,
  r_allow boolean[] not null, review_status text not null, published_at timestamptz, hidden_at timestamptz, deleted_at timestamptz,
  updated_at timestamptz not null, view_count bigint not null,
  collab text, funding bigint, est_days integer, deadline_on date, size_min integer, size_max integer,
  project_form text, started_on date, finished_on date, advisor_id uuid, faculty_id integer, links jsonb, paper_app text);
create index on seed_bulk.post (team_k);
create table seed_bulk.pick_co (k integer primary key, hi double precision not null);
create index on seed_bulk.pick_co (hi);
create table seed_bulk.pick_tm (k integer primary key, hi double precision not null);
create index on seed_bulk.pick_tm (hi);

-- Thêm một lượt duyệt vào mảng của bài (hàm phụ của gen_posts)
create function seed_bulk.add_round(
  inout a_st text[], inout a_sub timestamptz[], inout a_dec timestamptz[], inout a_by uuid[], inout a_rev uuid[],
  inout a_staff boolean[], inout a_rc text[], inout a_rn text[], inout a_ra boolean[],
  p_status text, p_sub timestamptz, p_dec timestamptz, p_by uuid, p_reviewer uuid, p_staff boolean, p_code text,
  p_allow boolean, p_key text)
language plpgsql stable as $$
begin
  a_st := array_append(a_st, p_status); a_sub := array_append(a_sub, p_sub); a_dec := array_append(a_dec, p_dec);
  a_by := array_append(a_by, p_by);
  a_rev := array_append(a_rev, case when p_status in ('approved', 'rejected') then p_reviewer end);
  a_staff := array_append(a_staff, p_staff);
  a_rc := array_append(a_rc, case when p_status = 'rejected' then p_code end);
  a_rn := array_append(a_rn, case when p_status = 'rejected'
                                  then case when p_staff then 'Gỡ duyệt: nội dung cần cập nhật theo phản ánh của người dùng.'
                                            else seed_bulk.pick(seed_bulk.v('note_' || p_code), p_key) end end);
  a_ra := array_append(a_ra, case when p_status = 'rejected' then p_allow else true end);
end $$;

create function seed_bulk.gen_posts(cfg jsonb) returns void language plpgsql as $$
declare
  v_now timestamptz := now();
  v_nd integer := (select count(*) from seed_bulk.domain);
  v_p integer := (cfg ->> 'problems')::integer;
  v_i integer := (cfg ->> 'items')::integer;
  v_lect uuid[] := array(select id from seed_bulk.person where kind = 'lecturer' order by k);
  v_ctx text[] := seed_bulk.v('context');
  v_prod text[] := seed_bulk.v('product_name');
  v_psuf text[] := seed_bulk.v('paper_suffix');
  rc record; rt record; rd record;
  v_kp text; v_type text; v_dom integer; v_owner uuid; v_age double precision; v_created timestamptz; v_tpl integer;
  v_a integer; v_b integer; v_goal text; v_title text; v_summary text; v_desc text; v_x double precision; v_final text;
  v_pre integer; v_total double precision; v_f double precision; v_cur timestamptz; v_dl double precision; v_gp double precision;
  v_code text; v_st text[]; v_sub timestamptz[]; v_dec timestamptz[]; v_by uuid[]; v_rev uuid[]; v_staff boolean[];
  v_rc text[]; v_rn text[]; v_ra boolean[]; v_pub timestamptz; v_hidden timestamptz; v_deleted timestamptz; v_views bigint;
  v_collab text; v_fund bigint; v_est integer; v_deadline date; v_smin integer; v_smax integer; v_form text; v_start date;
  v_finish date; v_adv uuid; v_fac integer; v_links jsonb; v_papp text; v_ck integer; v_tk integer; v_staff_l uuid;
  v_co_total double precision; v_tm_total double precision;
begin
  -- Chọn doanh nghiệp / nhóm theo trọng số x thời gian đã hoạt động, thời điểm đăng đều trong thời gian đó:
  -- nhịp đăng bài toàn hệ thống tăng dần theo số doanh nghiệp / nhóm đang hoạt động, không dồn vào vài ngày gần đây.
  insert into seed_bulk.pick_co (k, hi)
  select k, sum(power(k, -0.3) * greatest(1, extract(epoch from v_now - created_at) / 86400)) over (order by k)
    from seed_bulk.company;
  insert into seed_bulk.pick_tm (k, hi)
  select k, sum(greatest(1, extract(epoch from v_now - created_at) / 86400)) over (order by k)
    from seed_bulk.team where deleted_at is null;
  v_co_total := (select max(hi) from seed_bulk.pick_co);
  v_tm_total := (select max(hi) from seed_bulk.pick_tm);
  for n in 1 .. v_p + v_i loop
    v_kp := 'post:' || n || ':';
    v_ck := null; v_tk := null;
    if n <= v_p then
      select k into v_ck from seed_bulk.pick_co where hi > seed_bulk.r(v_kp || 'co') * v_co_total order by hi limit 1;
      select * into rc from seed_bulk.company where k = v_ck;
      v_type := 'business_problem';
      v_dom := case when seed_bulk.r(v_kp || 'dm') < 0.75 then seed_bulk.pick(rc.domains, v_kp || 'dmp')
                    else 1 + floor(seed_bulk.r(v_kp || 'dmr') * v_nd)::integer end;
      v_owner := rc.owner_id;
      v_age := greatest(0.02, extract(epoch from v_now - rc.created_at) / 86400 * seed_bulk.r(v_kp || 'age'));
    else
      select k into v_tk from seed_bulk.pick_tm where hi > seed_bulk.r(v_kp || 'tm') * v_tm_total order by hi limit 1;
      select * into rt from seed_bulk.team where k = v_tk;
      v_type := seed_bulk.wpick(array['project','product','paper'], array[35,45,20], v_kp || 'type');
      v_dom := case when seed_bulk.r(v_kp || 'dm') < 0.75 then rt.domain else 1 + floor(seed_bulk.r(v_kp || 'dmr') * v_nd)::integer end;
      v_owner := rt.leader_id;
      v_age := extract(epoch from v_now - rt.created_at) / 86400;
      v_age := greatest(0.01, (v_age - least(3, v_age / 2)) * seed_bulk.r(v_kp || 'age'));   -- đăng sau khi lập nhóm
    end if;
    v_created := v_now - seed_bulk.days(v_age);
    select * into rd from seed_bulk.domain x where x.d = v_dom;
    v_tpl := 1 + floor(seed_bulk.r(v_kp || 'tp') * 6)::integer;
    v_a := 1 + floor(seed_bulk.r(v_kp || 'ta') * 6)::integer;
    v_b := 1 + floor(seed_bulk.r(v_kp || 'tb') * cardinality(v_ctx))::integer;
    v_goal := seed_bulk.pick(rd.goals, v_kp || 'goal');
    if v_type = 'business_problem' then
      v_title := format(rd.ptpl[v_tpl], rd.pa[(v_tpl - 1) * 6 + v_a], v_ctx[v_b]);
      v_summary := format('%s tìm nhóm sinh viên thực hiện bài toán "%s" nhằm %s.', rc.name, v_title, v_goal);
      v_desc := format(E'Bối cảnh: %s đang vận hành nhiều quy trình thủ công và muốn thử nghiệm giải pháp "%s" trên dữ liệu thực tế.\n\n'
                       'Phạm vi: khảo sát hiện trạng, xây dựng nguyên mẫu, thử nghiệm và đánh giá theo các chỉ số được hai bên thống nhất. '
                       'Công nghệ gợi ý: %s.\n\nKết quả mong đợi: %s.', rc.name, v_title, array_to_string(rd.techs[1:4], ', '), v_goal);
    elsif v_type = 'paper' then
      v_title := format('Nghiên cứu %s cho bài toán %s%s', seed_bulk.pick(rd.methods, v_kp || 'pm'), seed_bulk.pick(rd.tasks, v_kp || 'pt'),
                        seed_bulk.pick(v_psuf, v_kp || 'ps'));
      v_summary := format('Bài báo của nhóm %s đề xuất hướng tiếp cận mới, đánh giá trên bộ dữ liệu tự thu thập nhằm %s.', rt.name, v_goal);
      v_desc := format(E'Vấn đề: %s\n\nPhương pháp: nhóm kết hợp %s, so sánh với các phương pháp cơ sở phổ biến.\n\n'
                       'Kết quả: mô hình đề xuất cải thiện các độ đo chính trên tập kiểm thử; mã nguồn và dữ liệu được mô tả trong phụ lục.',
                       v_title, array_to_string(rd.techs[1:3], ', '));
    else
      v_title := seed_bulk.cap(format(rd.itpl[v_tpl], rd.ia[(v_tpl - 1) * 6 + v_a], v_ctx[v_b]));
      if v_type = 'product' then v_title := seed_bulk.pick(v_prod, v_kp || 'pn') || ' – ' || v_title; end if;
      v_summary := case when v_type = 'product'
                        then format('Sản phẩm của nhóm %s giúp %s; đã thử nghiệm với người dùng thực tế và tiếp tục hoàn thiện.', rt.name, v_goal)
                        else format('Đồ án của nhóm %s nhằm %s, thực hiện trong khuôn khổ học phần tại UIT.', rt.name, v_goal) end;
      v_desc := format(E'Vấn đề: nhiều đơn vị như %s vẫn xử lý thủ công nên tốn thời gian và dễ sai sót.\n\n'
                       'Giải pháp: %s, xây dựng bằng %s.\n\nKết quả: giúp %s.',
                       v_ctx[v_b], v_title, array_to_string(rd.techs[1:3], ', '), v_goal);
    end if;

    -- trạng thái duyệt cuối cùng; bài dưới 7 ngày có thể còn chờ duyệt (hạn duyệt 7 ngày)
    v_x := seed_bulk.r(v_kp || 'st');
    if v_age < 7 then
      v_final := case when v_x < 0.7 or v_age < 0.3 then 'pending' when v_x < 0.92 then 'approved' else 'rejected' end;
    else
      v_final := case when v_x < 0.85 then 'approved' when v_x < 0.935 then 'rejected' when v_x < 0.965 then 'expired'
                      when v_x < 0.97 and v_age > 12 then 'rereview' when v_x < 0.975 and v_age > 30 then 'unapproved'
                      else 'approved' end;
    end if;
    if v_final = 'expired' and v_age < 7.3 then v_final := 'rejected'; end if;
    v_pre := case v_final when 'approved' then seed_bulk.wpick(array[0,1,2], array[78,17,5], v_kp || 'pre')
                          when 'rejected' then seed_bulk.wpick(array[0,1], array[75,25], v_kp || 'pre')
                          when 'expired' then seed_bulk.wpick(array[0,1], array[85,15], v_kp || 'pre')
                          when 'pending' then seed_bulk.wpick(array[0,1], array[85,15], v_kp || 'pre')
                          else 0 end;
    v_st := '{}'; v_sub := '{}'; v_dec := '{}'; v_by := '{}'; v_rev := '{}'; v_staff := '{}'; v_rc := '{}'; v_rn := '{}'; v_ra := '{}';
    v_cur := v_created;
    if v_final in ('approved', 'rejected', 'pending', 'expired') then
      -- co các khoảng thời gian (hệ số v_f) để lượt cuối kết thúc trước thời điểm nạp
      v_total := 0;
      for i in 1 .. v_pre loop
        v_total := v_total + seed_bulk.u(v_kp || 'dd' || i, 0.08, 4.5) + seed_bulk.u(v_kp || 'gp' || i, 0.3, 8);
      end loop;
      if v_final in ('approved', 'rejected') then v_total := v_total + seed_bulk.u(v_kp || 'ddl', 0.08, 4.5); end if;
      v_f := case when v_total > 0
                  then least(1, (v_age - 0.01 - case when v_final = 'expired' then 7.05 else 0 end) / v_total) else 1 end;
      for i in 1 .. v_pre loop
        v_dl := seed_bulk.u(v_kp || 'dd' || i, 0.08, 4.5) * v_f;
        v_gp := seed_bulk.u(v_kp || 'gp' || i, 0.3, 8) * v_f;
        v_code := case when v_type = 'business_problem'
                       then seed_bulk.wpick(array['insufficient_evidence','invalid_format','other'], array[40,40,20], v_kp || 'rc' || i)
                       else seed_bulk.wpick(array['insufficient_evidence','missing_advisor_confirmation','duplicate_topic','invalid_format','other'],
                                            array[35,20,10,25,10], v_kp || 'rc' || i) end;
        select * into v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra
          from seed_bulk.add_round(v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra, 'rejected', v_cur,
                                   v_cur + seed_bulk.days(v_dl), v_owner,
                                   v_lect[1 + floor(seed_bulk.r(v_kp || 'rv' || i) * cardinality(v_lect))::integer], false, v_code, true,
                                   v_kp || 'nt' || i);
        v_cur := v_cur + seed_bulk.days(v_dl + v_gp);
      end loop;
      v_code := case when v_type = 'business_problem'
                     then seed_bulk.wpick(array['insufficient_evidence','invalid_format','other'], array[40,40,20], v_kp || 'rcl')
                     else seed_bulk.wpick(array['insufficient_evidence','missing_advisor_confirmation','duplicate_topic','invalid_format','other'],
                                          array[35,20,10,25,10], v_kp || 'rcl') end;
      select * into v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra
        from seed_bulk.add_round(v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra, v_final, v_cur,
                                 case v_final when 'pending' then null
                                              when 'expired' then v_cur + interval '7 days' + seed_bulk.days(seed_bulk.u(v_kp || 'lat', 0.001, 0.04))
                                              else v_cur + seed_bulk.days(seed_bulk.u(v_kp || 'ddl', 0.08, 4.5) * v_f) end,
                                 v_owner, v_lect[1 + floor(seed_bulk.r(v_kp || 'rvl') * cardinality(v_lect))::integer], false, v_code,
                                 seed_bulk.r(v_kp || 'alw') < 0.8, v_kp || 'ntl');
    else
      -- đã duyệt, sau đó: sửa bài và chờ duyệt lại (L-02) hoặc giảng viên gỡ duyệt (T-01)
      v_dl := seed_bulk.u(v_kp || 'ddl', 0.08, 4.5);
      select * into v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra
        from seed_bulk.add_round(v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra, 'approved', v_cur,
                                 v_cur + seed_bulk.days(v_dl), v_owner,
                                 v_lect[1 + floor(seed_bulk.r(v_kp || 'rvl') * cardinality(v_lect))::integer], false, null, true, v_kp);
      v_cur := v_cur + seed_bulk.days(v_dl);
      if v_final = 'rereview' then
        select * into v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra
          from seed_bulk.add_round(v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra, 'pending',
                                   v_now - seed_bulk.days(seed_bulk.u(v_kp || 'rr', 0.02, 6.5)), null, v_owner, null, false, null, true, v_kp);
      else
        v_staff_l := v_lect[1 + floor(seed_bulk.r(v_kp || 'stf') * cardinality(v_lect))::integer];
        v_cur := v_cur + (v_now - interval '2 hours' - v_cur) * seed_bulk.u(v_kp || 'ua', 0.2, 0.95);
        select * into v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra
          from seed_bulk.add_round(v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra, 'rejected', v_cur,
                                   v_cur + seed_bulk.days(seed_bulk.u(v_kp || 'uad', 0.001, 0.02)), v_staff_l, v_staff_l, true,
                                   seed_bulk.wpick(array['insufficient_evidence','other'], array[50,50], v_kp || 'urc'), true, v_kp);
      end if;
    end if;

    v_pub := null;
    for i in 1 .. cardinality(v_st) loop
      if v_st[i] = 'approved' then v_pub := v_dec[i]; exit; end if;
    end loop;
    v_hidden := null; v_deleted := null;
    if v_st[cardinality(v_st)] = 'approved' then
      v_x := seed_bulk.r(v_kp || 'hd');
      if v_x < 0.045 then v_hidden := v_pub + (v_now - v_pub) * seed_bulk.u(v_kp || 'hda', 0.2, 0.95);
      elsif v_x < 0.06 then v_deleted := v_pub + (v_now - v_pub) * seed_bulk.u(v_kp || 'dla', 0.2, 0.95); end if;
    end if;
    v_views := case when v_pub is null then 0
                    else least(50000, floor(extract(epoch from v_now - v_pub) / 86400
                                            * (0.3 + 25 * power(seed_bulk.r(v_kp || 'vw'), 3))))::bigint end;

    v_collab := null; v_fund := null; v_est := null; v_deadline := null; v_smin := null; v_smax := null;
    v_form := null; v_start := null; v_finish := null; v_adv := null; v_fac := null; v_links := null; v_papp := null;
    if v_type = 'business_problem' then
      v_collab := seed_bulk.wpick(array['research_funded','research_unfunded','internship','other'], array[25,25,35,15], v_kp || 'cb');
      v_fund := case when v_collab = 'research_funded'
                     then seed_bulk.wpick(array[10,20,30,50,80,100,150,200], array[10,20,20,20,10,10,5,5], v_kp || 'fd')::bigint * 1000000 end;
      v_est := case when seed_bulk.r(v_kp || 'es') < 0.6
                    then seed_bulk.wpick(array[30,45,60,90,120,180], array[10,20,25,25,15,5], v_kp || 'esd') end;
      v_deadline := (v_created at time zone 'Asia/Ho_Chi_Minh')::date + seed_bulk.ri(v_kp || 'dl', 21, 120);
      v_smin := seed_bulk.wpick(array[1,2,3,4], array[10,30,45,15], v_kp || 'sz');
      v_smax := v_smin + seed_bulk.ri(v_kp || 'szx', 0, 3);
    else
      v_form := case when v_type = 'project'
                     then seed_bulk.wpick(array['graduation_project','course_project','research_project','other'], array[30,45,20,5], v_kp || 'fm') end;
      v_start := (v_created at time zone 'Asia/Ho_Chi_Minh')::date - seed_bulk.ri(v_kp || 'sd', 30, 240);
      v_finish := case when seed_bulk.r(v_kp || 'fn') < 0.7
                       then (v_created at time zone 'Asia/Ho_Chi_Minh')::date - seed_bulk.ri(v_kp || 'fd', 0, 20) end;
      v_adv := case when seed_bulk.r(v_kp || 'adv') < case v_type when 'project' then 0.7 when 'paper' then 0.6 else 0.3 end
                    then v_lect[1 + floor(seed_bulk.r(v_kp || 'advk') * cardinality(v_lect))::integer] end;
      select faculty_id into v_fac from seed_bulk.person where id = rt.leader_id;
      v_links := '[]'::jsonb;
      if v_type <> 'paper' and seed_bulk.r(v_kp || 'gh') < 0.6 then
        v_links := v_links || jsonb_build_array(jsonb_build_object('type', 'github', 'label', 'GitHub',
                     'url', 'https://github.com/uit-connect-mock/' || app.slugify(rt.prefix) || '-' || n));
      end if;
      if v_type = 'product' and seed_bulk.r(v_kp || 'dm2') < 0.35 then
        v_links := v_links || jsonb_build_array(jsonb_build_object('type', 'demo', 'label', 'Demo', 'url', 'https://demo-' || n || '.example.com'));
      end if;
      v_papp := case when v_type = 'paper' then format('Kết quả có thể ứng dụng cho %s, giúp %s.', v_ctx[v_b], v_goal) end;
    end if;

    insert into seed_bulk.post values (
      n, seed_bulk.uid('post', n), v_type, v_dom, v_owner, v_ck, v_tk, v_title, v_summary, v_desc, v_created,
      v_st, v_sub, v_dec, v_by, v_rev, v_staff, v_rc, v_rn, v_ra, v_st[cardinality(v_st)], v_pub, v_hidden, v_deleted,
      greatest(v_created, (select max(x) from unnest(v_sub) x), (select max(x) from unnest(v_dec) x), v_hidden, v_deleted),
      v_views, v_collab, v_fund, v_est, v_deadline, v_smin, v_smax, v_form, v_start, v_finish, v_adv, v_fac, v_links, v_papp);
  end loop;

  -- ghi vào bảng thật (mã bài P000123 tăng theo thời điểm đăng)
  insert into public."Post" (id, post_type, title, summary, description, created_by, review_status, published_at, hidden_at,
                             deleted_at, view_count, created_at, updated_at)
  select id, post_type::public."PostType", title, summary, description, owner_id, review_status::public."PostReviewStatus",
         published_at, hidden_at, deleted_at, view_count, created_at, updated_at
    from seed_bulk.post order by created_at, n;

  insert into public."PostReview" (id, post_id, submission_no, submitted_by, submitted_at, expires_at, status, reviewer_id,
                                   decided_at, reason_option_id, reason_note, allow_resubmit, staff_initiated, created_at)
  select gen_random_uuid(), p.id, x.i, p.r_by[x.i], p.r_sub[x.i], p.r_sub[x.i] + interval '7 days',
         p.r_status[x.i]::public."PostReviewStatus", p.r_reviewer[x.i], p.r_dec[x.i], ro.id, p.r_note[x.i], p.r_allow[x.i],
         p.r_staff[x.i], p.r_sub[x.i]
    from seed_bulk.post p
    cross join lateral generate_subscripts(p.r_status, 1) as x(i)
    left join public."ReasonOption" ro on ro.reason_context = 'post_rejection' and ro.code = p.r_reason[x.i];

  insert into public."BusinessProblem" (id, company_id, collaboration_type, deadline_on, team_size_min, team_size_max,
                                        funding_amount_vnd, estimated_duration_days, solve_status)
  select p.id, c.id, p.collab::public."CollaborationType", p.deadline_on, p.size_min, p.size_max, p.funding, p.est_days, 'open'
    from seed_bulk.post p join seed_bulk.company c on c.k = p.company_k
   where p.post_type = 'business_problem';

  insert into public."PortfolioItem" (id, post_type, team_id, faculty_id, project_form, started_on, finished_on,
                                      paper_application, advisor_id, links)
  select p.id, p.post_type::public."PostType", t.id, p.faculty_id, p.project_form::public."ProjectForm", p.started_on,
         p.finished_on, p.paper_app, p.advisor_id, p.links
    from seed_bulk.post p join seed_bulk.team t on t.k = p.team_k
   where p.post_type <> 'business_problem';

  -- nhãn: lĩnh vực (thứ tự 0) + 2–5 công nghệ liên tiếp từ một vị trí ngẫu nhiên (không trùng)
  insert into public."PostTag" (post_id, tag_id, sort_order)
  select p.id, d.field_tag, 0 from seed_bulk.post p join seed_bulk.domain d on d.d = p.domain
  union all
  select p.id, d.tech_tags[1 + (z.o + i) % cardinality(d.tech_tags)], i + 1
    from seed_bulk.post p join seed_bulk.domain d on d.d = p.domain
    cross join lateral (select seed_bulk.ri('ptag:' || p.n, 0, 99) as o, seed_bulk.ri('ptagn:' || p.n, 2, 5) as c) z
    cross join lateral generate_series(0, z.c - 1) i;

  -- bài toán: yêu cầu, kết quả bàn giao, quyền lợi
  insert into public."PostContentItem" (id, post_id, content_kind, title, description, metric_value, sort_order)
  select gen_random_uuid(), p.id, 'requirement'::public."ContentItemKind", d.reqs[1 + (seed_bulk.ri('preq:' || p.n, 0, 99) + i) % cardinality(d.reqs)], null, null, i
    from seed_bulk.post p join seed_bulk.domain d on d.d = p.domain
    cross join lateral generate_series(0, seed_bulk.ri('preqn:' || p.n, 2, 4) - 1) i
   where p.post_type = 'business_problem'
  union all
  select gen_random_uuid(), p.id, 'deliverable', d.dels[1 + (seed_bulk.ri('pdel:' || p.n, 0, 99) + i) % cardinality(d.dels)], null, null, i
    from seed_bulk.post p join seed_bulk.domain d on d.d = p.domain
    cross join lateral generate_series(0, seed_bulk.ri('pdeln:' || p.n, 2, 3) - 1) i
   where p.post_type = 'business_problem'
  union all
  select gen_random_uuid(), p.id, 'benefit', b.title, b.descr, null, b.o
    from seed_bulk.post p
    cross join lateral (
      select 0 as o, 'Hỗ trợ kinh phí' as title,
             'Kinh phí ' || replace(to_char(p.funding, 'FM999,999,999,999'), ',', '.') || ' đ cho toàn bộ dự án, giải ngân theo mốc tiến độ.' as descr
       where p.collab = 'research_funded'
      union all select 1, 'Thực tập có hướng dẫn', 'Sinh viên được thực tập tại doanh nghiệp với người hướng dẫn riêng.'
       where p.collab = 'internship'
      union all select 2, 'Cơ hội tuyển dụng', 'Thành viên nổi bật được ưu tiên phỏng vấn sau khi hoàn thành.'
       where seed_bulk.r('pben1:' || p.n) < 0.6 or p.collab in ('research_unfunded', 'other')
      union all select 3, 'Dữ liệu thực tế', 'Được làm việc với dữ liệu và hệ thống thực tế của doanh nghiệp.'
       where seed_bulk.r('pben2:' || p.n) < 0.5
      union all select 4, 'Giấy chứng nhận', 'Doanh nghiệp cấp giấy chứng nhận tham gia dự án.'
       where seed_bulk.r('pben3:' || p.n) < 0.4) b
   where p.post_type = 'business_problem'
  union all
  -- sản phẩm / project: kết quả nổi bật (ô số liệu + dòng chữ tự do)
  select gen_random_uuid(), p.id, 'highlight', m.label, null, m.val, i
    from seed_bulk.post p
    cross join lateral generate_series(0, seed_bulk.ri('pmn:' || p.n, 1, 3) - 1) i
    cross join lateral (
      select (array['Độ chính xác','Người dùng thử nghiệm','Thời gian phản hồi','Giảm thời gian xử lý','F1-score','Tiết kiệm chi phí'])[1 + (z.o + i) % 6] as label,
             case (z.o + i) % 6
               when 0 then seed_bulk.ri('pmv:' || p.n || ':' || i, 85, 98) || '%'
               when 1 then seed_bulk.ri('pmv:' || p.n || ':' || i, 50, 2000) || '+'
               when 2 then seed_bulk.ri('pmv:' || p.n || ':' || i, 20, 400) || ' ms'
               when 3 then seed_bulk.ri('pmv:' || p.n || ':' || i, 15, 70) || '%'
               when 4 then '0.' || seed_bulk.ri('pmv:' || p.n || ':' || i, 75, 95)
               else seed_bulk.ri('pmv:' || p.n || ':' || i, 10, 40) || '%' end as val
        from (select seed_bulk.ri('pmo:' || p.n, 0, 5) as o) z) m
   where (p.post_type = 'product' and seed_bulk.r('pm:' || p.n) < 0.7) or (p.post_type = 'project' and seed_bulk.r('pm:' || p.n) < 0.3)
  union all
  select gen_random_uuid(), p.id, 'highlight', h.t[1 + (seed_bulk.ri('pho:' || p.n, 0, 99) + i) % cardinality(h.t)], null, null, 10 + i
    from seed_bulk.post p
    cross join (select seed_bulk.v('highlight_text') as t) h
    cross join lateral generate_series(0, seed_bulk.ri('phn:' || p.n, 1, 2) - 1) i
   where (p.post_type = 'product' and seed_bulk.r('ph:' || p.n) < 0.5) or (p.post_type = 'project' and seed_bulk.r('ph:' || p.n) < 0.3);
end $$;

-- ---------------------------------------------------------------- 10. KẾT NỐI
create table seed_bulk.conn (
  n integer primary key, id uuid not null unique, problem_n integer, problem_id uuid, item_id uuid, company_k integer not null,
  company_id uuid not null, company_owner uuid not null, company_name text not null, applicant_type text not null,
  team_k integer, team_id uuid, applicant_id uuid, direction text not null, requested_by uuid not null, receiver uuid not null,
  student_actor uuid not null, title text not null, party_name text not null, status text not null, phase text,
  created_at timestamptz not null, expires_at timestamptz not null, responded_at timestamptz, responded_by uuid,
  reason_ctx text, reason_code text, reason_note text, started_at timestamptz, proposal_approved_at timestamptz,
  expected_end_at timestamptz, ended_at timestamptz, ended_by uuid, revision_no integer not null default 0,
  revised_at timestamptz, deliverable_name text, outcome_summary text, is_showcase boolean not null default false,
  reminder_sent_at timestamptz, funding bigint, done_ms integer not null default 0, last_ms_at timestamptz,
  rating integer, team_rating integer, message text, context_goal text, technical_proposal text, resources_support text,
  spam_burst integer);
create index on seed_bulk.conn (problem_n);
create table seed_bulk.busy (profile_id uuid primary key);

-- Kết cục của một yêu cầu đã được chấp nhận lúc p_start (FLOW mục 7: proposal -> thực hiện -> bàn giao)
create function seed_bulk.outcome(
  p_key text, p_start timestamptz, p_est integer, p_actor uuid, p_owner uuid, p_nms integer,
  out o_status text, out o_phase text, out o_approved timestamptz, out o_ended timestamptz, out o_ended_by uuid,
  out o_rctx text, out o_rcode text, out o_done integer, out o_last timestamptz, out o_rating integer, out o_trating integer)
language plpgsql stable as $$
declare
  v_now timestamptz := now();
  v_el double precision := extract(epoch from now() - p_start) / 86400;
  v_x double precision := seed_bulk.r(p_key || 'out');
begin
  o_done := 0;
  if v_x < 0.05 then                                   -- doanh nghiệp từ chối proposal
    o_status := 'rejected'; o_phase := 'proposal_review';
    o_ended := p_start + seed_bulk.days(least(seed_bulk.u(p_key || 'pr', 1, 6), v_el * 0.6));
    o_ended_by := p_owner; o_rctx := 'connection_rejection';
    o_rcode := seed_bulk.wpick(array['misaligned_direction','resource_mismatch','other'], array[50,30,20], p_key || 'prc');
  elsif v_el > 14 and v_x < 0.15 then                  -- hủy giữa chừng (L-16: có biên bản)
    o_status := 'cancelled'; o_phase := 'execution';
    o_approved := p_start + seed_bulk.days(seed_bulk.u(p_key || 'ap', 2, 7));
    o_ended := least(o_approved + seed_bulk.days(seed_bulk.u(p_key || 'ce', 2, greatest(3, least(v_el - 8, p_est)))),
                     v_now - interval '1 hour');
    o_ended_by := case when seed_bulk.r(p_key || 'cb') < 0.6 then p_owner else p_actor end;
    o_rctx := 'connection_cancellation';
    o_rcode := seed_bulk.wpick(array['team_not_meeting_requirements','slow_progress','company_changed_priority','scope_disagreement','other'],
                               array[25,30,20,15,10], p_key || 'cc');
    o_done := least(p_nms - 1, floor(p_nms * extract(epoch from o_ended - o_approved) / (p_est * 86400.0))::integer);
    o_last := o_ended - interval '2 hours';
  elsif v_el >= p_est * 0.75 + 10 and v_x < 0.95 then  -- hoàn thành, doanh nghiệp đánh giá
    o_status := 'completed'; o_phase := 'closing';
    o_approved := p_start + seed_bulk.days(seed_bulk.u(p_key || 'ap', 2, 7));
    o_ended := least(greatest(p_start + seed_bulk.days(p_est * seed_bulk.u(p_key || 'du', 0.8, 1.25)), o_approved + interval '7 days'),
                     v_now - interval '2 hours');
    o_ended_by := p_owner; o_done := p_nms;
    o_last := o_ended - seed_bulk.days(seed_bulk.u(p_key || 'cl', 0.3, 3));
    o_rating := seed_bulk.wpick(array[5,4,3,2,1], array[50,35,10,4,1], p_key || 'rt');
    o_trating := case when seed_bulk.r(p_key || 'trv') < 0.4 then seed_bulk.wpick(array[5,4,3], array[60,30,10], p_key || 'trt') end;
  else                                                 -- đang triển khai
    o_status := 'in_progress';
    if v_el < 3 or (v_el < 10 and seed_bulk.r(p_key || 'ph') < 0.4) then
      o_phase := 'proposal_review';
    else
      o_phase := 'execution';
      o_approved := p_start + seed_bulk.days(least(seed_bulk.u(p_key || 'ap', 2, 7), v_el * 0.5));
      if v_el > p_est * 0.85 and seed_bulk.r(p_key || 'cl') < 0.45 then
        o_phase := 'closing'; o_done := p_nms;
        o_last := v_now - seed_bulk.days(least(seed_bulk.u(p_key || 'cla', 0.1, 4), extract(epoch from v_now - o_approved) / 86400 * 0.3));
      else
        o_done := least(p_nms - 1, greatest(0, floor(p_nms * extract(epoch from v_now - o_approved) / (p_est * 86400.0))::integer));
        o_last := v_now - interval '1 hour';
      end if;
    end if;
  end if;
end $$;

-- thành viên tham gia kết nối (thành viên nhóm lúc bắt đầu, hoặc sinh viên cá nhân)
create function seed_bulk.conn_members(p_team uuid, p_app uuid, p_start timestamptz) returns setof uuid
language sql stable as $$
  select m.profile_id from seed_bulk.member m
   where p_team is not null and m.team_id = p_team and m.joined_at is not null and m.joined_at <= p_start
     and (m.left_at is null or m.left_at > p_start)
  union
  select p_app where p_app is not null $$;

create function seed_bulk.gen_connections(cfg jsonb) returns void language plpgsql as $$
declare
  v_now timestamptz := now();
  v_teams integer[] := array(select k from seed_bulk.team where deleted_at is null order by k);
  v_nc integer := (select count(*) from seed_bulk.company);
  v_nms integer := (select count(*) from jsonb_array_elements_text(app.setting_json('default_milestones')));
  v_admin uuid := seed_bulk.uid('admin', 1);
  p record; rc record; rt record; ri record; ro record; c record;
  v_n integer := 0; v_kp text; v_qk text; v_k integer; v_lo timestamptz; v_hi timestamptz; v_times timestamptz[];
  v_win boolean; v_wstart timestamptz; v_used text[]; v_key text; v_tk integer; v_team_k integer; v_team_id uuid; v_app uuid;
  v_actor uuid; v_party text; v_dir text; v_req uuid; v_recv uuid; v_ttl integer; v_created timestamptz; v_exp timestamptz;
  v_item uuid; v_status text; v_phase text; v_resp timestamptz; v_resp_by uuid; v_rctx text; v_rcode text; v_start timestamptz;
  v_appr timestamptz; v_expect timestamptz; v_end timestamptz; v_end_by uuid; v_rev integer; v_rev_at timestamptz;
  v_done integer; v_last timestamptz; v_rating integer; v_trating integer; v_remind timestamptz; v_x double precision;
  v_est integer; v_title text; v_fund bigint; v_problem_n integer; v_problem_id uuid; v_ck integer; v_company_id uuid;
  v_owner uuid; v_cname text; v_prods integer[]; v_probs integer[]; v_ids uuid[]; v_burst integer; v_t0 timestamptz;
begin
  -- 10a. yêu cầu tới bài toán: 0–4 yêu cầu / bài; yêu cầu cuối có thể được chấp nhận (các yêu cầu trước bị từ chối / rút / hết hạn)
  for p in select x.*, co.k as ck, co.id as company_id, co.owner_id as company_owner, co.name as company_name
             from seed_bulk.post x join seed_bulk.company co on co.k = x.company_k
            where x.post_type = 'business_problem' and x.review_status = 'approved' and x.hidden_at is null and x.deleted_at is null
            order by x.n loop
    v_kp := 'cr:' || p.n || ':';
    v_k := seed_bulk.wpick(array[0,1,2,3,4], array[60,24,10,4,2], v_kp || 'k');
    continue when v_k = 0;
    v_lo := p.published_at + interval '1 hour';
    v_hi := least((p.deadline_on + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh', v_now - interval '10 minutes');
    continue when v_hi <= v_lo;
    v_times := array(select v_lo + (v_hi - v_lo) * seed_bulk.r(v_kp || 't' || q) from generate_series(1, v_k) q order by 1);
    v_win := seed_bulk.r(v_kp || 'win') < case when v_now - v_times[v_k] > interval '3 days' then 0.6 else 0.15 end;
    v_ttl := seed_bulk.wpick(array[3,7,14,30], array[10,50,25,15], v_kp || v_k || ':ttl');
    v_wstart := v_times[v_k] + seed_bulk.days(seed_bulk.u(v_kp || v_k || ':acc', 0.2, least(v_ttl - 0.05, 6)));
    if v_wstart > v_now - interval '1 hour' then v_win := false; end if;
    v_est := coalesce(p.est_days, 70);
    v_used := '{}';
    for q in 1 .. v_k loop
      v_qk := v_kp || q || ':';
      v_created := v_times[q];
      v_team_k := null; v_team_id := null; v_app := null;
      if seed_bulk.r(v_qk || 'ind') >= 0.2 then
        for a in 1 .. 3 loop
          v_tk := v_teams[1 + floor(seed_bulk.r(v_qk || 'tm' || a) * cardinality(v_teams))::integer];
          select * into rt from seed_bulk.team where k = v_tk;
          if rt.created_at < v_created - interval '1 day' then v_team_k := v_tk; exit; end if;
        end loop;
      end if;
      if v_team_k is null then
        v_app := seed_bulk.uid('student', seed_bulk.student_at(v_qk || 'who', v_created));
        v_key := 'i' || v_app; v_actor := v_app;
        select full_name into v_party from seed_bulk.person where id = v_app;
      else
        v_team_id := rt.id; v_key := 't' || v_team_k; v_actor := rt.leader_id; v_party := rt.name;
      end if;
      continue when v_key = any (v_used);
      v_used := array_append(v_used, v_key);
      v_dir := case when v_team_k is not null and seed_bulk.r(v_qk || 'dir') < 0.15 then 'company_to_team' else 'team_to_company' end;
      v_req := case when v_dir = 'team_to_company' then v_actor else p.company_owner end;
      v_recv := case when v_dir = 'team_to_company' then p.company_owner else v_actor end;
      v_ttl := seed_bulk.wpick(array[3,7,14,30], array[10,50,25,15], v_qk || 'ttl');
      v_exp := v_created + seed_bulk.days(v_ttl);
      v_item := null;
      if v_team_k is not null and v_dir = 'team_to_company' and seed_bulk.r(v_qk || 'it') < 0.25 then
        select x.id into v_item from seed_bulk.post x
         where x.team_k = v_team_k and x.post_type <> 'business_problem' and x.review_status = 'approved'
           and x.published_at < v_created and x.deleted_at is null
         order by x.n limit 1;
      end if;
      v_status := null; v_phase := null; v_resp := null; v_resp_by := null; v_rctx := null; v_rcode := null; v_start := null;
      v_appr := null; v_expect := null; v_end := null; v_end_by := null; v_rev := 0; v_rev_at := null; v_done := 0; v_last := null;
      v_rating := null; v_trating := null; v_remind := null;
      if v_win and q = v_k then
        v_start := v_wstart;
        select * into ro from seed_bulk.outcome(v_qk, v_start, v_est, v_actor, p.company_owner, v_nms);
        v_status := ro.o_status; v_phase := ro.o_phase; v_appr := ro.o_approved; v_end := ro.o_ended; v_end_by := ro.o_ended_by;
        v_rctx := ro.o_rctx; v_rcode := ro.o_rcode; v_done := ro.o_done; v_last := ro.o_last; v_rating := ro.o_rating;
        v_trating := ro.o_trating;
        v_resp := v_start; v_resp_by := v_recv; v_expect := v_start + seed_bulk.days(v_est);
        if v_status = 'in_progress' and v_expect < v_now then
          v_remind := greatest(v_expect + interval '1 hour', v_now - seed_bulk.days(seed_bulk.u(v_qk || 'rm', 0.3, 6.5)));
        end if;
      elsif v_win then
        -- bài toán đã chọn được đối tác khác
        v_x := seed_bulk.r(v_qk || 'nw');
        if v_x < 0.6 then
          v_status := 'rejected'; v_resp_by := v_recv; v_rctx := 'connection_rejection'; v_rcode := 'chose_other_partner';
          v_resp := least(greatest(v_created + interval '1 hour', v_wstart + seed_bulk.days(seed_bulk.u(v_qk || 'nwr', 0, 1))),
                          v_exp - interval '1 minute', v_now - interval '5 minutes');
        elsif v_x < 0.8 or v_exp > v_now then
          v_status := 'withdrawn'; v_end_by := v_req;
          v_end := v_created + (least(v_exp, v_now) - v_created) * seed_bulk.u(v_qk || 'wd', 0.05, 0.9);
        else
          v_status := 'expired';
        end if;
      elsif v_exp > v_now + interval '1 minute' then
        v_x := seed_bulk.r(v_qk || 'pd');
        if v_x < 0.75 then
          v_status := 'pending';
          if seed_bulk.r(v_qk || 'rv') < 0.15 then
            v_rev := 1; v_rev_at := v_created + (v_now - v_created) * seed_bulk.u(v_qk || 'rva', 0.1, 0.9);
          end if;
        elsif v_x < 0.9 then
          v_status := 'withdrawn'; v_end_by := v_req; v_end := v_created + (v_now - v_created) * seed_bulk.u(v_qk || 'wd', 0.05, 0.9);
        else
          v_status := 'rejected'; v_resp_by := v_recv; v_resp := v_created + (v_now - v_created) * seed_bulk.u(v_qk || 'rj', 0.05, 0.9);
        end if;
      else
        v_x := seed_bulk.r(v_qk || 'old');
        if v_x < 0.45 then
          v_status := 'rejected'; v_resp_by := v_recv; v_resp := v_created + (v_exp - v_created) * seed_bulk.u(v_qk || 'rj', 0.03, 0.9);
        elsif v_x < 0.6 then
          v_status := 'withdrawn'; v_end_by := v_req; v_end := v_created + (v_exp - v_created) * seed_bulk.u(v_qk || 'wd', 0.03, 0.9);
        else
          v_status := 'expired';
        end if;
      end if;
      if v_status = 'rejected' and v_rcode is null then
        v_rctx := 'connection_rejection';
        v_rcode := case when v_dir = 'team_to_company'
                        then seed_bulk.wpick(array['misaligned_direction','resource_mismatch','chose_other_partner','other'], array[35,30,20,15], v_qk || 'rc')
                        else seed_bulk.wpick(array['resource_mismatch','misaligned_direction','other'], array[60,25,15], v_qk || 'rc') end;
      end if;
      v_n := v_n + 1;
      insert into seed_bulk.conn (n, id, problem_n, problem_id, item_id, company_k, company_id, company_owner, company_name,
        applicant_type, team_k, team_id, applicant_id, direction, requested_by, receiver, student_actor, title, party_name,
        status, phase, created_at, expires_at, responded_at, responded_by, reason_ctx, reason_code, started_at,
        proposal_approved_at, expected_end_at, ended_at, ended_by, revision_no, revised_at, reminder_sent_at, funding,
        done_ms, last_ms_at, rating, team_rating)
      values (v_n, seed_bulk.uid('conn', v_n), p.n, p.id, v_item, p.ck, p.company_id, p.company_owner, p.company_name,
        case when v_team_k is null then 'individual' else 'team' end, v_team_k, v_team_id, v_app, v_dir, v_req, v_recv, v_actor,
        p.title, v_party, v_status, v_phase, v_created, v_exp, v_resp, v_resp_by, v_rctx, v_rcode, v_start, v_appr, v_expect,
        v_end, v_end_by, v_rev, v_rev_at, v_remind, p.funding, v_done, v_last, v_rating, v_trating);
    end loop;
  end loop;

  -- 10b. doanh nghiệp kết nối thẳng tới sản phẩm (L-15): luôn company_to_team, không có bài toán
  v_prods := array(select x.n from seed_bulk.post x join seed_bulk.team t on t.k = x.team_k
                    where x.post_type = 'product' and x.review_status = 'approved' and x.hidden_at is null
                      and x.deleted_at is null and t.deleted_at is null order by x.n);
  v_used := '{}';
  for pc in 1 .. coalesce((cfg ->> 'product_conns')::integer, 0) loop
    exit when cardinality(v_prods) = 0;
    v_qk := 'pc:' || pc || ':';
    select * into ri from seed_bulk.post where n = v_prods[1 + floor(seed_bulk.r(v_qk || 'it') * cardinality(v_prods))::integer];
    select * into rt from seed_bulk.team where k = ri.team_k;
    select * into rc from seed_bulk.company where k = 1 + floor(seed_bulk.r(v_qk || 'co') * v_nc)::integer;
    v_lo := greatest(ri.published_at, rc.created_at) + interval '1 hour';
    continue when v_lo > v_now - interval '2 hours';
    v_key := rc.k || ':' || ri.n;
    continue when v_key = any (v_used);
    v_used := array_append(v_used, v_key);
    v_created := v_lo + (v_now - interval '1 hour' - v_lo) * power(seed_bulk.r(v_qk || 't'), 0.7);
    v_ttl := seed_bulk.wpick(array[3,7,14,30], array[10,50,25,15], v_qk || 'ttl');
    v_exp := v_created + seed_bulk.days(v_ttl);
    v_status := null; v_phase := null; v_resp := null; v_resp_by := null; v_rctx := null; v_rcode := null; v_start := null;
    v_appr := null; v_expect := null; v_end := null; v_end_by := null; v_done := 0; v_last := null; v_rating := null;
    v_trating := null; v_remind := null;
    v_x := seed_bulk.r(v_qk || 'st');
    if v_exp > v_now + interval '1 minute' then
      if v_x < 0.8 then v_status := 'pending';
      elsif v_x < 0.9 then v_status := 'withdrawn'; v_end_by := rc.owner_id;
        v_end := v_created + (v_now - v_created) * seed_bulk.u(v_qk || 'wd', 0.05, 0.9);
      else v_status := 'rejected'; v_resp_by := rt.leader_id;
        v_resp := v_created + (v_now - v_created) * seed_bulk.u(v_qk || 'rj', 0.05, 0.9);
      end if;
    elsif v_x < 0.45 then
      v_start := v_created + seed_bulk.days(seed_bulk.u(v_qk || 'acc', 0.2, least(v_ttl - 0.05, 6)));
      if v_start > v_now - interval '1 hour' then v_status := 'expired'; v_start := null;
      else
        select * into ro from seed_bulk.outcome(v_qk, v_start, 70, rt.leader_id, rc.owner_id, v_nms);
        v_status := ro.o_status; v_phase := ro.o_phase; v_appr := ro.o_approved; v_end := ro.o_ended; v_end_by := ro.o_ended_by;
        v_rctx := ro.o_rctx; v_rcode := ro.o_rcode; v_done := ro.o_done; v_last := ro.o_last; v_rating := ro.o_rating;
        v_trating := ro.o_trating; v_resp := v_start; v_resp_by := rt.leader_id; v_expect := v_start + interval '70 days';
        if v_status = 'in_progress' and v_expect < v_now then
          v_remind := greatest(v_expect + interval '1 hour', v_now - seed_bulk.days(seed_bulk.u(v_qk || 'rm', 0.3, 6.5)));
        end if;
      end if;
    elsif v_x < 0.7 then
      v_status := 'rejected'; v_resp_by := rt.leader_id; v_resp := v_created + (v_exp - v_created) * seed_bulk.u(v_qk || 'rj', 0.03, 0.9);
    elsif v_x < 0.8 then
      v_status := 'withdrawn'; v_end_by := rc.owner_id; v_end := v_created + (v_exp - v_created) * seed_bulk.u(v_qk || 'wd', 0.03, 0.9);
    else
      v_status := 'expired';
    end if;
    if v_status = 'rejected' and v_rcode is null then
      v_rctx := 'connection_rejection';
      v_rcode := seed_bulk.wpick(array['resource_mismatch','misaligned_direction','other'], array[60,25,15], v_qk || 'rc');
    end if;
    v_n := v_n + 1;
    insert into seed_bulk.conn (n, id, item_id, company_k, company_id, company_owner, company_name, applicant_type, team_k, team_id,
      direction, requested_by, receiver, student_actor, title, party_name, status, phase, created_at, expires_at, responded_at,
      responded_by, reason_ctx, reason_code, started_at, proposal_approved_at, expected_end_at, ended_at, ended_by,
      reminder_sent_at, done_ms, last_ms_at, rating, team_rating)
    values (v_n, seed_bulk.uid('conn', v_n), ri.id, rc.k, rc.id, rc.owner_id, rc.name, 'team', rt.k, rt.id, 'company_to_team',
      rc.owner_id, rt.leader_id, rt.leader_id, ri.title, rt.name, v_status, v_phase, v_created, v_exp, v_resp, v_resp_by, v_rctx,
      v_rcode, v_start, v_appr, v_expect, v_end, v_end_by, v_remind, v_done, v_last, v_rating, v_trating);
  end loop;

  -- 10c. đợt gửi dồn dập (B-08): một trưởng nhóm gửi 5–6 yêu cầu trong vài phút. Đợt cuối nằm trong 2 ngày gần nhất
  --      để app.scan_connection_spam() tự lập báo cáo "open"; các đợt cũ đã được quản trị xử lý.
  v_burst := coalesce((cfg ->> 'spam_bursts')::integer, 0);
  for b in 1 .. v_burst loop
    v_kp := 'spam:' || b || ':';
    v_t0 := case when b = v_burst then v_now - seed_bulk.days(seed_bulk.u(v_kp || 't', 0.2, 1.2))
                 else v_now - seed_bulk.days(seed_bulk.u(v_kp || 't', 20, greatest(25, least((cfg ->> 'span_days')::double precision - 10, 400)))) end;
    v_team_k := null;
    for a in 1 .. 10 loop
      v_tk := v_teams[1 + floor(seed_bulk.r(v_kp || 'tm' || a) * cardinality(v_teams))::integer];
      select * into rt from seed_bulk.team where k = v_tk;
      if rt.created_at < v_t0 - interval '1 day' then v_team_k := v_tk; exit; end if;
    end loop;
    continue when v_team_k is null;
    v_probs := array(select x.n from seed_bulk.post x
                      where x.post_type = 'business_problem' and x.review_status = 'approved' and x.hidden_at is null
                        and x.deleted_at is null and x.published_at < v_t0 - interval '1 hour'
                        and (x.deadline_on + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh' > v_t0 + interval '1 hour'
                        and not exists (select 1 from seed_bulk.conn cc where cc.problem_n = x.n
                                         and (cc.started_at is not null or cc.team_k = v_team_k))
                      order by seed_bulk.r(v_kp || x.n) limit 6);
    continue when cardinality(v_probs) < 5;
    v_ids := '{}';
    for i in 1 .. cardinality(v_probs) loop
      select x.*, co.k as ck, co.id as company_id, co.owner_id as company_owner, co.name as company_name into p
        from seed_bulk.post x join seed_bulk.company co on co.k = x.company_k where x.n = v_probs[i];
      v_created := v_t0 + (i - 1) * interval '90 seconds';
      v_exp := v_created + interval '7 days';
      v_resp := null; v_resp_by := null; v_rctx := null; v_rcode := null;
      if b = v_burst then v_status := 'pending';
      elsif seed_bulk.r(v_kp || 'st' || i) < 0.7 then v_status := 'expired';
      else
        v_status := 'rejected'; v_resp_by := p.company_owner; v_rctx := 'connection_rejection'; v_rcode := 'misaligned_direction';
        v_resp := v_created + seed_bulk.days(seed_bulk.u(v_kp || 'rj' || i, 0.2, 5));
      end if;
      v_n := v_n + 1;
      v_ids := array_append(v_ids, seed_bulk.uid('conn', v_n));
      insert into seed_bulk.conn (n, id, problem_n, problem_id, company_k, company_id, company_owner, company_name, applicant_type,
        team_k, team_id, direction, requested_by, receiver, student_actor, title, party_name, status, created_at, expires_at,
        responded_at, responded_by, reason_ctx, reason_code, funding, spam_burst)
      values (v_n, seed_bulk.uid('conn', v_n), p.n, p.id, p.ck, p.company_id, p.company_owner, p.company_name, 'team', rt.k, rt.id,
        'team_to_company', rt.leader_id, p.company_owner, rt.leader_id, p.title, rt.name, v_status, v_created, v_exp, v_resp,
        v_resp_by, v_rctx, v_rcode, p.funding, b);
    end loop;
    if b < v_burst then
      insert into public."SpamReport" (sender_id, window_start, window_end, request_count, request_ids, status, handled_by,
                                       handled_at, note, created_at, updated_at)
      values (rt.leader_id, v_t0, v_t0 + (cardinality(v_ids) - 1) * interval '90 seconds', cardinality(v_ids), v_ids,
              case when b % 2 = 0 then 'dismissed' else 'confirmed' end::public."SpamReportStatus", v_admin,
              v_t0 + seed_bulk.days(seed_bulk.u(v_kp || 'h', 0.1, 2)),
              case when b % 2 = 0 then 'Nhóm gửi đề xuất cho nhiều bài toán cùng lĩnh vực, không phải spam.'
                   else 'Đã nhắc nhở trưởng nhóm về việc gửi đề xuất hàng loạt.' end,
              v_t0 + interval '5 minutes', v_t0 + seed_bulk.days(seed_bulk.u(v_kp || 'h', 0.1, 2)));
    end if;
  end loop;

  -- 10d. mỗi sinh viên chỉ tham gia 1 kết nối đang triển khai: kết nối bị trùng người -> bên nhận từ chối từ đầu
  for c in select n, team_id, applicant_id, started_at from seed_bulk.conn where status = 'in_progress' order by started_at, n loop
    if exists (select 1 from seed_bulk.conn_members(c.team_id, c.applicant_id, c.started_at) x
                 join seed_bulk.busy b on b.profile_id = x) then
      update seed_bulk.conn
         set status = 'rejected', phase = null, responded_at = started_at, responded_by = receiver, started_at = null,
             proposal_approved_at = null, expected_end_at = null, ended_at = null, ended_by = null, done_ms = 0,
             last_ms_at = null, reminder_sent_at = null, reason_ctx = 'connection_rejection', reason_code = 'resource_mismatch',
             reason_note = 'Thành viên của nhóm đang thực hiện một kết nối khác nên chưa thể nhận thêm.'
       where n = c.n;
    else
      insert into seed_bulk.busy select x from seed_bulk.conn_members(c.team_id, c.applicant_id, c.started_at) x on conflict do nothing;
    end if;
  end loop;

  -- 10e. nội dung còn lại
  update seed_bulk.conn x
     set reason_note = coalesce(x.reason_note, seed_bulk.pick(seed_bulk.v(case when x.reason_ctx = 'connection_cancellation' and x.reason_code = 'other'
                                                                             then 'cnote_cancel_other' else 'cnote_' || x.reason_code end), 'cn:' || x.n)),
         message = case when x.direction = 'company_to_team'
                        then format('%s quan tâm tới năng lực của %s và mong muốn hợp tác ở %s "%s".', x.company_name, x.party_name,
                                    case when x.problem_id is null then 'sản phẩm' else 'bài toán' end, x.title)
                        when seed_bulk.r('msg:' || x.n) < 0.7 then format('%s mong muốn được tham gia giải quyết bài toán "%s".', x.party_name, x.title) end,
         context_goal = case when x.direction = 'team_to_company'
                             then format('%s đã thực hiện các đồ án liên quan và muốn áp dụng kinh nghiệm vào bối cảnh thực tế của doanh nghiệp.', x.party_name) end,
         technical_proposal = case when x.direction = 'team_to_company'
                                   then 'Chia công việc thành 4 giai đoạn: khảo sát, xây dựng nguyên mẫu, thử nghiệm, bàn giao; báo cáo tiến độ hằng tuần.' end,
         resources_support = case when x.direction = 'team_to_company'
                                  then 'Cần doanh nghiệp cung cấp dữ liệu mẫu và một đầu mối kỹ thuật trao đổi hằng tuần.' end,
         deliverable_name = case when x.status = 'completed' and seed_bulk.r('dlv:' || x.n) < 0.85 then left('Bản bàn giao: ' || x.title, 200) end,
         outcome_summary = case when x.status = 'completed' and seed_bulk.r('dlv:' || x.n) < 0.85
                                then seed_bulk.pick(seed_bulk.v('outcome'), 'oc:' || x.n) end,
         is_showcase = x.status = 'completed' and x.rating = 5 and seed_bulk.r('sc:' || x.n) < 0.25,
         -- kết nối theo sản phẩm không giải ngân (L-15)
         funding = case when x.problem_id is null then null else x.funding end
   where true;
  update seed_bulk.conn x set reason_note = null where x.reason_code is null;

  insert into public."ConnectionRequest" (id, problem_id, applicant_type, team_id, applicant_id, item_id, direction, requested_by,
    message, context_goal, technical_proposal, resources_support, status, expires_at, responded_by, responded_at, reason_option_id,
    reason_note, started_at, expected_end_at, ended_at, deliverable_name, outcome_summary, is_showcase, reminder_sent_at,
    created_at, updated_at, company_id, phase, proposal_approved_at, revision_no, revised_at, ended_by)
  select x.id, x.problem_id, x.applicant_type::public."ApplicantType", x.team_id, x.applicant_id, x.item_id,
         x.direction::public."RequestDirection", x.requested_by, x.message, x.context_goal, x.technical_proposal, x.resources_support,
         x.status::public."ConnectionStatus", x.expires_at, x.responded_by, x.responded_at, rsn.id, x.reason_note, x.started_at,
         x.expected_end_at, x.ended_at, x.deliverable_name, x.outcome_summary, x.is_showcase, x.reminder_sent_at, x.created_at,
         greatest(x.created_at, x.responded_at, x.revised_at, x.proposal_approved_at,
                  case when x.done_ms > 0 then x.last_ms_at end, x.ended_at, x.reminder_sent_at),
         x.company_id, x.phase::public."ConnectionPhase", x.proposal_approved_at, x.revision_no, x.revised_at, x.ended_by
    from seed_bulk.conn x
    left join public."ReasonOption" rsn on rsn.reason_context::text = x.reason_ctx and rsn.code = x.reason_code
   order by x.created_at;

  -- người tham gia: thành viên lúc bắt đầu + đại diện doanh nghiệp + GVHD của sản phẩm giới thiệu
  insert into public."ConnectionParticipant" (connection_id, profile_id, participant_role, invited_by, notified_at)
  select x.id, m, 'member'::public."ParticipantRole", x.responded_by, x.started_at
    from seed_bulk.conn x cross join lateral seed_bulk.conn_members(x.team_id, x.applicant_id, x.started_at) m
   where x.started_at is not null
  union all
  select x.id, x.company_owner, 'company_rep', x.responded_by, x.started_at from seed_bulk.conn x where x.started_at is not null
  union all
  select x.id, i.advisor_id, 'advisor', x.responded_by, x.started_at
    from seed_bulk.conn x join seed_bulk.post i on i.id = x.item_id
   where x.started_at is not null and i.advisor_id is not null
  on conflict do nothing;

  -- mốc tiến độ (tạo khi proposal được duyệt; trưởng nhóm / sinh viên cá nhân báo cáo, doanh nghiệp ghi giải ngân)
  insert into public."ConnectionMilestone" (id, connection_id, seq, title, target_percent, status, completed_at, completed_by,
                                            disbursement_amount_vnd, created_at)
  select gen_random_uuid(), x.id, m.seq, 'Đạt ' || m.pct || '% tiến độ', m.pct,
         (case when m.seq <= x.done_ms then 'completed' else 'pending' end)::public."MilestoneStatus",
         case when m.seq <= x.done_ms then x.proposal_approved_at + (x.last_ms_at - x.proposal_approved_at) * (m.seq::double precision / x.done_ms) end,
         case when m.seq <= x.done_ms then x.student_actor end,
         case when m.seq <= x.done_ms and x.funding is not null then x.funding / v_nms end,
         x.proposal_approved_at
    from seed_bulk.conn x
    cross join lateral (select v::integer as pct, row_number() over (order by v::integer) as seq
                          from jsonb_array_elements_text(app.setting_json('default_milestones')) v) m
   where x.proposal_approved_at is not null;

  -- đánh giá sau khi hoàn thành (L-05: doanh nghiệp bắt buộc; nhóm tùy chọn)
  insert into public."ConnectionReview" (id, connection_id, reviewer_side, reviewer_id, rating, comment, is_public, is_featured, created_at)
  select gen_random_uuid(), x.id, 'company'::public."ReviewerSide", x.company_owner, x.rating,
         case when x.rating >= 4 then seed_bulk.pick(seed_bulk.v('review_good'), 'rvc:' || x.n)
              else seed_bulk.pick(seed_bulk.v('review_bad'), 'rvc:' || x.n) end,
         true, x.rating = 5 and seed_bulk.r('rvf:' || x.n) < 0.3, x.ended_at
    from seed_bulk.conn x where x.status = 'completed'
  union all
  select gen_random_uuid(), x.id, 'team', x.student_actor, x.team_rating, seed_bulk.pick(seed_bulk.v('review_team'), 'rvt:' || x.n),
         true, false, least(x.ended_at + seed_bulk.days(seed_bulk.u('rvta:' || x.n, 0.05, 3)), v_now - interval '1 minute')
    from seed_bulk.conn x where x.status = 'completed' and x.team_rating is not null;

  -- tệp đính kèm dạng liên kết ngoài (không cần Storage)
  insert into public."Attachment" (id, connection_id, attachment_kind, label, file_name, mime_type, size_bytes, external_url,
                                   is_public, uploaded_by, created_at)
  select gen_random_uuid(), x.id, 'proposal'::public."AttachmentKind", 'Đề cương / đề xuất', 'de-xuat-' || x.n || '.pdf', 'application/pdf',
         seed_bulk.ri('asz:' || x.n, 150000, 4000000), 'https://example.com/uit-connect/de-xuat-' || x.n || '.pdf', false,
         x.requested_by, x.created_at + interval '5 minutes'
    from seed_bulk.conn x where x.direction = 'team_to_company' and seed_bulk.r('att:' || x.n) < 0.4
  union all
  select gen_random_uuid(), x.id, 'termination_agreement', 'Biên bản dừng hợp tác', 'bien-ban-dung-' || x.n || '.pdf',
         'application/pdf', seed_bulk.ri('tsz:' || x.n, 80000, 900000), 'https://example.com/uit-connect/bien-ban-dung-' || x.n || '.pdf',
         false, x.ended_by, x.ended_at - interval '10 minutes'
    from seed_bulk.conn x where x.status = 'cancelled'
  union all
  select gen_random_uuid(), x.id, 'deliverable', 'Sản phẩm bàn giao', 'ban-giao-' || x.n || '.zip', 'application/zip',
         seed_bulk.ri('dsz:' || x.n, 1000000, 20000000), 'https://example.com/uit-connect/ban-giao-' || x.n || '.zip', false,
         x.student_actor, x.ended_at - seed_bulk.days(seed_bulk.u('dla:' || x.n, 0.2, 2))
    from seed_bulk.conn x where x.status = 'completed' and seed_bulk.r('dlvf:' || x.n) < 0.5;
end $$;

-- ---------------------------------------------------------------- 11. TÀI KHOẢN + HỒ SƠ
create function seed_bulk.write_accounts(cfg jsonb) returns void language plpgsql as $$
declare
  v_launch timestamptz := now() - seed_bulk.days((cfg ->> 'span_days')::double precision);
  v_pw text := extensions.crypt('12345678', extensions.gen_salt('bf', 10));
  v_terms text := coalesce(app.setting_json('terms_version') #>> '{}', '1.0');
  v_privacy text := coalesce(app.setting_json('privacy_version') #>> '{}', '1.0');
  v_nc integer := (select count(*) from seed_bulk.company);
  -- U-86: chỉ nhãn trong danh mục SKILL_GROUPS (seed_bulk.skill), theo nhóm thật của nhãn
  v_lang integer[] := array(select g.id from seed_bulk.skill s join public."Tag" g on g.id = s.tag_id
                             where g.tag_kind = 'programming_language' order by s.ord);
  v_skill integer[] := array(select g.id from seed_bulk.skill s join public."Tag" g on g.id = s.tag_id
                              where g.tag_kind = 'skill' order by s.ord);
  v_tech integer[] := array(select g.id from seed_bulk.skill s join public."Tag" g on g.id = s.tag_id
                             where g.tag_kind = 'technology' order by s.ord);
  v_fl integer[] := array(select id from public."Tag" where tag_kind = 'foreign_language' and is_active
                           order by name <> 'Tiếng Anh', id);
begin
  -- tài khoản sinh viên được tạo trước hoạt động đầu tiên (lập nhóm, được mời / vào nhóm, đăng bài, gửi yêu cầu)
  with act as (
    select x.id, min(x.t) as first_at
      from (select leader_id as id, created_at as t from seed_bulk.team
            union all select profile_id, coalesce(invited_at, joined_at) from seed_bulk.member
            union all select owner_id, created_at from seed_bulk.post
            union all select applicant_id, created_at from seed_bulk.conn where applicant_id is not null
            union all select requested_by, created_at from seed_bulk.conn) x
     where x.t is not null
     group by x.id)
  update seed_bulk.person p
     set created_at = least(p.created_at,
                            greatest(c.enroll_at, v_launch, a.first_at - seed_bulk.days(seed_bulk.u('acc:' || p.k, 0.05, 10))))
    from act a, seed_bulk.cohort c
   where p.kind = 'student' and a.id = p.id and c.yy = p.cohort_yy;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
                          raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token,
                          email_change_token_new, email_change)
  select '00000000-0000-0000-0000-000000000000', p.id, 'authenticated', 'authenticated', p.email, v_pw, p.created_at,
         '{"provider":"email","providers":["email"],"mock":true}'::jsonb,
         jsonb_build_object('full_name', p.full_name, 'role', p.kind), p.created_at, p.created_at, '', '', '', ''
    from seed_bulk.person p
   order by p.created_at;

  insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select seed_bulk.uid('identity/' || p.kind, p.k), p.id::text, p.id,
         jsonb_build_object('sub', p.id::text, 'email', p.email, 'email_verified', true, 'phone_verified', false),
         'email', null, p.created_at, p.created_at
    from seed_bulk.person p;

  insert into public."Profile" (id, role, full_name, headline, bio, faculty_id, major, cohort, student_code, academic_title,
                                contact_email, phone, github_url, portfolio_url, terms_version_accepted,
                                privacy_version_accepted, consented_at, created_at, updated_at)
  select p.id, p.kind::public."UserRole",
         case when p.kind = 'company' then 'Đại diện ' || p.full_name else p.full_name end,
         case p.kind when 'student' then 'Sinh viên ' || f.name || ' · K' || (2000 + p.cohort_yy)
                     when 'lecturer' then 'Giảng viên khoa ' || f.name
                     when 'admin' then 'Quản trị hệ thống UIT Connect' end,
         case p.kind
           when 'student' then case when seed_bulk.r('bio:' || p.k) < 0.7 then seed_bulk.pick(seed_bulk.v('student_bio'), 'bio:' || p.k) end
           when 'lecturer' then 'Giảng viên nghiên cứu về ' || seed_bulk.pick(seed_bulk.v('lecturer_topic'), 'lt:' || p.k || ':tp')
                                || '; hướng dẫn sinh viên thực hiện đồ án và nghiên cứu khoa học.' end,
         p.faculty_id,
         case when p.kind = 'student' then seed_bulk.pick(seed_bulk.v('major_' || p.faculty_code), 'mj:' || p.k) end,
         case when p.kind = 'student' then 'K' || (2000 + p.cohort_yy) end,
         case when p.kind = 'student' then split_part(p.email, '@', 1) end,
         case when p.kind = 'lecturer' then seed_bulk.wpick(array['ThS.','TS.','PGS.TS.'], array[45,45,10], 'lt:' || p.k || ':at') end,
         p.email,
         case when p.kind in ('student', 'lecturer') and seed_bulk.r('ph:' || p.kind || p.k) < 0.4 then seed_bulk.phone('ph:' || p.kind || p.k) end,
         case when p.kind = 'student' and seed_bulk.r('gh:' || p.k) < 0.3
              then 'https://github.com/uit-connect-mock/sv' || split_part(p.email, '@', 1) end,
         case when p.kind = 'student' and seed_bulk.r('pf:' || p.k) < 0.12
              then 'https://sv' || split_part(p.email, '@', 1) || '.example.com' end,
         v_terms, v_privacy, p.created_at, p.created_at, p.created_at
    from seed_bulk.person p
    left join public."Faculty" f on f.id = p.faculty_id
   order by p.created_at;

  -- kỹ năng sinh viên: 1–3 ngôn ngữ lập trình, 1–2 kỹ năng, 0–3 công nghệ, 55% có ngoại ngữ kèm trình độ
  insert into public."ProfileTag" (profile_id, tag_id, level_label, sort_order)
  select t.profile_id, t.tag_id, t.lvl, (row_number() over (partition by t.profile_id order by t.o) - 1)::smallint
    from (
      select p.id as profile_id, v_lang[1 + (seed_bulk.ri('ptl:' || p.k, 0, 999) + 3 * i) % cardinality(v_lang)] as tag_id,
             null::text as lvl, i as o
        from seed_bulk.person p cross join lateral generate_series(0, seed_bulk.ri('ptln:' || p.k, 1, 3) - 1) i
       where p.kind = 'student'
      union all
      select p.id, v_skill[1 + (seed_bulk.ri('pts:' || p.k, 0, 999) + i) % cardinality(v_skill)], null, 10 + i
        from seed_bulk.person p cross join lateral generate_series(0, seed_bulk.ri('ptsn:' || p.k, 1, 2) - 1) i
       where p.kind = 'student'
      union all
      select p.id, v_tech[1 + (seed_bulk.ri('ptt:' || p.k, 0, 999) + 7 * i) % cardinality(v_tech)], null, 20 + i
        from seed_bulk.person p cross join lateral generate_series(0, seed_bulk.ri('pttn:' || p.k, 0, 3) - 1) i
       where p.kind = 'student'
      union all
      select p.id, g.id,
             case g.name
               when 'Tiếng Anh' then seed_bulk.pick(array['IELTS 6.0','IELTS 6.5','IELTS 7.0','TOEIC 650','TOEIC 750','TOEIC 850'], 'ptfl:' || p.k)
               when 'Tiếng Nhật' then seed_bulk.pick(array['JLPT N3','JLPT N2'], 'ptfl:' || p.k)
               when 'Tiếng Hàn' then seed_bulk.pick(array['TOPIK 3','TOPIK 4'], 'ptfl:' || p.k)
               when 'Tiếng Trung' then seed_bulk.pick(array['HSK 3','HSK 4'], 'ptfl:' || p.k) end,
             30
        from seed_bulk.person p
        join public."Tag" g on g.id = v_fl[1 + floor(power(seed_bulk.r('ptf:' || p.k), 3) * cardinality(v_fl))::integer]
       where p.kind = 'student' and seed_bulk.r('ptfx:' || p.k) < 0.55) t
   where t.tag_id is not null
  on conflict do nothing;

  -- kinh nghiệm (30% sinh viên) và thành tích (15%)
  insert into public."ProfileExperience" (id, profile_id, activity_name, organization, description, started_on, ended_on, sort_order)
  select gen_random_uuid(), p.id, seed_bulk.pick(seed_bulk.v('experience'), 'pe:' || p.k || ':' || j),
         case when seed_bulk.r('peo:' || p.k || ':' || j) < 0.55
              then (select co.name from seed_bulk.company co where co.k = 1 + seed_bulk.ri('pec:' || p.k || ':' || j, 0, v_nc - 1))
              else 'Trường Đại học Công nghệ Thông tin' end,
         null, s.d0,
         case when seed_bulk.r('pee:' || p.k || ':' || j) < 0.5
              then least((s.d0 + make_interval(months => seed_bulk.ri('pem:' || p.k || ':' || j, 2, 8)))::date, current_date) end,
         j
    from seed_bulk.person p
    join seed_bulk.cohort c on c.yy = p.cohort_yy
    cross join lateral generate_series(0, seed_bulk.ri('pen:' || p.k, 1, 2) - 1) j
    cross join lateral (select date_trunc('month', (c.enroll_at + (now() - c.enroll_at) * seed_bulk.u('pes:' || p.k || ':' || j, 0.1, 0.9))
                                                   at time zone 'Asia/Ho_Chi_Minh')::date as d0) s
   where p.kind = 'student' and seed_bulk.r('pex:' || p.k) < 0.3;

  insert into public."ProfileAchievement" (id, profile_id, title, achieved_year, is_featured, sort_order, created_at)
  select gen_random_uuid(), p.id, seed_bulk.pick(seed_bulk.v('achievement'), 'pa:' || p.k || ':' || j),
         y.y0 + floor(seed_bulk.r('pay:' || p.k || ':' || j) * (extract(year from now())::integer - y.y0 + 1))::integer,
         false, j, p.created_at + (now() - p.created_at) * seed_bulk.u('pac:' || p.k || ':' || j, 0.05, 0.95)
    from seed_bulk.person p
    join seed_bulk.cohort c on c.yy = p.cohort_yy
    cross join lateral (select extract(year from c.enroll_at)::integer as y0) y
    cross join lateral generate_series(0, seed_bulk.ri('pan:' || p.k, 1, 2) - 1) j
   where p.kind = 'student' and seed_bulk.r('pax:' || p.k) < 0.15;
end $$;

-- ---------------------------------------------------------------- 12. DỮ LIỆU SUY RA
create function seed_bulk.finalize(cfg jsonb) returns void language plpgsql as $$
declare
  v_n integer := greatest(1, round(((cfg ->> 'problems')::integer + (cfg ->> 'items')::integer) * 0.006))::integer;
  v_teams integer[] := array(select k from seed_bulk.team where deleted_at is null order by k);
  v_nc integer := (select count(*) from seed_bulk.company);
begin
  -- trạng thái giải quyết của bài toán suy từ kết nối
  update public."BusinessProblem" bp set solve_status = case
      when exists (select 1 from public."ConnectionRequest" cr where cr.problem_id = bp.id and cr.status = 'in_progress') then 'in_progress'
      when exists (select 1 from public."ConnectionRequest" cr where cr.problem_id = bp.id and cr.status = 'completed') then 'solved'
      else 'open' end::public."SolveStatus"
   where bp.id in (select problem_id from seed_bulk.conn where problem_id is not null);

  -- B-10: bài chờ duyệt đã bị chủ bài xóa hẳn (chỉ còn nhật ký, không còn dòng Post)
  insert into public."PostDeletionLog" (id, owner_id, post_id, post_code, post_type, title, team_id, submitted_at, deleted_at)
  select gen_random_uuid(), o.owner_id, seed_bulk.uid('deleted-post', i), 'P' || lpad(nextval('public.post_code_seq')::text, 6, '0'),
         o.post_type::public."PostType",
         case when o.post_type = 'business_problem' then format(d.ptpl[z.tp], d.pa[(z.tp - 1) * 6 + z.ta], z.ctx)
              else seed_bulk.cap(format(d.itpl[z.tp], d.ia[(z.tp - 1) * 6 + z.ta], z.ctx)) end,
         o.team_id, greatest(o.created_at, w.at - seed_bulk.days(seed_bulk.u('dp:' || i || ':sub', 0.05, 5))), w.at
    from generate_series(1, v_n) i
    cross join lateral (select seed_bulk.r('dp:' || i || ':k') < 0.3 as is_problem,
                               1 + seed_bulk.ri('dp:' || i || ':tp', 0, 5) as tp, 1 + seed_bulk.ri('dp:' || i || ':ta', 0, 5) as ta,
                               seed_bulk.pick(seed_bulk.v('context'), 'dp:' || i || ':cx') as ctx) z
    cross join lateral (
      select co.owner_id, 'business_problem'::text as post_type, null::uuid as team_id, co.created_at, co.domains[1] as dom
        from seed_bulk.company co where z.is_problem and co.k = 1 + seed_bulk.ri('dp:' || i || ':co', 0, v_nc - 1)
      union all
      select t.leader_id, seed_bulk.wpick(array['project','product'], array[45,55], 'dp:' || i || ':ty'), t.id, t.created_at, t.domain
        from seed_bulk.team t where not z.is_problem and t.k = v_teams[1 + seed_bulk.ri('dp:' || i || ':tm', 0, cardinality(v_teams) - 1)]) o
    join seed_bulk.domain d on d.d = o.dom
    cross join lateral (select o.created_at + (now() - o.created_at) * seed_bulk.u('dp:' || i || ':at', 0.1, 0.98) as at) w;
end $$;

-- ---------------------------------------------------------------- 13. THÔNG BÁO
-- Sinh lại đúng các thông báo mà trigger / cron sẽ tạo (cùng tiêu đề, nội dung, khóa chống trùng) cho các sự kiện
-- trong notif_days ngày gần nhất. Thông báo cũ hơn coi như đã đọc và được dọn.
create table seed_bulk.ev (
  n integer not null, side text not null, type text not null, title text not null, body text, dedupe text, payload jsonb,
  actor uuid, at timestamptz not null);
create table seed_bulk.notif (
  recipient uuid not null, type text not null, title text not null, body text, conn uuid, post uuid, team uuid,
  dedupe text, payload jsonb, link text, at timestamptz not null);

-- người nhận của một phía kết nối (giống app.conn_side_recipients)
create function seed_bulk.side(p_n integer, p_side text) returns setof uuid language sql stable as $$
  select x.company_owner from seed_bulk.conn x where x.n = p_n and p_side = 'company'
  union
  select x.applicant_id from seed_bulk.conn x where x.n = p_n and p_side = 'student' and x.applicant_id is not null
  union
  select m.profile_id from seed_bulk.conn x join seed_bulk.member m on m.team_id = x.team_id and m.status = 'active'
   where x.n = p_n and p_side = 'student'
  union
  select cp.profile_id from seed_bulk.conn x join public."ConnectionParticipant" cp on cp.connection_id = x.id
   where x.n = p_n and p_side = 'student' and cp.participant_role in ('member', 'advisor') $$;

create function seed_bulk.gen_notifications(cfg jsonb) returns void language plpgsql as $$
declare
  v_now timestamptz := now();
  v_from timestamptz := now() - seed_bulk.days(coalesce((cfg ->> 'notif_days')::double precision, 120));
  v_days integer := app.setting_int('problem_deadline_reminder_days', 7);
begin
  -- 13a. duyệt bài: tác giả / trưởng nhóm nhận kết quả; mọi giảng viên nhận "gửi duyệt lại" (7 ngày gần nhất)
  insert into seed_bulk.notif (recipient, type, title, body, post, at)
  select p.owner_id,
         case r.status when 'approved' then 'review_approved' when 'rejected' then 'review_rejected' else 'review_expired' end,
         case r.status when 'approved' then 'Bài đăng đã được duyệt'
                       when 'rejected' then case when r.staff_initiated then 'Bài đăng bị gỡ duyệt' else 'Bài đăng bị từ chối' end
                       else 'Bài đăng quá hạn duyệt' end,
         case r.status when 'approved' then '"' || p.title || '" đã được giảng viên duyệt và hiển thị công khai.'
                       when 'rejected' then '"' || p.title || '": ' || coalesce(ro.label, '')
                                            || case when nullif(btrim(r.reason_note), '') is not null then ' — ' || r.reason_note else '' end
                       else '"' || p.title || '" chưa được duyệt trong thời hạn. Hãy gửi duyệt lại.' end,
         p.id, r.decided_at
    from public."PostReview" r
    join seed_bulk.post p on p.id = r.post_id
    left join public."ReasonOption" ro on ro.id = r.reason_option_id
   where r.status in ('approved', 'rejected', 'expired') and r.decided_at >= v_from;

  insert into seed_bulk.notif (recipient, type, title, body, post, dedupe, at)
  select l.id, 'review_resubmitted', 'Bài đăng gửi duyệt lại',
         '"' || p.title || '" vừa được gửi duyệt lại (lần ' || r.submission_no || ').', p.id,
         'resubmit_' || p.id || '_' || r.submission_no, r.submitted_at
    from public."PostReview" r
    join seed_bulk.post p on p.id = r.post_id
    cross join (select id from public."Profile" where role = 'lecturer' and is_active) l
   where r.submission_no > 1 and not r.staff_initiated and r.submitted_at >= greatest(v_from, v_now - interval '7 days');

  -- 13b. kết nối: sự kiện theo phía nhận, bỏ người thao tác (giống app.notify_conn_side)
  insert into seed_bulk.ev (n, side, type, title, body, dedupe, payload, actor, at)
  select x.n, case when x.direction = 'team_to_company' then 'company' else 'student' end, 'connection_received',
         case when x.direction = 'team_to_company' then 'Yêu cầu kết nối mới'
              when x.problem_id is null then 'Doanh nghiệp muốn kết nối với sản phẩm của nhóm'
              else 'Lời mời kết nối từ doanh nghiệp' end,
         case when x.direction = 'team_to_company' then x.party_name || ' gửi đề xuất cho bài toán "' || x.title || '".'
              else x.company_name || ' gửi yêu cầu kết nối tới "' || x.title || '".' end,
         null::text, null::jsonb, x.requested_by, x.created_at
    from seed_bulk.conn x where x.created_at >= v_from
  union all
  select x.n, case when x.direction = 'team_to_company' then 'company' else 'student' end, 'connection_updated',
         'Yêu cầu kết nối đã được cập nhật',
         case when x.direction = 'team_to_company' then x.party_name else x.company_name end
           || ' đã sửa và gửi lại yêu cầu "' || x.title || '".',
         'revision_' || x.id || '_' || x.revision_no, null, x.requested_by, x.revised_at
    from seed_bulk.conn x where x.revised_at >= v_from
  union all
  select x.n, case when x.direction = 'team_to_company' then 'student' else 'company' end, 'connection_accepted',
         'Yêu cầu kết nối được chấp nhận', '"' || x.title || '" chuyển sang giai đoạn Chờ phê duyệt proposal.',
         null, null, x.responded_by, x.started_at
    from seed_bulk.conn x where x.started_at >= v_from
  union all
  select x.n, case when x.phase is not null then 'student' when x.direction = 'team_to_company' then 'student' else 'company' end,
         case when x.phase is not null then 'connection_proposal_rejected' else 'connection_rejected' end,
         case when x.phase is not null then 'Proposal bị từ chối' else 'Yêu cầu kết nối bị từ chối' end,
         '"' || x.title || '": ' || ro.label || coalesce(' — ' || nullif(btrim(x.reason_note), ''), ''),
         null, null, coalesce(x.ended_by, x.responded_by), coalesce(x.ended_at, x.responded_at)
    from seed_bulk.conn x
    join public."ReasonOption" ro on ro.reason_context::text = x.reason_ctx and ro.code = x.reason_code
   where x.status = 'rejected' and coalesce(x.ended_at, x.responded_at) >= v_from
  union all
  select x.n, case when x.direction = 'team_to_company' then 'student' else 'company' end, 'connection_expired',
         'Yêu cầu kết nối đã hết hạn phản hồi', '"' || x.title || '"', null, null, null, x.expires_at + interval '5 minutes'
    from seed_bulk.conn x
   where x.status = 'expired' and x.expires_at >= v_from and x.expires_at + interval '5 minutes' <= v_now
  union all
  select x.n, case when x.direction = 'team_to_company' then 'company' else 'student' end, 'connection_withdrawn',
         'Yêu cầu kết nối đã được rút', 'Yêu cầu "' || x.title || '" đã được bên gửi rút lại.', null, null, x.ended_by, x.ended_at
    from seed_bulk.conn x where x.status = 'withdrawn' and x.ended_at >= v_from
  union all
  select x.n, s.side, 'connection_cancelled', 'Kết nối đã bị hủy', '"' || x.title || '": ' || ro.label, null, null, x.ended_by, x.ended_at
    from seed_bulk.conn x
    join public."ReasonOption" ro on ro.reason_context::text = x.reason_ctx and ro.code = x.reason_code
    cross join (values ('company'), ('student')) s(side)
   where x.status = 'cancelled' and x.ended_at >= v_from
  union all
  select x.n, 'student', 'connection_proposal_approved', 'Proposal đã được phê duyệt',
         'Bắt đầu giai đoạn Thực hiện cho "' || x.title || '".', null, null, x.company_owner, x.proposal_approved_at
    from seed_bulk.conn x where x.proposal_approved_at >= v_from
  union all
  select x.n, s.side, 'connection_progress', 'Cập nhật tiến độ', '"' || x.title || '" đã đạt ' || m.target_percent || '% tiến độ.',
         'milestone_' || x.id || '_' || m.target_percent, null, m.completed_by, m.completed_at
    from seed_bulk.conn x
    join public."ConnectionMilestone" m on m.connection_id = x.id and m.status = 'completed'
    cross join (values ('company'), ('student')) s(side)
   where m.completed_at >= v_from
  union all
  select x.n, 'company', 'connection_execution_done', 'Hoàn tất giai đoạn thực hiện',
         '"' || x.title || '" đã sẵn sàng bàn giao. Hãy xác nhận hoàn thành kết nối.', null, null, x.student_actor,
         x.last_ms_at + interval '30 minutes'
    from seed_bulk.conn x
   where x.phase = 'closing' and x.last_ms_at + interval '30 minutes' >= v_from
     and x.last_ms_at + interval '30 minutes' <= coalesce(x.ended_at, v_now)
  union all
  select x.n, 'student', 'connection_completed', 'Kết nối đã hoàn thành',
         x.company_name || ' xác nhận hoàn thành "' || x.title || '" và đánh giá ' || x.rating || '/5.',
         null, jsonb_build_object('rating', x.rating), x.company_owner, x.ended_at
    from seed_bulk.conn x where x.status = 'completed' and x.ended_at >= v_from
  union all
  select x.n, s.side, 'connection_overdue_reminder', 'Kết nối đã quá thời gian dự kiến', '"' || x.title || '"',
         null, null, null, x.reminder_sent_at
    from seed_bulk.conn x cross join (values ('company'), ('student')) s(side)
   where x.reminder_sent_at >= v_from;

  insert into seed_bulk.notif (recipient, type, title, body, conn, dedupe, payload, at)
  select r, e.type, e.title, e.body, x.id, e.dedupe, e.payload, e.at
    from seed_bulk.ev e
    join seed_bulk.conn x on x.n = e.n
    cross join lateral seed_bulk.side(e.n, e.side) r
   where r is distinct from e.actor;

  -- 13c. nhóm: lời mời, nhận lời mời, vào nhóm bằng mã
  insert into seed_bulk.notif (recipient, type, title, body, team, at)
  select m.profile_id, 'team_invitation_received', 'Lời mời vào nhóm ' || t.name, 'Bạn được mời tham gia nhóm ' || t.name, t.id, m.invited_at
    from seed_bulk.member m join seed_bulk.team t on t.k = m.team_k
   where m.invited_at >= v_from
  union all
  select m.invited_by, 'team_invitation_accepted', pr.full_name || ' đã nhận lời mời', pr.full_name || ' đã tham gia nhóm ' || t.name,
         t.id, m.joined_at
    from seed_bulk.member m join seed_bulk.team t on t.k = m.team_k join seed_bulk.person pr on pr.id = m.profile_id
   where m.invited_by is not null and m.joined_at >= v_from
  union all
  select t.leader_id, 'team_member_joined', pr.full_name || ' đã tham gia nhóm',
         pr.full_name || ' vào nhóm ' || t.name || ' bằng mã tham gia', t.id, m.joined_at
    from seed_bulk.member m join seed_bulk.team t on t.k = m.team_k join seed_bulk.person pr on pr.id = m.profile_id
   where m.invited_by is null and m.profile_id <> t.leader_id and m.joined_at >= v_from;

  -- 13d. bài toán sắp hết hạn nhận kết nối (cron 8:00 hằng ngày)
  insert into seed_bulk.notif (recipient, type, title, body, post, dedupe, at)
  select co.owner_id, 'problem_deadline_approaching', 'Bài toán sắp hết hạn nhận kết nối',
         '"' || p.title || '" còn ' || v_days || ' ngày nhận kết nối.', p.id, 'deadline_' || p.id || '_' || p.deadline_on, w.at
    from seed_bulk.post p
    join seed_bulk.company co on co.k = p.company_k
    join public."BusinessProblem" bp on bp.id = p.id
    cross join lateral (select ((p.deadline_on - v_days)::timestamp + interval '8 hours') at time zone 'Asia/Ho_Chi_Minh' as at) w
   where p.post_type = 'business_problem' and p.review_status = 'approved' and p.deleted_at is null and bp.solve_status = 'open'
     and w.at between greatest(v_from, p.published_at) and v_now;

  -- 13e. báo cáo spam cũ đã xử lý (đợt gần nhất do app.scan_connection_spam() tạo khi kết thúc nạp)
  insert into seed_bulk.notif (recipient, type, title, body, link, dedupe, at)
  select a.id, 'system', 'Yêu cầu kết nối có dấu hiệu spam',
         coalesce(pr.full_name, 'Một tài khoản') || ' gửi ' || s.request_count || ' yêu cầu kết nối trong khoảng '
         || to_char(s.window_start at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') || ' – '
         || to_char(s.window_end at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') || '.',
         '/review?tab=spam&highlight=' || s.id, 'spam_' || s.id, s.created_at
    from public."SpamReport" s
    join seed_bulk.person pr on pr.id = s.sender_id
    cross join (select id from public."Profile" where role = 'admin' and is_active) a
   where s.created_at >= v_from
  union all
  select s.sender_id, 'system', 'Cảnh báo gửi yêu cầu kết nối hàng loạt',
         'Bạn đã gửi ' || s.request_count || ' yêu cầu kết nối trong thời gian ngắn. Hãy chỉ gửi yêu cầu tới bài toán / sản phẩm phù hợp.'
         || case when nullif(btrim(s.note), '') is not null then ' Ghi chú: ' || btrim(s.note) else '' end,
         '/connections', 'spam_warning_' || s.id, s.handled_at
    from public."SpamReport" s
   where s.status = 'confirmed' and s.handled_at >= v_from;

  -- ghi bảng thật: thông báo cũ hơn 2 ngày phần lớn đã đọc; email đã gửi xong (không để hàng đợi outbox)
  insert into public."Notification" (recipient_id, type, title, body, link_path, connection_id, post_id, team_id, payload,
                                     dedupe_key, read_at, email_status, email_attempts, email_sent_at, created_at)
  select n.recipient, n.type::public."NotificationType", n.title, n.body,
         app.notification_link(n.type::public."NotificationType", n.conn, n.post, n.team, n.link),
         n.conn, n.post, n.team, coalesce(n.payload, '{}'::jsonb), n.dedupe,
         case when seed_bulk.r('nr:' || n.recipient || n.type || n.at) < case when n.at < v_now - interval '2 days' then 0.85 else 0.3 end
              then least(n.at + seed_bulk.days(seed_bulk.u('nra:' || n.recipient || n.type || n.at, 0.005, 2)), v_now) end,
         (case when n.type in ('team_invitation_accepted', 'team_member_joined', 'system') then 'not_required' else 'sent' end)::public."EmailStatus",
         case when n.type in ('team_invitation_accepted', 'team_member_joined', 'system') then 0 else 1 end,
         case when n.type not in ('team_invitation_accepted', 'team_member_joined', 'system') then least(n.at + interval '2 minutes', v_now) end,
         n.at
    from seed_bulk.notif n
   where n.recipient is not null and n.at <= v_now
   order by n.at
  on conflict do nothing;
end $$;

-- ---------------------------------------------------------------- 14. KIỂM TRA
-- Dữ liệu được ghi khi trigger và khóa ngoại tắt, nên kiểm tra lại toàn bộ khóa ngoại và các quy tắc do trigger giữ.
create function seed_bulk.verify() returns void language plpgsql as $$
declare
  c record; v_sql text; v_bad bigint;
  v_ms integer := (select count(*) from jsonb_array_elements_text(app.setting_json('default_milestones')));
begin
  for c in
    select con.conname, con.conrelid::regclass as tbl, con.confrelid::regclass as ref,
           array(select a.attname::text from unnest(con.conkey) with ordinality k(attnum, o)
                   join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k.attnum order by k.o) as cols,
           array(select a.attname::text from unnest(con.confkey) with ordinality k(attnum, o)
                   join pg_attribute a on a.attrelid = con.confrelid and a.attnum = k.attnum order by k.o) as rcols
      from pg_constraint con
      join pg_class cl on cl.oid = con.conrelid
      join pg_namespace ns on ns.oid = cl.relnamespace
     where con.contype = 'f' and ns.nspname in ('public', 'auth')
  loop
    v_sql := format('select count(*) from %s t where %s and not exists (select 1 from %s r where %s)',
                    c.tbl,
                    (select string_agg(format('t.%I is not null', x), ' and ') from unnest(c.cols) x),
                    c.ref,
                    (select string_agg(format('r.%I = t.%I', c.rcols[i], c.cols[i]), ' and ') from generate_subscripts(c.cols, 1) i));
    execute v_sql into v_bad;
    if v_bad > 0 then
      raise exception 'Dữ liệu mock vi phạm khóa ngoại % của bảng % (% dòng)', c.conname, c.tbl, v_bad;
    end if;
  end loop;

  if exists (select 1 from public."ProfileTag" x join public."Tag" g on g.id = x.tag_id
              where g.tag_kind not in ('skill', 'programming_language', 'technology', 'foreign_language')) then
    raise exception 'Dữ liệu mock: ProfileTag có nhãn sai nhóm'; end if;
  if exists (select 1 from public."CompanyTag" x join public."Tag" g on g.id = x.tag_id
              where g.tag_kind not in ('field', 'technology', 'solution', 'industry')) then
    raise exception 'Dữ liệu mock: CompanyTag có nhãn sai nhóm'; end if;
  if exists (select 1 from public."PostTag" x join public."Tag" g on g.id = x.tag_id
              where g.tag_kind not in ('field', 'skill', 'programming_language', 'technology')) then
    raise exception 'Dữ liệu mock: PostTag có nhãn sai nhóm'; end if;
  -- U-86: bài của bộ mock chỉ gắn lĩnh vực đang dùng và công nghệ trong danh mục SKILL_GROUPS
  if exists (select 1 from seed_bulk.post p join public."PostTag" x on x.post_id = p.id join public."Tag" g on g.id = x.tag_id
              where (g.tag_kind = 'field' and not g.is_active)
                 or (g.tag_kind <> 'field' and not exists (select 1 from seed_bulk.skill s where s.tag_id = g.id))) then
    raise exception 'Dữ liệu mock: bài đăng gắn lĩnh vực / công nghệ ngoài danh mục'; end if;

  if exists (select 1 from public."StudentTeam" t
              where t.deleted_at is null and not exists (
                    select 1 from public."TeamMember" m
                     where m.team_id = t.id and m.member_role = 'leader' and m.membership_status = 'active')) then
    raise exception 'Dữ liệu mock: có nhóm không có trưởng nhóm'; end if;
  if exists (select 1 from public."StudentTeam" t join public."TeamMember" m on m.team_id = t.id
              where t.deleted_at is not null and m.membership_status in ('active', 'invited')) then
    raise exception 'Dữ liệu mock: nhóm đã giải tán vẫn còn thành viên'; end if;

  if exists (select 1 from public."ConnectionParticipant" cp join public."ConnectionRequest" cr on cr.id = cp.connection_id
              where cr.status = 'in_progress' and cp.participant_role = 'member'
              group by cp.profile_id having count(*) > 1) then
    raise exception 'Dữ liệu mock: có sinh viên tham gia hơn một kết nối đang triển khai'; end if;
  if exists (select 1 from public."ConnectionRequest" cr
              where cr.status = 'completed' and not exists (
                    select 1 from public."ConnectionReview" v where v.connection_id = cr.id and v.reviewer_side = 'company')) then
    raise exception 'Dữ liệu mock: kết nối đã hoàn thành thiếu đánh giá của doanh nghiệp'; end if;
  if exists (select 1 from seed_bulk.conn x
              where x.proposal_approved_at is not null
                and (select count(*) from public."ConnectionMilestone" m where m.connection_id = x.id) <> v_ms) then
    raise exception 'Dữ liệu mock: kết nối thiếu mốc tiến độ'; end if;

  if exists (select 1 from public."Post" p
               join lateral (select r.status from public."PostReview" r where r.post_id = p.id
                              order by r.submission_no desc limit 1) l on true
              where l.status <> p.review_status) then
    raise exception 'Dữ liệu mock: trạng thái bài đăng khác lượt duyệt cuối'; end if;
  if exists (select 1 from public."Post" p where not exists (select 1 from public."PostReview" r where r.post_id = p.id)) then
    raise exception 'Dữ liệu mock: có bài đăng không có lượt duyệt'; end if;

  if exists (select 1 from public."Post" p join public."Profile" pr on pr.id = p.created_by where p.created_at < pr.created_at)
     or exists (select 1 from public."StudentTeam" t join public."Profile" pr on pr.id = t.created_by where t.created_at < pr.created_at)
     or exists (select 1 from public."ConnectionRequest" cr join public."Profile" pr on pr.id = cr.requested_by
                 where cr.created_at < pr.created_at) then
    raise exception 'Dữ liệu mock: có hoạt động xảy ra trước khi tài khoản được tạo'; end if;

  if exists (select 1 from public."ConnectionRequest" where status = 'pending' and expires_at <= now())
     or exists (select 1 from public."PostReview" where status = 'pending' and expires_at <= now())
     or exists (select 1 from public."TeamMember" where membership_status = 'invited' and expires_at <= now()) then
    raise exception 'Dữ liệu mock: có yêu cầu / lượt duyệt / lời mời đang chờ nhưng đã quá hạn'; end if;
  if exists (select 1 from public."Post" where created_at > now() or updated_at > now())
     or exists (select 1 from public."ConnectionRequest" where created_at > now() or updated_at > now())
     or exists (select 1 from public."Notification" where created_at > now()) then
    raise exception 'Dữ liệu mock: có mốc thời gian ở tương lai'; end if;
end $$;

-- ---------------------------------------------------------------- 15. CHẠY
create function seed_bulk.run(cfg jsonb) returns table (muc text, so_luong bigint) language plpgsql as $$
declare v_t timestamptz := clock_timestamp();
begin
  if current_setting('session_replication_role') <> 'replica' then
    raise exception 'Chạy seed_bulk.run() sau lệnh: set session_replication_role = replica';
  end if;
  if exists (select 1 from auth.users where coalesce(raw_app_meta_data ->> 'mock', '') <> 'true') then
    raise exception 'Database đã có tài khoản thật: chỉ nạp dữ liệu mock vào database local vừa reset';
  end if;
  if exists (select 1 from auth.users where email like '%uit-connect.test') then
    raise exception 'Bộ dữ liệu mock số lượng lớn đã được nạp. Reset database rồi nạp lại (xem docs/MOI-TRUONG.md mục 6)';
  end if;

  perform seed_bulk.prepare_tags();
  perform seed_bulk.gen_people(cfg);
  perform seed_bulk.gen_companies(cfg);
  raise notice '[mock] tài khoản, doanh nghiệp: %', clock_timestamp() - v_t;
  perform seed_bulk.gen_teams(cfg);
  raise notice '[mock] nhóm: %', clock_timestamp() - v_t;
  perform seed_bulk.gen_posts(cfg);
  raise notice '[mock] bài đăng: %', clock_timestamp() - v_t;
  perform seed_bulk.gen_connections(cfg);
  raise notice '[mock] kết nối: %', clock_timestamp() - v_t;
  perform seed_bulk.write_accounts(cfg);
  perform seed_bulk.finalize(cfg);
  perform seed_bulk.gen_notifications(cfg);
  raise notice '[mock] hồ sơ, thông báo: %', clock_timestamp() - v_t;
  -- U-07: tên chủ bài (doanh nghiệp / nhóm + thành viên / sinh viên) để tìm kiếm, vì trigger đang tắt
  perform app.refresh_post_owner(array(select id from public."Post"));
  raise notice '[mock] tên chủ bài để tìm kiếm: %', clock_timestamp() - v_t;
  perform app.scan_connection_spam();
  perform seed_bulk.verify();
  raise notice '[mock] kiểm tra xong: %', clock_timestamp() - v_t;

  return query
    select 'Tài khoản sinh thêm', (select count(*) from seed_bulk.person)
    union all select 'Sinh viên', (select count(*) from seed_bulk.person where kind = 'student')
    union all select 'Doanh nghiệp', (select count(*) from seed_bulk.company)
    union all select 'Nhóm', (select count(*) from seed_bulk.team)
    union all select 'Bài toán', (select count(*) from seed_bulk.post where post_type = 'business_problem')
    union all select 'Sản phẩm / dự án / bài báo', (select count(*) from seed_bulk.post where post_type <> 'business_problem')
    union all select 'Kết nối', (select count(*) from seed_bulk.conn)
    union all select 'Kết nối đang triển khai', (select count(*) from seed_bulk.conn where status = 'in_progress')
    union all select 'Kết nối đã hoàn thành', (select count(*) from seed_bulk.conn where status = 'completed')
    union all select 'Thông báo (toàn bộ database)', (select count(*) from public."Notification");
end $$;
