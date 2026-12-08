-- =====================================================================================
-- UIT CONNECT — giai đoạn 2, bước 1: đổi tên / thêm giá trị enum (FLAW L-01, B-02, L-04, L-06, B-08)
-- Tách riêng một file vì PostgreSQL chỉ cho dùng giá trị enum MỚI sau khi giao dịch thêm nó đã commit
-- (Supabase CLI chạy mỗi file migration trong một giao dịch). Các migration sau dùng các giá trị này.
--
-- Đổi tên giá trị không đổi dữ liệu đã lưu (enum lưu theo OID): DEFAULT, CHECK, index một phần và view
-- tự hiện tên mới. Riêng thân hàm PL/pgSQL lưu dạng chữ nên được tạo lại ở 20261207000003.
-- =====================================================================================

-- L-01: frontend gọi trạng thái chờ duyệt là 'pending' -> đổi tên, không thêm giá trị trùng nghĩa
alter type public."PostReviewStatus" rename value 'pending_review' to 'pending';

-- B-02: nhóm thông báo "Nhóm" của frontend tên là 'group'
alter type public."NotificationCategory" rename value 'team' to 'group';

-- L-06: yêu cầu kết nối được sửa và gửi lại; L-04: proposal được duyệt / bị từ chối, hoàn tất giai đoạn thực hiện
alter type public."NotificationType" add value if not exists 'connection_updated';
alter type public."NotificationType" add value if not exists 'connection_proposal_approved';
alter type public."NotificationType" add value if not exists 'connection_proposal_rejected';
alter type public."NotificationType" add value if not exists 'connection_execution_done';

-- L-04: ba giai đoạn của kết nối đang triển khai (FLOW mục 7)
do $$ begin
  create type public."ConnectionPhase" as enum ('proposal_review', 'execution', 'closing');
exception when duplicate_object then null; end $$;

-- B-08: trạng thái xử lý báo cáo spam
do $$ begin
  create type public."SpamReportStatus" as enum ('open', 'dismissed', 'confirmed');
exception when duplicate_object then null; end $$;
