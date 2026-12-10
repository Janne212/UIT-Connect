import type { PostgrestError } from '@supabase/supabase-js';
import type { ZodError } from 'zod';
import type { ActionState } from '@/types/backend';

// Đổi lỗi Postgres/PostgREST thành thông báo tiếng Việt; không để lộ nội dung lỗi nội bộ.
export function mapDbError(error: Pick<PostgrestError, 'code' | 'message'>): string {
  switch (error.code) {
    case '42501':
      // RPC của dự án tự viết thông báo tiếng Việt cho lỗi quyền; lỗi quyền mức bảng thì dùng câu chung
      return isOwnMessage(error.message) ? error.message : 'Bạn không có quyền thực hiện thao tác này';
    case '23505':
      return UNIQUE_MESSAGES.find(([name]) => error.message?.includes(name))?.[1] ?? 'Dữ liệu đã tồn tại';
    case '23514':
      // trigger của dự án raise 23514 kèm câu tiếng Việt (vd "Tác giả phải là thành viên đang hoạt động của nhóm")
      if (isOwnMessage(error.message)) return error.message;
      return CHECK_MESSAGES.find(([name]) => error.message?.includes(name))?.[1] ?? 'Dữ liệu chưa đạt yêu cầu của hệ thống';
    case '23503':
      return 'Dữ liệu liên quan không tồn tại';
    case '23502':
      return 'Thiếu thông tin bắt buộc';
    case 'P0002':
      return isOwnMessage(error.message) ? error.message : 'Không tìm thấy dữ liệu';
    case 'P0001':
      return error.message; // thông báo nghiệp vụ do chính các RPC của dự án viết bằng tiếng Việt
    case 'PGRST116':
      return 'Không tìm thấy dữ liệu';
    default:
      return 'Có lỗi xảy ra, vui lòng thử lại';
  }
}

// Tên ràng buộc UNIQUE (schema_v1_1_tables.sql + các migration giai đoạn 2) -> câu giải thích cho người dùng
const UNIQUE_MESSAGES: Array<[string, string]> = [
  ['uq_cr_one_active_per_problem', 'Bài toán đã có kết nối đang thực hiện'],
  ['uq_cr_one_pending_per_team', 'Nhóm đã có yêu cầu đang chờ phản hồi cho bài toán này'],
  ['uq_cr_one_pending_per_person', 'Sinh viên đã có yêu cầu đang chờ phản hồi cho bài toán này'],
  ['uq_cr_product_open', 'Doanh nghiệp đã có yêu cầu đang chờ hoặc kết nối đang triển khai với sản phẩm này'],
  ['uq_team_name_active', 'Tên nhóm đã tồn tại, vui lòng chọn tên khác'],
  ['uq_review_side', 'Bạn đã đánh giá kết nối này'],
  ['uq_postreview_one_pending', 'Bài đang chờ duyệt'],
  ['Company_owner_id', 'Tài khoản này đã có hồ sơ doanh nghiệp'],
  ['StudentTeam_join_code', 'Mã tham gia bị trùng, hãy tạo lại'],
  ['TeamMember_pkey', 'Sinh viên đã có trong danh sách của nhóm'],
  // C-06: mỗi thao tác (yêu cầu / đồng ý / từ chối) của một kết nối có một email
  ['uq_cm_kind', 'Email thông báo của thao tác này đã được lưu'],
];

// Tên ràng buộc CHECK (schema_v1_1_tables.sql + các migration giai đoạn 2) mà người dùng hay gặp
const CHECK_MESSAGES: Array<[string, string]> = [
  ['ck_cr_message', 'Thư ngỏ gửi sinh viên/nhóm cần tối thiểu 10 ký tự'],
  ['ck_cr_reason', 'Hãy chọn lý do và ghi chú lý do'],
  ['ck_cr_target', 'Yêu cầu kết nối phải gắn với một bài toán hoặc một sản phẩm'],
  ['ck_cr_product', 'Kết nối theo sản phẩm chỉ do doanh nghiệp gửi tới nhóm'],
  ['ck_review_reject', 'Từ chối bài cần chọn lý do và ghi chú'],
  ['ck_company_rep', 'Có thông tin người đại diện thì phải có tên người đại diện'],
  ['ck_team_size', 'Quy mô tối đa phải lớn hơn hoặc bằng quy mô tối thiểu'],
  ['ck_item_dates', 'Ngày kết thúc không được trước ngày bắt đầu'],
  ['ck_team_type', 'Loại nhóm tối đa 60 ký tự'],
  ['ck_content_metric', 'Chỉ kết quả nổi bật mới có ô số liệu'],
  ['ck_cr_team_info', 'Thông tin nhóm tối đa 5000 ký tự'],
  ['ck_cm_body', 'Nội dung email cần từ 10 đến 3000 ký tự'],
  ['ck_cm_recipients', 'Hãy chọn từ 1 đến 50 người nhận email'],
];

// Thông báo do RPC của dự án tự raise luôn có dấu tiếng Việt; lỗi hệ thống của Postgres thì không.
function isOwnMessage(message: string | undefined) {
  return !!message && /[À-ỹ]/.test(message) && !/permission denied/i.test(message);
}

export function dbErrorState(error: Pick<PostgrestError, 'code' | 'message'>): ActionState {
  return { error: mapDbError(error) };
}

// Gom lỗi Zod theo tên ô để form hiển thị sát ô nhập
export function zodErrorState(error: ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { error: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ', fieldErrors };
}
