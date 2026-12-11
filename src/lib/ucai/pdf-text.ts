/**
 * UCAI - rút chữ từ tệp PDF ngay trong trình duyệt (unpdf = bản PDF.js chạy không cần worker), rồi gửi chữ tới
 * /api/ai/summarize như mô tả. Tệp không rời máy người dùng, API giữ nguyên hợp đồng { text, kind }
 * (docs/NGHIEP-VU.md mục 18). unpdf chỉ được tải khi người dùng tóm tắt từ tệp (import động).
 * Tệp ảnh (JPG, PNG) và PDF bản scan không có lớp chữ: chưa đọc được (cần OCR, mục 18.5).
 */

/** Chỉ đọc chừng này trang đầu của mỗi tệp */
export const PDF_MAX_PAGES = 30
/** Tổng số ký tự gửi lên (server nhận tối đa 60.000, rút gọn còn 6.000 trước khi gửi mô hình) */
export const PDF_MAX_CHARS = 60_000

export const isPdf = (f: File) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')

/** Chữ của các tệp PDF, nối theo thứ tự tệp. Lỗi -> Error với câu tiếng Việt để hiện cho người dùng */
export async function readPdfText(files: File[], signal?: AbortSignal): Promise<string> {
  const { extractText, getDocumentProxy } = await import('unpdf')
  const parts: string[] = []
  let total = 0
  for (const file of files) {
    if (signal?.aborted || total >= PDF_MAX_CHARS) break
    let pdf: Awaited<ReturnType<typeof getDocumentProxy>>
    try {
      pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()), { verbosity: 0 })
    } catch (e) {
      throw new Error(
        (e as Error)?.name === 'PasswordException'
          ? `Tệp "${file.name}" có mật khẩu, UCAI không mở được.`
          : `Không đọc được tệp "${file.name}" (tệp PDF bị lỗi?).`,
      )
    }
    try {
      const pages = Array.from({ length: Math.min(pdf.numPages, PDF_MAX_PAGES) }, (_, i) => i + 1)
      const { text } = await extractText(pdf, { mergePages: true, pages })
      parts.push(text)
      total += text.length
    } finally {
      await pdf.loadingTask.destroy()
    }
  }
  const text = parts.join('\n\n').normalize('NFC').slice(0, PDF_MAX_CHARS)
  if (text.replace(/\s/g, '').length < 20) {
    throw new Error('Không tìm thấy chữ trong tệp PDF (có thể là bản scan). Hãy nhập mô tả để UCAI tóm tắt.')
  }
  return text
}
