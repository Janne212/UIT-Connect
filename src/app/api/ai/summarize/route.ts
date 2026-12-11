/**
 * UCAI - tóm tắt mô tả bài toán / sản phẩm, hoặc chữ rút từ tệp PDF đính kèm (trình duyệt rút chữ, xem
 * src/lib/ucai/pdf-text.ts). Xem docs/NGHIEP-VU.md mục 18.
 *
 * U-54: tóm tắt mô tả proposal ở form tạo kết nối (kind 'proposal', 2-3 câu, tối đa 400 ký tự).
 *
 * POST /api/ai/summarize   body: { text: string, kind: 'problem' | 'product' | 'proposal' }
 * Trả về chữ thuần, gửi dần từng phần (streaming) để giao diện hiện chữ chạy ra như Copilot.
 * Header X-UCAI-Mode: ai (mô hình viết) | local (chưa cấu hình mô hình) | fallback (mô hình lỗi, quá tải, quá giờ).
 *
 * Miễn phí hoàn toàn: mô hình gọi theo chuẩn "OpenAI-compatible chat completions" (biến AI_BASE_URL, AI_API_KEY,
 * AI_MODEL, AI_TIMEOUT_MS), nên dùng được
 *   - mô hình mã nguồn mở tự chạy (Ollama, llama.cpp, LM Studio): chỉ cần AI_BASE_URL + AI_MODEL, không cần khóa;
 *     mô hình tự fine-tune (docs/NGHIEP-VU.md mục 18.6) cũng chạy theo cách này;
 *   - gói miễn phí của dịch vụ đám mây (Gemini, Groq, OpenRouter...): cần AI_API_KEY.
 * Chưa cấu hình, hoặc mô hình lỗi -> tóm tắt trích câu ngay trên server (src/lib/ucai/extractive.ts), không tốn phí.
 *
 * T-06: có cấu hình Supabase thì bắt buộc đăng nhập (sinh viên / doanh nghiệp), tối đa 20 lần / 10 phút mỗi người.
 * Khóa API chỉ nằm ở server (AI_API_KEY, không có tiền tố NEXT_PUBLIC_).
 */
import { getCurrentProfile } from '@/lib/auth/session'
import { isSupabaseConfigured } from '@/lib/supabase/proxy'
import { condense, summarizeExtractive } from '@/lib/ucai/extractive'
import { GEMINI_BASE_URL, providerOptions } from '@/lib/ucai/provider'

export const runtime = 'nodejs'

/** Tối đa nhận vào (chữ rút từ tệp PDF có thể dài) */
const MAX_SOURCE = 60_000
/** Tối đa gửi mô hình; dài hơn thì giữ các câu tiêu biểu nhất (condense) thay vì cắt phần đầu */
const MAX_INPUT = 6000
/** Độ dài tối đa (ký tự) của bản tóm tắt theo loại; bản trích câu của proposal lấy 2 câu */
const SUMMARY_MAX = { problem: 160, product: 160, proposal: 400 } as const
const EXTRACT_SENTENCES = { problem: 1, product: 1, proposal: 2 } as const
type Kind = keyof typeof SUMMARY_MAX
/** Chặn mô hình nhỏ viết lan man: quá gấp đôi độ dài tối đa của loại thì dừng */
const outputHardMax = (kind: Kind) => SUMMARY_MAX[kind] * 2

const SYSTEM_PROMPT = {
  problem:
    'Bạn là UCAI, trợ lý của nền tảng UIT Connect. Tóm tắt mô tả bài toán của doanh nghiệp (có thể là chữ rút từ tệp đính kèm) thành 1 câu tiếng Việt, tối đa 160 ký tự, nêu rõ cần giải quyết điều gì. Không mở đầu bằng "Bài toán này", không dùng dấu ngoặc kép, không xuống dòng.',
  product:
    'Bạn là UCAI, trợ lý của nền tảng UIT Connect. Tóm tắt mô tả sản phẩm của nhóm sinh viên (có thể là chữ rút từ tệp đính kèm) thành 1 câu tiếng Việt, tối đa 160 ký tự, nêu sản phẩm làm gì và điểm nổi bật. Không mở đầu bằng "Sản phẩm này", không dùng dấu ngoặc kép, không xuống dòng.',
  proposal:
    'Bạn là UCAI, trợ lý của nền tảng UIT Connect. Tóm tắt mô tả proposal sinh viên gửi doanh nghiệp thành 2-3 câu tiếng Việt, tối đa 400 ký tự: hướng giải quyết, công nghệ dự kiến, kế hoạch và kết quả mong đợi. Giữ ngôi xưng của người viết, không bịa thêm thông tin, không dùng dấu ngoặc kép, không xuống dòng.',
}

const encoder = new TextEncoder()
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Gửi dần một chuỗi có sẵn (bản tóm tắt trích câu) */
function streamText(text: string, delayFirst = 700) {
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      await sleep(delayFirst) // để lớp "UCAI đang tóm tắt" kịp hiện
      for (const word of text.split(/(\s+)/)) {
        controller.enqueue(encoder.encode(word))
        await sleep(28)
      }
      controller.close()
    },
  })
}

/** Bỏ phần "suy nghĩ" <think>…</think> mà một số mô hình mở (Qwen3, DeepSeek-R1) in kèm câu trả lời */
function thinkFilter() {
  let inside = false
  let carry = '' // đuôi có thể là đầu của thẻ bị cắt giữa hai đoạn
  return (delta: string) => {
    let s = carry + delta
    let out = ''
    carry = ''
    while (s) {
      const tag = inside ? '</think>' : '<think>'
      const at = s.indexOf(tag)
      if (at >= 0) {
        if (!inside) out += s.slice(0, at)
        s = s.slice(at + tag.length)
        inside = !inside
        continue
      }
      let keep = 0
      for (let k = Math.min(tag.length - 1, s.length); k > 0; k--)
        if (tag.startsWith(s.slice(-k))) {
          keep = k
          break
        }
      if (!inside) out += s.slice(0, s.length - keep)
      carry = s.slice(s.length - keep)
      s = ''
    }
    return out
  }
}

/** Đọc luồng SSE của API kiểu OpenAI, chỉ lấy phần chữ của câu trả lời */
async function* textDeltas(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  const visible = thinkFilter()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (!data || data === '[DONE]') continue
        let delta: unknown
        try {
          delta = JSON.parse(data)?.choices?.[0]?.delta?.content
        } catch {
          continue // bỏ qua dòng không phải JSON
        }
        if (typeof delta !== 'string') continue
        const text = visible(delta).replace(/\s*\n+\s*/g, ' ')
        if (text) yield text
      }
    }
  } finally {
    reader.cancel().catch(() => {}) // người dùng hủy / đã đủ chữ: dừng luôn mô hình
  }
}

/** Gửi tiếp câu trả lời của mô hình, bắt đầu từ đoạn chữ đầu tiên đã đọc */
function relay(first: string, rest: AsyncGenerator<string>, hardMax: number) {
  let sent = first.length
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(first))
    },
    async pull(controller) {
      try {
        const next = await rest.next()
        if (next.done || sent >= hardMax) {
          await rest.return(undefined)
          controller.close()
          return
        }
        sent += next.value.length
        controller.enqueue(encoder.encode(next.value))
      } catch (e) {
        console.error('[UCAI] Luồng trả lời của mô hình bị ngắt:', e)
        controller.close()
      }
    },
    async cancel() {
      await rest.return(undefined)
    },
  })
}

/**
 * Cấu hình mô hình. Chưa có AI_BASE_URL lẫn AI_API_KEY -> null (tóm tắt trích câu).
 * AI_BASE_URL không kèm khóa = mô hình tự chạy (Ollama: http://127.0.0.1:11434/v1/).
 */
function aiConfig() {
  const baseUrl = process.env.AI_BASE_URL?.trim() ?? ''
  const apiKey = process.env.AI_API_KEY?.trim() ?? ''
  if (!baseUrl && !apiKey) return null
  return {
    baseUrl: (baseUrl || GEMINI_BASE_URL).replace(/\/?$/, '/'),
    apiKey,
    model: process.env.AI_MODEL?.trim() ?? '',
    timeoutMs: Number(process.env.AI_TIMEOUT_MS) || 20_000,
  }
}

// T-06: giới hạn số lần gọi theo người dùng (bộ nhớ của tiến trình server; đủ cho một máy chủ, nhiều máy chủ cần Redis)
const RATE_WINDOW_MS = 10 * 60_000
const RATE_MAX = 20
const calls = new Map<string, number[]>()
function overLimit(userId: string) {
  const now = Date.now()
  const recent = (calls.get(userId) ?? []).filter((t) => now - t < RATE_WINDOW_MS)
  if (recent.length >= RATE_MAX) {
    calls.set(userId, recent)
    return true
  }
  recent.push(now)
  calls.set(userId, recent)
  if (calls.size > 5000)
    for (const [k, v] of calls) if (!v.some((t) => now - t < RATE_WINDOW_MS)) calls.delete(k)
  return false
}

// T-06: có Supabase thì chỉ sinh viên / doanh nghiệp đang đăng nhập (người đăng bài) được gọi UCAI
async function checkCaller(): Promise<Response | null> {
  if (!isSupabaseConfigured()) return null
  const profile = await getCurrentProfile()
  if (!profile || !profile.is_active)
    return Response.json({ error: 'Hãy đăng nhập để dùng UCAI.' }, { status: 401 })
  if (profile.role !== 'student' && profile.role !== 'company')
    return Response.json({ error: 'UCAI chỉ dành cho người đăng bài.' }, { status: 403 })
  if (overLimit(profile.id))
    return Response.json({ error: 'Bạn đã dùng UCAI quá nhiều lần, thử lại sau ít phút.' }, { status: 429 })
  return null
}

export async function POST(request: Request) {
  const denied = await checkCaller()
  if (denied) return denied
  let body: { text?: unknown; kind?: unknown }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 })
  }
  const text = typeof body.text === 'string' ? body.text.slice(0, MAX_SOURCE).normalize('NFC').trim() : ''
  const kind: Kind = body.kind === 'product' || body.kind === 'proposal' ? body.kind : 'problem'
  if (text.length < 20) {
    return Response.json({ error: 'Mô tả quá ngắn để tóm tắt (cần ít nhất 20 ký tự).' }, { status: 400 })
  }

  const headers = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  const extractive = (mode: 'local' | 'fallback') =>
    new Response(
      streamText(
        summarizeExtractive(text, SUMMARY_MAX[kind], EXTRACT_SENTENCES[kind]) ||
          text.slice(0, SUMMARY_MAX[kind]),
      ),
      {
        headers: { ...headers, 'X-UCAI-Mode': mode },
      },
    )

  const ai = aiConfig()
  if (!ai) return extractive('local')
  if (!ai.model) {
    return Response.json({ error: 'Chưa cấu hình AI_MODEL trong .env.local.' }, { status: 500 })
  }
  try {
    const upstream = await fetch(`${ai.baseUrl}chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(ai.apiKey ? { Authorization: `Bearer ${ai.apiKey}` } : {}),
      },
      signal: AbortSignal.timeout(ai.timeoutMs),
      body: JSON.stringify({
        model: ai.model,
        stream: true,
        temperature: 0.3,
        ...providerOptions(ai.baseUrl, kind), // Gemini: giảm phần "suy nghĩ", nới max_tokens
        messages: [
          { role: 'system', content: SYSTEM_PROMPT[kind] },
          { role: 'user', content: condense(text, MAX_INPUT) },
        ],
      }),
    })
    if (!upstream.ok || !upstream.body) {
      const detail = await upstream.text().catch(() => '')
      console.error('[UCAI] Lỗi từ mô hình, dùng tóm tắt trích câu:', upstream.status, detail.slice(0, 300))
      return extractive('fallback')
    }
    // Đợi đoạn chữ đầu tiên rồi mới trả lời, để mô hình im lặng / chỉ "suy nghĩ" vẫn chuyển được sang trích câu
    const deltas = textDeltas(upstream.body)
    let first = await deltas.next()
    while (!first.done && !first.value.trim()) first = await deltas.next()
    if (first.done) {
      console.error('[UCAI] Mô hình không trả chữ nào, dùng tóm tắt trích câu.')
      return extractive('fallback')
    }
    return new Response(relay(first.value.trimStart(), deltas, outputHardMax(kind)), {
      headers: { ...headers, 'X-UCAI-Mode': 'ai' },
    })
  } catch (e) {
    console.error(
      '[UCAI] Không gọi được mô hình (mạng, AI_BASE_URL hoặc quá AI_TIMEOUT_MS), dùng tóm tắt trích câu:',
      e,
    )
    return extractive('fallback')
  }
}
