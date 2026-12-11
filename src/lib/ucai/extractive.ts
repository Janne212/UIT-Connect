/**
 * UCAI - tóm tắt trích câu (extractive): chạy ngay trong Node, không gọi mô hình, không cần khóa, không tốn phí.
 * Dùng khi chưa cấu hình mô hình AI, khi mô hình lỗi / quá tải / quá giờ (dự phòng), và để rút gọn văn bản dài
 * (chữ của tệp PDF) trước khi gửi mô hình (`condense`). Xem docs/NGHIEP-VU.md mục 18.
 *
 * Cách chấm câu: vector TF-IDF theo âm tiết và cặp âm tiết liền nhau (tiếng Việt viết rời từng âm tiết, "hệ thống",
 * "quản lý" là cặp) -> độ giống (cosine) với vector của cả văn bản + ưu tiên câu đứng đầu (câu đầu thường nêu mục
 * đích) -> phạt câu quá ngắn, quá dài, tiêu đề viết hoa.
 */

const STOPWORDS = new Set(
  (
    'và của là các những cho với được có trong một này để từ theo đã sẽ không khi cũng như thì ra vào tại về đến ' +
    'rất hoặc nên nhưng mà lại bị do bởi chúng tôi ta họ nó đó đây sự việc cần nhiều hơn đang vẫn còn chỉ mỗi ' +
    'nào gì ai nếu vì trên dưới sau trước giữa qua cùng điều cách thể phải làm hay thế bao gồm nhằm giúp'
  ).split(' '),
)

/** Câu nêu mục đích / nhu cầu ("cần", "mục tiêu", "giúp"…): hợp làm câu tóm tắt hơn câu kể bối cảnh */
const GOAL = /(?<!\p{L})(cần|mục tiêu|mục đích|xây dựng|phát triển|giúp|cho phép|hỗ trợ)(?!\p{L})/iu

/** Hết câu: dấu chấm / hỏi / than rồi chữ hoa hoặc số; không tách sau chữ viết tắt hay gặp (TP. Hồ Chí Minh, ThS. An) */
const SENTENCE_END =
  /(?<=[.!?…])(?<!(?:^|[\s(])(?:TP|Tp|Q|P|TS|ThS|PGS|GS|KS|BS|CN|Mr|Ms|Dr|vd|VD|v\.v)\.)\s+(?=[\p{Lu}\d"“(])/u

/** Ký hiệu đầu dòng (•, -, 1., a)…) */
const BULLET = /^(?:[•●▪◦‣·*+\-–—>]+|\(?(?:\d{1,2}|[a-zđ])[.)])\s*/iu

export interface Sentence {
  text: string
  /** Thứ tự trong văn bản */
  index: number
}

/**
 * Tách câu. Dòng mới là ranh giới câu khi dòng trước kết thúc bằng dấu câu hoặc dòng sau bắt đầu bằng chữ hoa,
 * số, ký hiệu đầu dòng; còn lại là câu bị ngắt dòng giữa chừng (chữ rút từ PDF) nên nối lại.
 */
export function splitSentences(text: string): Sentence[] {
  const paragraphs: string[] = []
  let current = ''
  for (const raw of text.normalize('NFC').replace(/­/g, '').split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, ' ').trim()
    if (!line) {
      if (current) paragraphs.push(current)
      current = ''
      continue
    }
    const continues = current && !/[.!?…:;]$/.test(current) && /^\p{Ll}/u.test(line)
    if (continues) current += ' ' + line
    else {
      if (current) paragraphs.push(current)
      current = line
    }
  }
  if (current) paragraphs.push(current)

  const out: Sentence[] = []
  for (const p of paragraphs) {
    for (const piece of p.split(SENTENCE_END)) {
      const s = piece.replace(BULLET, '').trim()
      if (s) out.push({ text: s, index: out.length })
    }
  }
  return out
}

function features(sentence: string): Map<string, number> {
  const words = sentence.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  const f = new Map<string, number>()
  const add = (k: string) => f.set(k, (f.get(k) ?? 0) + 1)
  words.forEach((w, i) => {
    if (!STOPWORDS.has(w) && w.length > 1) add(w)
    const next = words[i + 1]
    if (next && !(STOPWORDS.has(w) && STOPWORDS.has(next))) add(`${w} ${next}`)
  })
  return f
}

const dot = (a: Map<string, number>, b: Map<string, number>) => {
  let sum = 0
  for (const [k, v] of a) sum += v * (b.get(k) ?? 0)
  return sum
}

/** Chấm điểm từng câu (điểm cao = tiêu biểu cho cả văn bản) */
export function rankSentences(text: string): (Sentence & { score: number })[] {
  const sentences = splitSentences(text)
  const raw = sentences.map((s) => features(s.text))
  const df = new Map<string, number>()
  for (const f of raw) for (const k of f.keys()) df.set(k, (df.get(k) ?? 0) + 1)
  const n = sentences.length
  const vectors = raw.map((f) => {
    const v = new Map<string, number>()
    for (const [k, tf] of f) v.set(k, tf * (Math.log((n + 1) / ((df.get(k) ?? 0) + 1)) + 1))
    return v
  })
  const doc = new Map<string, number>()
  for (const v of vectors) for (const [k, x] of v) doc.set(k, (doc.get(k) ?? 0) + x)
  const docNorm2 = dot(doc, doc)

  return sentences.map((s, i) => {
    const len = s.text.length
    // cosine với phần CÒN LẠI của văn bản (doc - câu đó), để câu dài không tự kéo điểm của mình lên
    const v = vectors[i]
    const vv = dot(v, v)
    const vd = dot(v, doc)
    const restNorm2 = n > 1 ? docNorm2 - 2 * vd + vv : docNorm2
    const sim = vv > 0 && restNorm2 > 1e-9 ? (n > 1 ? vd - vv : vd) / Math.sqrt(vv * restNorm2) : 0
    let score = sim + 0.2 / (1 + i) + (GOAL.test(s.text) ? 0.1 : 0)
    if (len < 30) score *= 0.5
    if (len > 160) score *= Math.sqrt(160 / len)
    // tiêu đề: viết hoa toàn bộ, hoặc ngắn và không có dấu câu
    if (s.text === s.text.toUpperCase() && /\p{Lu}/u.test(s.text)) score *= 0.3
    else if (len < 60 && !/[.!?…]$/.test(s.text)) score *= 0.7
    return { ...s, score }
  })
}

/** Rút một câu về tối đa `max` ký tự: cắt ở ranh giới mệnh đề nếu giữ được quá nửa câu, không thì ở ranh giới từ */
export function shorten(sentence: string, max: number): string {
  const s = sentence.replace(/^["“'‘]+|["”'’]+$/g, '').trim()
  if (s.length <= max) return s
  const cut = s.slice(0, max - 1)
  const clause = Math.max(
    cut.lastIndexOf(', '),
    cut.lastIndexOf('; '),
    cut.lastIndexOf(' – '),
    cut.lastIndexOf(' - '),
  )
  if (clause >= max * 0.55) return cut.slice(0, clause).trimEnd() + '.'
  const space = cut.lastIndexOf(' ')
  return (space > 0 ? cut.slice(0, space) : cut).replace(/[\s,;:–-]+$/, '') + '…'
}

/**
 * Tóm tắt trích câu, tối đa `max` ký tự: `count` câu tiêu biểu nhất (mặc định 1), giữ thứ tự gốc.
 * Proposal (U-54) lấy 2 câu; câu thứ hai chỉ thêm khi còn đủ chỗ.
 */
export function summarizeExtractive(text: string, max = 160, count = 1): string {
  const ranked = rankSentences(text)
  if (!ranked.length) return ''
  const top = [...ranked].sort((a, b) => b.score - a.score)
  const picked = [{ ...top[0], text: shorten(top[0].text, max) }]
  let used = picked[0].text.length
  for (const s of top.slice(1)) {
    if (picked.length >= count) break
    if (used + 1 + s.text.length > max) continue
    picked.push(s)
    used += 1 + s.text.length
  }
  return picked
    .sort((a, b) => a.index - b.index)
    .map((s) => s.text)
    .join(' ')
}

/**
 * Rút văn bản dài về tối đa `budget` ký tự trước khi gửi mô hình: giữ các câu tiêu biểu nhất theo thứ tự gốc
 * (thay vì chỉ cắt phần đầu, vì phần đầu tệp PDF thường là trang bìa, mục lục).
 */
export function condense(text: string, budget: number): string {
  const clean = text.normalize('NFC').trim()
  if (clean.length <= budget) return clean
  const picked: (Sentence & { score: number })[] = []
  let used = 0
  for (const s of rankSentences(clean).sort((a, b) => b.score - a.score)) {
    if (used + s.text.length + 1 > budget) continue
    picked.push(s)
    used += s.text.length + 1
  }
  if (!picked.length) return clean.slice(0, budget)
  return picked
    .sort((a, b) => a.index - b.index)
    .map((s) => s.text)
    .join('\n')
}
