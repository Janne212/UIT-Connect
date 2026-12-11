/**
 * UCAI - tóm tắt mô tả bài toán / sản phẩm; U-54: tóm tắt mô tả proposal ở form tạo kết nối (kind 'proposal', 2-3 câu).
 *
 * POST /api/ai/summarize   body: { text: string, kind: 'problem' | 'product' | 'proposal' }
 * Trả về chữ thuần, gửi dần từng phần (streaming) để giao diện hiện chữ chạy ra như Copilot.
 *
 * Cấu hình trong .env.local (xem .env.example). Dùng chuẩn "OpenAI-compatible chat completions",
 * nên đổi nhà cung cấp (Gemini, OpenAI, OpenRouter, Ollama...) chỉ cần đổi 3 biến:
 *   AI_BASE_URL, AI_API_KEY, AI_MODEL
 * Chưa cấu hình AI_API_KEY -> chạy chế độ giả lập (lấy câu đầu của mô tả).
 *
 * T-06: có cấu hình Supabase thì bắt buộc đăng nhập (sinh viên / doanh nghiệp), tối đa 20 lần / 10 phút mỗi người,
 * gọi nhà cung cấp AI tối đa 20 giây. Khoá API chỉ nằm ở server (AI_API_KEY, không có tiền tố NEXT_PUBLIC_).
 */
import { getCurrentProfile } from '@/lib/auth/session'
import { isSupabaseConfigured } from '@/lib/supabase/proxy'

export const runtime = 'nodejs'

const MAX_INPUT = 6000

const SYSTEM_PROMPT = {
  problem:
    'Bạn là UCAI, trợ lý của nền tảng UIT Connect. Tóm tắt mô tả bài toán của doanh nghiệp thành 1 câu tiếng Việt, tối đa 160 ký tự, nêu rõ cần giải quyết điều gì. Không mở đầu bằng "Bài toán này", không dùng dấu ngoặc kép, không xuống dòng.',
  product:
    'Bạn là UCAI, trợ lý của nền tảng UIT Connect. Tóm tắt mô tả sản phẩm của nhóm sinh viên thành 1 câu tiếng Việt, tối đa 160 ký tự, nêu sản phẩm làm gì và điểm nổi bật. Không mở đầu bằng "Sản phẩm này", không dùng dấu ngoặc kép, không xuống dòng.',
  proposal:
    'Bạn là UCAI, trợ lý của nền tảng UIT Connect. Tóm tắt mô tả proposal sinh viên gửi doanh nghiệp thành 2-3 câu tiếng Việt, tối đa 400 ký tự: hướng giải quyết, công nghệ dự kiến, kế hoạch và kết quả mong đợi. Giữ ngôi xưng của người viết, không bịa thêm thông tin, không dùng dấu ngoặc kép, không xuống dòng.',
}

/** Độ dài tối đa (ký tự) của bản tóm tắt theo loại */
const SUMMARY_MAX = { problem: 160, product: 160, proposal: 400 } as const

/** Tóm tắt giả lập: câu đầu của mô tả (proposal: hai câu đầu), cắt theo độ dài tối đa của loại */
function localSummary(text: string, kind: keyof typeof SUMMARY_MAX) {
  const clean = text.replace(/\s+/g, ' ').trim()
  const sentences = clean.split(/(?<=[.!?])\s/)
  const first = sentences.slice(0, kind === 'proposal' ? 2 : 1).join(' ') || clean
  const max = SUMMARY_MAX[kind]
  return first.length > max ? first.slice(0, max - 3).trimEnd() + '…' : first
}

const encoder = new TextEncoder()
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Gửi dần một chuỗi có sẵn (chế độ giả lập) */
function streamText(text: string, delayFirst = 700) {
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      await sleep(delayFirst) // giả "đang nghĩ"
      for (const word of text.split(/(\s+)/)) {
        controller.enqueue(encoder.encode(word))
        await sleep(28)
      }
      controller.close()
    },
  })
}

/** Đọc luồng SSE của API kiểu OpenAI, chỉ lấy phần chữ */
function relayOpenAIStream(upstream: ReadableStream<Uint8Array>) {
  const decoder = new TextDecoder()
  let buffer = ''
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstream.getReader()
      try {
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''
          for (const line of lines) {
            const data = line.replace(/^data:\s*/, '').trim()
            if (!data || data === '[DONE]' || !line.startsWith('data:')) continue
            try {
              const delta = JSON.parse(data)?.choices?.[0]?.delta?.content
              if (typeof delta === 'string' && delta)
                controller.enqueue(encoder.encode(delta.replace(/\n+/g, ' ')))
            } catch {
              /* bỏ qua dòng không phải JSON */
            }
          }
        }
      } finally {
        controller.close()
      }
    },
  })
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
  if (calls.size > 5000) for (const [k, v] of calls) if (!v.some((t) => now - t < RATE_WINDOW_MS)) calls.delete(k)
  return false
}

// T-06: có Supabase thì chỉ sinh viên / doanh nghiệp đang đăng nhập (người đăng bài) được gọi UCAI
async function checkCaller(): Promise<Response | null> {
  if (!isSupabaseConfigured()) return null
  const profile = await getCurrentProfile()
  if (!profile || !profile.is_active) return Response.json({ error: 'Hãy đăng nhập để dùng UCAI.' }, { status: 401 })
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
  const text = typeof body.text === 'string' ? body.text.slice(0, MAX_INPUT).trim() : ''
  const kind = body.kind === 'product' || body.kind === 'proposal' ? body.kind : 'problem'
  if (text.length < 20) {
    return Response.json({ error: 'Mô tả quá ngắn để tóm tắt (cần ít nhất 20 ký tự).' }, { status: 400 })
  }

  const headers = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  const apiKey = process.env.AI_API_KEY
  if (!apiKey) {
    return new Response(streamText(localSummary(text, kind)), { headers: { ...headers, 'X-UCAI-Mode': 'mock' } })
  }

  const baseUrl = (
    process.env.AI_BASE_URL ?? 'https://generativelanguage.googleapis.com/v1beta/openai/'
  ).replace(/\/?$/, '/')
  const model = process.env.AI_MODEL ?? ''
  if (!model) {
    return Response.json({ error: 'Chưa cấu hình AI_MODEL trong .env.local.' }, { status: 500 })
  }
  try {
    const upstream = await fetch(`${baseUrl}chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model,
        stream: true,
        temperature: 0.3,
        max_tokens: kind === 'proposal' ? 400 : 200,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT[kind] },
          { role: 'user', content: text },
        ],
      }),
    })
    if (!upstream.ok || !upstream.body) {
      const detail = await upstream.text().catch(() => '')
      console.error('[UCAI] Lỗi từ nhà cung cấp AI:', upstream.status, detail.slice(0, 300))
      return Response.json(
        {
          error:
            upstream.status === 429
              ? 'UCAI đang quá tải, thử lại sau ít phút.'
              : 'UCAI tạm thời không phản hồi.',
        },
        { status: upstream.status === 429 ? 429 : 502 },
      )
    }
    return new Response(relayOpenAIStream(upstream.body), { headers: { ...headers, 'X-UCAI-Mode': 'ai' } })
  } catch (e) {
    console.error('[UCAI] Không kết nối được nhà cung cấp AI:', e)
    return Response.json(
      { error: 'Không kết nối được UCAI. Kiểm tra mạng hoặc AI_BASE_URL.' },
      { status: 502 },
    )
  }
}
