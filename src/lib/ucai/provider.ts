/**
 * UCAI - tham số riêng theo nhà cung cấp mô hình (docs/NGHIEP-VU.md mục 18.3).
 *
 * Gemini 2.5 trở lên "suy nghĩ" trước khi trả lời; để mặc định thì phần suy nghĩ có thể dùng hết giới hạn token đầu ra
 * trước khi có chữ (trả rỗng -> luôn rơi về trích câu) hoặc cắt câu tóm tắt giữa chừng. Gemini 3 / 4 không tắt được
 * suy nghĩ, chỉ giảm về mức thấp nhất: `reasoning_effort: 'minimal'` (2.5: ngân sách 1.024 token), nên nới max_tokens.
 * Chỉ gửi cho Gemini: nhà cung cấp khác (Groq, Ollama…) có thể từ chối tham số này.
 */
export const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/'

export function providerOptions(
  baseUrl: string,
  kind: 'problem' | 'product' | 'proposal' = 'problem',
): { max_tokens: number; reasoning_effort?: 'minimal' } {
  if (baseUrl.includes('generativelanguage.googleapis.com'))
    return { max_tokens: 2048, reasoning_effort: 'minimal' }
  // proposal (U-54) dài tới 400 ký tự, cần nhiều token hơn câu tóm tắt 160 ký tự
  return { max_tokens: kind === 'proposal' ? 600 : 300 }
}
