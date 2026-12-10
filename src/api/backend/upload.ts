import type { Attachment } from '@/types'
import { createClient } from '@/lib/supabase/client'
import { deletePostAction, discardConnectionAction, recordAttachmentAction } from '@/server/bridge/actions'
import { ApiError } from '../errors'

type Kind = 'post_file' | 'proposal' | 'deliverable' | 'termination_agreement' | 'handover_photo'

// Tên tệp an toàn cho đường dẫn Storage (giữ phần mở rộng)
function safeName(name: string) {
  const clean = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\w.-]+/g, '-')
    .replace(/-+/g, '-')
    .slice(-80)
  return clean || 'tep'
}

/**
 * Tải tệp thẳng từ trình duyệt lên Storage (CLAUDE.md mục 7: client trình duyệt chỉ dùng cho việc này), đường dẫn
 * {id bài đăng | id kết nối}/{uuid}-{tên tệp} (policy của bucket kiểm tra quyền theo thư mục đầu), rồi ghi bản ghi
 * Attachment qua Server Action. Tệp đã có sẵn trên server (không kèm File) thì bỏ qua.
 */
export async function uploadAttachments(
  target: 'post' | 'connection',
  targetId: string,
  files: Attachment[] | undefined,
  kind: Kind = target === 'post' ? 'post_file' : 'proposal',
) {
  const fresh = (files ?? []).filter((f) => f.file)
  if (!fresh.length) return
  const supabase = createClient()
  const bucket = target === 'post' ? 'post-attachments' : 'connection-attachments'
  for (const item of fresh) {
    const file = item.file!
    const path = `${targetId}/${crypto.randomUUID()}-${safeName(file.name)}`
    const up = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type || undefined, upsert: false })
    if (up.error) throw new ApiError(`Không tải được tệp “${file.name}” lên. Hãy kiểm tra dung lượng và định dạng tệp.`)
    const res = await recordAttachmentAction({
      target,
      targetId,
      kind,
      storagePath: path,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      isPublic: item.isPublic ?? true,
    })
    if (!res.ok) throw new ApiError(res.error)
  }
}

/**
 * Đính kèm tệp sau khi lưu bài (tệp cần id bài vì policy Storage kiểm tra quyền theo thư mục {post_id}/).
 * - Bài VỪA TẠO mà tải tệp lỗi: gỡ bài vừa tạo (bài đang chờ duyệt -> xóa hẳn cùng các tệp đã tải, giảng viên không
 *   thấy) để người dùng bấm gửi lại không sinh bài trùng.
 * - Bài đang SỬA: nội dung đã lưu, chỉ báo tệp chưa tải được.
 */
export async function attachToPost(postId: string, files: Attachment[] | undefined, isNew: boolean) {
  try {
    await uploadAttachments('post', postId, files)
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError('Không tải được tệp đính kèm lên.')
    if (!isNew) throw new ApiError(`${err.message} Nội dung bài đã được lưu.`, err.field)
    const undo = await deletePostAction(postId).catch(() => null)
    throw new ApiError(
      undo?.ok
        ? `${err.message} Bài chưa được đăng, vui lòng thử lại.`
        : `${err.message} Bài đã được tạo: hãy mở bài ở trang Quản lý bài đăng để đính kèm lại.`,
      err.field,
    )
  }
}

/**
 * UC1: hồ sơ proposal của yêu cầu kết nối VỪA TẠO (tệp cần id kết nối vì policy Storage kiểm tra thư mục
 * {connection_id}/). Tải lỗi thì gỡ hẳn yêu cầu vừa tạo (cùng email chờ gửi và thông báo của bên nhận, RPC
 * discard_connection_request) để người dùng gửi lại không bị trùng, giống attachToPost (S-04).
 */
export async function attachProposal(connectionId: string, files: Attachment[]) {
  try {
    await uploadAttachments('connection', connectionId, files, 'proposal')
  } catch (e) {
    const err = e instanceof ApiError ? e : new ApiError('Không tải được hồ sơ proposal lên.')
    const undo = await discardConnectionAction(connectionId).catch(() => null)
    throw new ApiError(
      undo?.ok
        ? `${err.message} Yêu cầu kết nối chưa được gửi, vui lòng thử lại.`
        : `${err.message} Yêu cầu kết nối đã được tạo: hãy mở trang Tiến trình kết nối để kiểm tra.`,
      'proposal',
    )
  }
}
