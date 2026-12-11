import type { Session } from '@/types'
import type { BridgeResult } from '@/server/bridge/types'
import type { Entities, EntityRefs, ReadName, Reads, Snapshot } from '@/server/bridge/reads'
import { isSessionChanged, reportSession } from '@/lib/session-sync'
import { CONNECTION_TTL_DEFAULT_DAYS, CONNECTION_TTL_OPTIONS_DAYS } from '@/lib/constants'
import { ApiError } from '../errors'
import { invalidate, prime, read } from '../mock/db'

/**
 * Phía trình duyệt của lớp nối frontend <-> backend (chỉ dùng ở chế độ BACKEND, xem ./config.ts).
 * - call(): ĐỌC qua POST /api/bridge (chạy song song, quyền do RLS của người đang đăng nhập).
 * - act(): GHI qua Server Action (src/server/bridge/actions.ts) -> lỗi nghiệp vụ thành ApiError (câu tiếng Việt, đúng ô).
 * - Bộ nhớ đệm: dùng lại các mảng của src/api/mock/db.ts để các hàm đọc đồng bộ của component chạy như cũ.
 */

type Args<K extends ReadName> = Reads[K] extends (v: never, ...a: infer A) => unknown ? A : never
type Ret<K extends ReadName> = Awaited<ReturnType<Reads[K]>>

const NETWORK_ERROR = 'Không kết nối được máy chủ, vui lòng thử lại'
const SESSION_CHANGED = 'Phiên đăng nhập đã thay đổi ở tab hoặc cửa sổ khác. Hãy tải lại trang rồi thử lại.'

export async function call<K extends ReadName>(fn: K, ...args: Args<K>): Promise<Ret<K>> {
  let body: BridgeResult<Ret<K>>
  try {
    const res = await fetch('/api/bridge', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ fn, args }),
    })
    body = await res.json()
  } catch {
    throw new ApiError(NETWORK_ERROR)
  }
  if (!body.ok) throw new ApiError(body.error, body.field)
  return body.data
}

/** Chạy một Server Action của lớp nối; thành công thì (mặc định) tải lại dữ liệu của tôi và báo mọi useApi đọc lại */
export async function act<T>(promise: Promise<BridgeResult<T>>, options: { refresh?: boolean } = {}): Promise<T> {
  let res: BridgeResult<T>
  try {
    res = await promise
  } catch {
    throw new ApiError(NETWORK_ERROR)
  }
  if (!res.ok) {
    // S-07: thao tác bị từ chối có thể vì cookie phiên vừa đổi sang tài khoản khác ở tab khác (server chạy dưới tài
    // khoản đó, vd. "Chỉ trưởng nhóm được mời thành viên"): hỏi lại phiên, đã đổi thì báo đúng nguyên nhân
    if (await sessionChanged()) throw new ApiError(SESSION_CHANGED)
    throw new ApiError(res.error, res.field)
  }
  if (options.refresh !== false) await refresh()
  return res.data
}

/** S-07: phiên hiện tại của trình duyệt còn đúng là phiên lúc tải trang không (khác thì SessionWatcher bắt tải lại) */
async function sessionChanged() {
  try {
    reportSession((await call('session'))?.userId ?? null)
  } catch {
    // không hỏi được: giữ câu lỗi gốc
  }
  return isSessionChanged()
}

// ------------------------------------------------------------------ Dữ liệu của tôi (header, popup, đếm)
type MyPost = Snapshot['myPosts'][number]
export const meta: {
  ready: boolean
  session: Session | null
  unread: number
  pendingReviews: number
  myPosts: MyPost[]
  ttl: { options: number[]; defaultDays: number }
} = {
  ready: false,
  session: null,
  unread: 0,
  pendingReviews: 0,
  myPosts: [],
  // U-51: dự phòng khớp SystemSetting (trước ghi [3, 7, 14], thiếu 30)
  ttl: { options: CONNECTION_TTL_OPTIONS_DAYS, defaultDays: CONNECTION_TTL_DEFAULT_DAYS },
}

function applySnapshot(s: Snapshot | null) {
  meta.ready = true
  // S-07: dữ liệu vừa tải là của phiên hiện tại; khác người dùng của tab này thì không trộn vào bộ nhớ đệm,
  // SessionWatcher bắt tải lại trang
  reportSession(s?.session.userId ?? null)
  if (isSessionChanged()) return
  if (!s) {
    meta.session = null
    meta.unread = 0
    meta.pendingReviews = 0
    meta.myPosts = []
    prime({ connections: [] }, ['connections'])
    return
  }
  meta.session = s.session
  meta.unread = s.unread
  meta.pendingReviews = s.pendingReviews
  meta.myPosts = s.myPosts
  meta.ttl = s.ttl
  remember(s.entities)
  // nhóm tôi đang tham gia có thể vừa đổi (rời nhóm, giải tán): thay toàn bộ danh sách kết nối, giữ nhóm của người khác
  prime({ connections: s.connections }, ['connections'])
}

let booting: Promise<void> | null = null
/** Tải phiên + dữ liệu của chính người dùng (gọi khi mở trang và sau mỗi thao tác ghi) */
export function bootstrap(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  booting ??= call('bootstrap')
    .then(applySnapshot)
    .catch(() => {
      meta.ready = true
    })
    .finally(() => {
      booting = null
    })
  return booting
}

/** Dữ liệu trên server đã đổi: tải lại dữ liệu của tôi rồi báo mọi useApi đọc lại */
export async function refresh() {
  requested.clear()
  await bootstrap()
  invalidate()
}

// ------------------------------------------------------------------ Người / doanh nghiệp / nhóm theo id (tải gộp)
type Kind = keyof Entities
const queue: Record<Kind, Set<string>> = { students: new Set(), companies: new Set(), groups: new Set(), lecturers: new Set() }
const requested = new Set<string>()
let timer: ReturnType<typeof setTimeout> | null = null

/** Gộp thực thể vừa tải vào bộ nhớ đệm */
export function remember(e: Partial<Entities> | null | undefined) {
  if (!e) return
  prime({ students: e.students, companies: e.companies, groups: e.groups, lecturers: e.lecturers })
}

/**
 * Hàm đọc đồng bộ (getStudentSync, getGroupSync…) không thấy bản ghi trong bộ nhớ đệm -> xếp hàng tải ở nền
 * (gộp nhiều id thành một lần gọi). Tải xong component tự vẽ lại (useDbVersion).
 */
export function ensure(kind: Kind, id: string | null | undefined) {
  if (!id || typeof window === 'undefined') return
  const key = `${kind}:${id}`
  if (requested.has(key)) return
  requested.add(key)
  queue[kind].add(id)
  timer ??= setTimeout(flush, 0)
}

async function flush() {
  timer = null
  const refs: EntityRefs = {}
  for (const kind of Object.keys(queue) as Kind[]) {
    if (queue[kind].size) refs[kind] = [...queue[kind]]
    queue[kind].clear()
  }
  try {
    remember(await call('entities', refs))
  } catch {
    // bỏ qua: component vẫn hiện tên mặc định
  }
}

/** Tải trước các thực thể còn thiếu rồi mới trả dữ liệu (dùng trong hàm async của src/api) */
export async function load(refs: EntityRefs) {
  const db = read()
  const missing: EntityRefs = {
    students: (refs.students ?? []).filter((id) => id && !db.students.some((s) => s.id === id)),
    companies: (refs.companies ?? []).filter((id) => id && !db.companies.some((c) => c.id === id)),
    groups: (refs.groups ?? []).filter((id) => id && !db.groups.some((g) => g.id === id)),
    lecturers: (refs.lecturers ?? []).filter((id) => id && !db.lecturers.some((l) => l.id === id)),
  }
  if (Object.values(missing).some((list) => list?.length)) remember(await call('entities', missing))
}
