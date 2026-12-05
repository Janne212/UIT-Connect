/**
 * UCAI - tóm tắt mô tả bài toán / sản phẩm.
 *
 * POST /api/ai/summarize   body: { text: string, kind: 'problem' | 'product' }
 * Trả về chữ thuần, gửi dần từng phần (streaming) để giao diện hiện chữ chạy ra như Copilot.
 *
 * Cấu hình trong .env.local (xem .env.example). Dùng chuẩn "OpenAI-compatible chat completions",
 * nên đổi nhà cung cấp (Gemini, OpenAI, OpenRouter, Ollama...) chỉ cần đổi 3 biến:
 *   AI_BASE_URL, AI_API_KEY, AI_MODEL
 * Chưa cấu hình AI_API_KEY -> chạy chế độ giả lập (lấy câu đầu của mô tả).
 *
 * BACKEND: đây là API tạm để frontend chạy được. Hợp đồng API và những việc phải làm
 * trước khi chạy thật (kiểm tra đăng nhập, giới hạn số lần gọi, giữ khoá API) xem docs/UCAI-BACKEND.md.
 */

export const runtime = 'nodejs'

const MAX_INPUT = 6000

const SYSTEM_PROMPT = {
  problem:
    'Bạn là UCAI, trợ lý của nền tảng UIT Connect. Tóm tắt mô tả bài toán của doanh nghiệp thành 1 câu tiếng Việt, tối đa 160 ký tự, nêu rõ cần giải quyết điều gì. Không mở đầu bằng "Bài toán này", không dùng dấu ngoặc kép, không xuống dòng.',
  product:
    'Bạn là UCAI, trợ lý của nền tảng UIT Connect. Tóm tắt mô tả sản phẩm của nhóm sinh viên thành 1 câu tiếng Việt, tối đa 160 ký tự, nêu sản phẩm làm gì và điểm nổi bật. Không mở đầu bằng "Sản phẩm này", không dùng dấu ngoặc kép, không xuống dòng.',
}

/** Tóm tắt giả lập: câu đầu của mô tả, tối đa ~160 ký tự */
function localSummary(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim()
  const first = clean.split(/(?<=[.!?])\s/)[0] ?? clean
  return first.length > 160 ? first.slice(0, 157).trimEnd() + '…' : first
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

export async function POST(request: Request) {
  let body: { text?: unknown; kind?: unknown }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, { status: 400 })
  }
  const text = typeof body.text === 'string' ? body.text.slice(0, MAX_INPUT).trim() : ''
  const kind = body.kind === 'product' ? 'product' : 'problem'
  if (text.length < 20) {
    return Response.json({ error: 'Mô tả quá ngắn để tóm tắt (cần ít nhất 20 ký tự).' }, { status: 400 })
  }

  const headers = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  const apiKey = process.env.AI_API_KEY
  if (!apiKey) {
    return new Response(streamText(localSummary(text)), { headers: { ...headers, 'X-UCAI-Mode': 'mock' } })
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
        max_tokens: 200,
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
