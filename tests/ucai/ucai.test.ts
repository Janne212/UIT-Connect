// Kiểm thử UCAI (docs/NGHIEP-VU.md mục 18, docs/TESTCASES.md B26): bộ tóm tắt trích câu, route /api/ai/summarize
// với một "mô hình giả" nói chuẩn OpenAI-compatible (không cần mạng, không cần khóa), và phần rút chữ PDF.
// Chạy: npm run test:ucai (chế độ dữ liệu mẫu: không kiểm tra phiên, phần quyền T-06 thử ở TC-AI-02 bằng tay).
import assert from 'node:assert/strict'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach, describe, test } from 'node:test'
import { condense, shorten, splitSentences, summarizeExtractive } from '@/lib/ucai/extractive'
import { readPdfText } from '@/lib/ucai/pdf-text'
import { GEMINI_BASE_URL, providerOptions } from '@/lib/ucai/provider'
import { POST } from '@/app/api/ai/summarize/route'

// chế độ dữ liệu mẫu: route không kiểm tra phiên (isSupabaseConfigured đọc biến lúc gọi)
for (const k of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY']) delete process.env[k]

const DESC = [
  'Công ty chúng tôi đang vận hành chuỗi 40 cửa hàng bán lẻ.',
  'Hiện tại việc dự báo nhu cầu nhập hàng vẫn làm thủ công bằng Excel, dẫn đến tồn kho cao ở một số mặt hàng.',
  'Chúng tôi cần một mô hình dự báo nhu cầu theo tuần cho từng cửa hàng, có giao diện để nhân viên kho điều chỉnh.',
  '• Dữ liệu bán hàng 3 năm',
  '• Tích hợp với hệ thống ERP hiện có',
].join('\n')

describe('Tóm tắt trích câu', () => {
  test('tách câu: nối dòng bị ngắt giữa câu (chữ của PDF), bỏ ký hiệu đầu dòng', () => {
    const s = splitSentences('MÔ TẢ BÀI TOÁN\nNgân hàng nhận hàng nghìn\ncuộc gọi mỗi ngày. Khách hỏi về vay vốn.\n• Ý một')
    assert.deepEqual(
      s.map((x) => x.text),
      ['MÔ TẢ BÀI TOÁN', 'Ngân hàng nhận hàng nghìn cuộc gọi mỗi ngày.', 'Khách hỏi về vay vốn.', 'Ý một'],
    )
    assert.equal(splitSentences('Chuỗi cửa hàng tại TP. Hồ Chí Minh. Cần dự báo.').length, 2)
  })

  test('chọn câu nêu nhu cầu, tối đa 160 ký tự', () => {
    const out = summarizeExtractive(DESC)
    assert.match(out, /^Chúng tôi cần một mô hình dự báo nhu cầu/)
    assert.ok(out.length <= 160)
  })

  test('rút câu dài: cắt ở dấu phẩy nếu giữ được quá nửa câu, không thì ở ranh giới từ', () => {
    const long = 'Xây dựng nền tảng quản lý kho thông minh cho chuỗi bán lẻ với khả năng dự báo nhu cầu theo tuần, ' +
      'tự động đề xuất đơn nhập hàng và cảnh báo hàng sắp hết hạn cho từng cửa hàng.'
    const cut = shorten(long, 120)
    assert.ok(cut.length <= 120)
    assert.ok(cut.endsWith('.'))
    const word = shorten('a'.repeat(50) + ' ' + 'b'.repeat(200), 100)
    assert.equal(word, 'a'.repeat(50) + '…')
  })

  test('rút gọn văn bản dài: không quá giới hạn, giữ thứ tự câu', () => {
    const sentences = Array.from({ length: 300 }, (_, i) => `Câu số ${i} nói về hệ thống quản lý kho hàng và dự báo nhu cầu.`)
    const out = condense(sentences.join(' '), 2000)
    assert.ok(out.length <= 2000)
    const nums = out.split('\n').map((l) => Number(l.match(/Câu số (\d+)/)?.[1]))
    assert.deepEqual(nums, [...nums].sort((a, b) => a - b))
    assert.equal(condense('ngắn', 100), 'ngắn')
  })
})

// ---------- route ----------
type Handler = (req: IncomingMessage, res: ServerResponse, body: string) => void
let server: Server
let handler: Handler
let seen: { auth?: string; body?: { model: string; messages: { role: string; content: string }[] } }

const sse = (res: ServerResponse, chunks: string[]) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' })
  for (const c of chunks) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`)
  res.end('data: [DONE]\n\n')
}

const call = async (text: string, kind = 'problem') => {
  const res = await POST(
    new Request('http://localhost/api/ai/summarize', { method: 'POST', body: JSON.stringify({ text, kind }) }),
  )
  return { status: res.status, mode: res.headers.get('X-UCAI-Mode'), body: await res.text() }
}

describe('POST /api/ai/summarize', () => {
  before(async () => {
    server = createServer((req, res) => {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        seen = { auth: req.headers.authorization, body: JSON.parse(body || '{}') }
        handler(req, res, body)
      })
    })
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  })
  after(() => server.close())
  beforeEach(() => {
    for (const k of ['AI_BASE_URL', 'AI_API_KEY', 'AI_MODEL', 'AI_TIMEOUT_MS']) delete process.env[k]
    seen = {}
  })
  const useFakeModel = (h: Handler) => {
    handler = h
    process.env.AI_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
    process.env.AI_MODEL = 'qwen2.5:3b'
  }

  test('TC-AI-01: dưới 20 ký tự -> 400 kèm câu tiếng Việt', async () => {
    const r = await call('quá ngắn')
    assert.equal(r.status, 400)
    assert.match(JSON.parse(r.body).error, /ít nhất 20 ký tự/)
  })

  test('TC-AI-05: chưa cấu hình mô hình -> tóm tắt trích câu, X-UCAI-Mode: local', async () => {
    const r = await call(DESC)
    assert.equal(r.status, 200)
    assert.equal(r.mode, 'local')
    assert.equal(r.body, summarizeExtractive(DESC))
  })

  test('TC-AI-10: mô hình tự chạy không cần khóa (Ollama), chữ trả về dần, bỏ phần <think>', async () => {
    useFakeModel((_req, res) => sse(res, ['<thi', 'nk>suy nghĩ…</th', 'ink>\n', 'Xây dựng mô hình ', 'dự báo\nnhu cầu.']))
    const r = await call(DESC)
    assert.equal(r.status, 200)
    assert.equal(r.mode, 'ai')
    assert.equal(r.body, 'Xây dựng mô hình dự báo nhu cầu.')
    assert.equal(seen.auth, undefined)
    assert.equal(seen.body?.model, 'qwen2.5:3b')
  })

  test('có AI_API_KEY thì gửi kèm khóa (gói miễn phí của dịch vụ đám mây)', async () => {
    useFakeModel((_req, res) => sse(res, ['Tóm tắt.']))
    process.env.AI_API_KEY = 'khoa-thu'
    const r = await call(DESC)
    assert.equal(r.mode, 'ai')
    assert.equal(seen.auth, 'Bearer khoa-thu')
  })

  test('TC-AI-04: văn bản dài được rút gọn còn tối đa 6000 ký tự trước khi gửi mô hình', async () => {
    useFakeModel((_req, res) => sse(res, ['ok']))
    const long = Array.from({ length: 400 }, (_, i) => `Đoạn ${i}: hệ thống quản lý kho cần dự báo nhu cầu nhập hàng.`).join(' ')
    assert.ok(long.length > 20_000)
    await call(long)
    const user = seen.body?.messages.find((m) => m.role === 'user')?.content ?? ''
    assert.ok(user.length > 0 && user.length <= 6000, `độ dài gửi mô hình: ${user.length}`)
  })

  test('TC-AI-06: mô hình quá tải (429) -> vẫn có tóm tắt, X-UCAI-Mode: fallback', async () => {
    useFakeModel((_req, res) => res.writeHead(429).end('rate limited'))
    const r = await call(DESC)
    assert.equal(r.status, 200)
    assert.equal(r.mode, 'fallback')
    assert.equal(r.body, summarizeExtractive(DESC))
  })

  test('TC-AI-06: mô hình chậm quá AI_TIMEOUT_MS -> fallback, không treo request', async () => {
    useFakeModel((_req, res) => setTimeout(() => sse(res, ['muộn']), 2000))
    process.env.AI_TIMEOUT_MS = '300'
    const started = Date.now()
    const res = await POST(
      new Request('http://localhost/api/ai/summarize', { method: 'POST', body: JSON.stringify({ text: DESC }) }),
    )
    assert.ok(Date.now() - started < 1500, 'trả lời ngay sau khi quá giờ, không đợi mô hình')
    assert.equal(res.headers.get('X-UCAI-Mode'), 'fallback')
    assert.equal(await res.text(), summarizeExtractive(DESC))
  })

  test('mô hình không trả chữ nào (chỉ "suy nghĩ") -> fallback', async () => {
    useFakeModel((_req, res) => sse(res, ['<think>chỉ nghĩ</think>', '\n']))
    const r = await call(DESC)
    assert.equal(r.mode, 'fallback')
    assert.equal(r.body, summarizeExtractive(DESC))
  })

  test('mô hình viết lan man thì dừng ở khoảng 320 ký tự', async () => {
    useFakeModel((_req, res) => sse(res, Array.from({ length: 100 }, () => 'lan man quá dài ')))
    const r = await call(DESC)
    assert.equal(r.mode, 'ai')
    assert.ok(r.body.length <= 340, `độ dài: ${r.body.length}`)
  })

  test('Gemini: giảm phần "suy nghĩ" (reasoning_effort minimal), nới max_tokens; nhà cung cấp khác không nhận tham số này', async () => {
    assert.deepEqual(providerOptions(GEMINI_BASE_URL), { max_tokens: 2048, reasoning_effort: 'minimal' })
    useFakeModel((_req, res) => sse(res, ['ok']))
    await call(DESC)
    const body = seen.body as unknown as Record<string, unknown>
    assert.equal(body.reasoning_effort, undefined)
    assert.equal(body.max_tokens, 300)
  })

  test('TC-AI-06: hết hạn mức Gemini (429 RESOURCE_EXHAUSTED dạng JSON) -> tóm tắt trích câu', async () => {
    useFakeModel((_req, res) =>
      res
        .writeHead(429, { 'Content-Type': 'application/json' })
        .end(JSON.stringify([{ error: { code: 429, message: 'Quota exceeded', status: 'RESOURCE_EXHAUSTED' } }])),
    )
    process.env.AI_API_KEY = 'khoa-gemini'
    const r = await call(DESC, 'product')
    assert.equal(r.status, 200)
    assert.equal(r.mode, 'fallback')
    assert.equal(r.body, summarizeExtractive(DESC))
  })

  test('mô hình báo lỗi giữa luồng trước khi có chữ (finish_reason SAFETY / lỗi trong luồng) -> fallback', async () => {
    useFakeModel((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'content_filter' }] })}

`)
      res.end(`data: ${JSON.stringify({ error: { code: 429, message: 'Resource exhausted' } })}

`)
    })
    const r = await call(DESC)
    assert.equal(r.mode, 'fallback')
  })

  test('luồng SSE xuống dòng kiểu \r\n (CRLF) vẫn đọc đúng', async () => {
    useFakeModel((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Dự báo ' } }] })}

`)
      res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: 'nhu cầu.' } }] })}

data: [DONE]

`)
    })
    const r = await call(DESC)
    assert.equal(r.mode, 'ai')
    assert.equal(r.body, 'Dự báo nhu cầu.')
  })

  test('U-54 proposal: trích câu lấy 2 câu (≤ 400 ký tự), mô hình được nhận prompt proposal và max_tokens lớn hơn', async () => {
    const local = await call(DESC, 'proposal')
    assert.equal(local.mode, 'local')
    assert.equal(local.body, summarizeExtractive(DESC, 400, 2))
    assert.ok(local.body.length <= 400)
    assert.ok(local.body.split(/(?<=\.)\s/).length >= 2, local.body)
    useFakeModel((_req, res) => sse(res, ['Nhóm đề xuất mô hình dự báo.']))
    await call(DESC, 'proposal')
    const body = seen.body as unknown as { max_tokens: number; messages: { role: string; content: string }[] }
    assert.match(body.messages[0].content, /proposal/)
    assert.equal(body.max_tokens, 600)
  })

  test('có AI_BASE_URL mà thiếu AI_MODEL -> 500 báo lỗi cấu hình', async () => {
    process.env.AI_BASE_URL = 'http://127.0.0.1:1/v1'
    const r = await call(DESC)
    assert.equal(r.status, 500)
    assert.match(JSON.parse(r.body).error, /AI_MODEL/)
  })
})

// ---------- rút chữ PDF (chạy được cả trong trình duyệt lẫn Node) ----------
/** Tạo một tệp PDF tối giản, mỗi phần tử của `pages` là các dòng chữ của một trang (không có dòng = trang trắng) */
function makePdf(pages: string[][]): File {
  const objs: string[] = []
  const add = (o: string) => objs.push(o) // số đối tượng = vị trí + 1
  add('<< /Type /Catalog /Pages 2 0 R >>')
  add('') // Pages, điền sau
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  const kids: number[] = []
  for (const lines of pages) {
    const ops = lines.map((l, i) => `BT /F1 12 Tf 50 ${750 - i * 20} Td (${l}) Tj ET`).join('\n')
    add(`<< /Length ${ops.length} >>\nstream\n${ops}\nendstream`)
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objs.length} 0 R >>`)
    kids.push(objs.length)
  }
  objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`
  let out = '%PDF-1.4\n'
  const offsets = objs.map((o, i) => {
    const at = out.length
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
    return at
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new File([out], 'mo-ta.pdf', { type: 'application/pdf' })
}

describe('Rút chữ PDF', () => {
  test('TC-AI-11: đọc chữ của mọi trang, nối các tệp', async () => {
    const a = makePdf([['Warehouse demand forecasting for 40 retail stores.'], ['Weekly forecast per store.']])
    const b = makePdf([['Integrate with the existing ERP system.']])
    const text = await readPdfText([a, b])
    assert.match(text, /Warehouse demand forecasting/)
    assert.match(text, /Weekly forecast per store/)
    assert.match(text, /existing ERP system/)
  })

  test('TC-AI-12: PDF không có lớp chữ (bản scan) -> báo lỗi tiếng Việt', async () => {
    await assert.rejects(readPdfText([makePdf([[]])]), /không tìm thấy chữ trong tệp PDF/i)
  })

  test('tệp không phải PDF -> báo không đọc được', async () => {
    const bad = new File(['day khong phai pdf'], 'hong.pdf', { type: 'application/pdf' })
    await assert.rejects(readPdfText([bad]), /Không đọc được tệp "hong.pdf"/)
  })
})
