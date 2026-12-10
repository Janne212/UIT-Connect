// Kết quả trả về trình duyệt của lớp nối (đọc lẫn ghi). Server Action không ném lỗi ra trình duyệt: ở chế độ production
// Next.js giấu nội dung lỗi, nên lỗi nghiệp vụ trả về dạng { ok: false, error } (câu tiếng Việt), src/api tự đổi thành ApiError.
export type BridgeResult<T> = { ok: true; data: T } | { ok: false; error: string; field?: string }

// Map tên ô của schema backend -> tên ô của form frontend (để lỗi hiện đúng chỗ)
export const FIELD_ALIAS: Record<string, string> = {
  full_name: 'name',
  contact_email: 'email',
  deadline_on: 'deadline',
  collaboration_type: 'collaboration',
  team_size_min: 'teamSize',
  team_size_max: 'teamSize',
  team_id: 'groupId',
  post_type: 'kind',
  'tag_names.fields': 'field',
  'tag_names.techs': 'skills',
  recipientIds: 'recipients',
  // L-28: ô bắt buộc của form đăng bài
  highlights: 'highlightsText',
  benefits: 'benefitsText',
  deliverables: 'expectedText',
}
