import type {
  Account,
  AppNotification,
  Company,
  Connection,
  Group,
  Lecturer,
  Problem,
  Product,
  Student,
} from '@/types'
import * as seed from './seed'
import { trimDataset, type MockDataset } from './datasets'
import { BACKEND } from '../backend/config'
import { localTimeVN, todayVN } from '@/lib/time'

/**
 * "Cơ sở dữ liệu" giả chạy trong trình duyệt.
 * - Khởi tạo từ seed.ts
 * - Mọi thay đổi được lưu vào localStorage (F5 không mất), bấm "Khôi phục dữ liệu mẫu" để xoá
 * - Component đăng ký lắng nghe qua subscribe() để tự cập nhật
 *
 * Chế độ BACKEND (có biến môi trường Supabase, xem src/api/backend/config.ts): không nạp dữ liệu mẫu, không đọc / ghi
 * localStorage; các mảng dưới đây chỉ là BỘ NHỚ ĐỆM của dữ liệu đã tải từ server (src/api/backend/client.ts đổ vào bằng
 * prime()) để các hàm đọc đồng bộ (getStudentSync, getGroupSync…) của component vẫn chạy.
 */

export interface MockDB {
  accounts: Account[]
  students: Student[]
  companies: Company[]
  lecturers: Lecturer[]
  groups: Group[]
  problems: Problem[]
  products: Product[]
  connections: Connection[]
  notifications: AppNotification[]
}

// U-16: v3 - dữ liệu mẫu có thêm bài (đổi khóa để trình duyệt đã lưu bản cũ nạp lại dữ liệu mới)
// U-40: v4 - thêm 80 bài toán, 80 sản phẩm, 5 kết nối đã hoàn thành
// D-18: bỏ hai bài toán trùng id (`p-defect`, `p-energy`) mà trình duyệt đã lưu ở v3
// U-44: v5 - sửa nội dung dữ liệu mẫu (tên khoa, mô tả bài lệch nội dung, kết nối mang tên khác bài của nó)
const STORAGE_KEY = 'uit-connect:mock-db:v5'
/** U-41: bộ dữ liệu mẫu đang dùng (datasets.ts), đổi ở thanh dev; không có khóa = 'many' */
const DATASET_KEY = 'uit-connect:mock-dataset'
let dataset: MockDataset = 'many'

function readDataset(): MockDataset {
  try {
    const v = window.localStorage.getItem(DATASET_KEY)
    return v === 'few' || v === 'empty' ? v : 'many'
  } catch {
    return 'many'
  }
}

function createSeed(): MockDB {
  if (BACKEND) {
    return { accounts: [], students: [], companies: [], lecturers: [], groups: [], problems: [], products: [], connections: [], notifications: [] }
  }
  // structuredClone để không sửa trực tiếp vào seed. U-41: cắt theo bộ dữ liệu đang dùng
  const full = structuredClone({
    accounts: seed.accounts,
    students: seed.students,
    companies: seed.companies,
    lecturers: seed.lecturers,
    groups: seed.groups,
    problems: seed.problems,
    products: seed.products,
    connections: seed.connections,
    notifications: seed.notifications,
  })
  return trimDataset(full, dataset)
}

let db: MockDB = createSeed()
let loaded = false
/** version: đổi mỗi khi bộ nhớ có thay đổi (kể cả nạp thêm dữ liệu đệm) -> component đọc đồng bộ vẽ lại.
 *  dataVersion: chỉ đổi khi DỮ LIỆU thay đổi (ghi / làm mới) -> useApi gọi lại hàm đọc. Tách hai số để việc đổ dữ liệu
 *  đệm sau một lần đọc không kéo theo một lần đọc mới (vòng lặp). */
let version = 0
let dataVersion = 0
const listeners = new Set<() => void>()

function load() {
  if (loaded || typeof window === 'undefined' || BACKEND) return
  loaded = true
  dataset = readDataset()
  if (dataset !== 'many') db = createSeed()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) db = { ...createSeed(), ...JSON.parse(raw) }
    // L-13: dữ liệu đã lưu từ trước khi có tài khoản mẫu mới (vd quản trị viên): thêm tài khoản còn thiếu, giữ nguyên phần còn lại
    for (const a of seed.accounts) if (!db.accounts.some((x) => x.id === a.id)) db.accounts.push(structuredClone(a))
  } catch {
    // localStorage bị chặn hoặc dữ liệu hỏng: dùng dữ liệu mẫu
  }
}

function persist() {
  if (typeof window === 'undefined' || BACKEND) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // bỏ qua: chỉ mất khả năng lưu giữa các lần tải trang
  }
}

/**
 * Đọc dữ liệu (chỉ đọc).
 * Không tự nạp localStorage ở đây để lần render đầu (server) và trình duyệt giống nhau,
 * tránh lỗi hydration. Dữ liệu đã lưu được nạp trong hydrateFromStorage().
 */
export function read(): MockDB {
  return db
}

/** Gọi 1 lần sau khi trang hiện lên (xem components/shared/providers) */
export function hydrateFromStorage() {
  listenOtherTabs()
  if (loaded) return
  load()
  version++
  dataVersion++
  listeners.forEach((l) => l())
}

let listening = false
/**
 * U-38: tab khác ghi dữ liệu giả -> tab này đọc lại bản mới. Trước đây mỗi tab giữ bản riêng trong bộ nhớ: tab cũ ghi
 * (kể cả đếm lượt xem khi mở trang chi tiết) là ghi đè mất bài vừa đăng / vừa duyệt ở tab khác, nên bài vẫn hiện ở
 * tab cũ nhưng mở ở tab mới thì báo "Không tìm thấy".
 */
function listenOtherTabs() {
  if (listening || typeof window === 'undefined' || BACKEND) return
  listening = true
  window.addEventListener('storage', (e) => {
    // key null: tab khác xóa hết localStorage. U-41: tab khác đổi bộ dữ liệu mẫu cũng nạp lại
    if (e.key !== STORAGE_KEY && e.key !== DATASET_KEY && e.key !== null) return
    dataset = readDataset()
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      db = raw ? { ...createSeed(), ...JSON.parse(raw) } : createSeed()
    } catch {
      return
    }
    loaded = true
    version++
    dataVersion++
    listeners.forEach((l) => l())
  })
}

/** Sửa dữ liệu rồi báo cho mọi component đang lắng nghe */
export function write(mutator: (draft: MockDB) => void) {
  load()
  mutator(db)
  version++
  dataVersion++
  persist()
  listeners.forEach((l) => l())
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getVersion() {
  return version
}

export function getDataVersion() {
  return dataVersion
}

/** Chế độ BACKEND: dữ liệu trên server đã đổi -> mọi useApi đang mở đọc lại */
export function invalidate() {
  version++
  dataVersion++
  listeners.forEach((l) => l())
}

type Keyed = { id: string }
/** Chế độ BACKEND: gộp dữ liệu vừa tải vào bộ nhớ đệm (thay bản cũ cùng id). Không làm useApi đọc lại. */
export function prime(patch: { [K in keyof MockDB]?: MockDB[K] }, replace: (keyof MockDB)[] = []) {
  let changed = false
  for (const key of Object.keys(patch) as (keyof MockDB)[]) {
    const incoming = patch[key] as Keyed[] | undefined
    if (!incoming) continue
    if (replace.includes(key)) {
      ;(db[key] as Keyed[]) = [...incoming]
      changed = true
      continue
    }
    if (!incoming.length) continue
    const list = db[key] as Keyed[]
    const index = new Map(list.map((x, i) => [x.id, i]))
    for (const item of incoming) {
      const i = index.get(item.id)
      if (i === undefined) list.push(item)
      else list[i] = item
    }
    changed = true
  }
  if (changed) {
    version++
    listeners.forEach((l) => l())
  }
}

/** Chế độ BACKEND: bỏ một bản ghi khỏi bộ nhớ đệm (vd. kết nối vừa rút, bài vừa xóa) */
export function evict(key: keyof MockDB, id: string) {
  ;(db[key] as Keyed[]) = (db[key] as Keyed[]).filter((x) => x.id !== id)
  version++
  listeners.forEach((l) => l())
}

/** Xoá mọi thay đổi, quay về dữ liệu mẫu ban đầu */
export function resetDb() {
  db = createSeed()
  version++
  dataVersion++
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* bỏ qua */
    }
  }
  listeners.forEach((l) => l())
}

/** U-41: bộ dữ liệu mẫu đang dùng (trang chủ chọn bố cục theo lượng dữ liệu, thanh dev hiện lựa chọn) */
export function getDataset(): MockDataset {
  return dataset
}

/** U-41: đổi bộ dữ liệu mẫu (thanh dev): bỏ mọi thay đổi đã lưu rồi nạp bộ mới, các tab khác nạp theo */
export function setDataset(next: MockDataset) {
  if (BACKEND || typeof window === 'undefined') return
  dataset = next
  try {
    if (next === 'many') window.localStorage.removeItem(DATASET_KEY)
    else window.localStorage.setItem(DATASET_KEY, next)
  } catch {
    /* bỏ qua: chỉ tab này đổi */
  }
  resetDb()
}

/** Giả lập độ trễ mạng để thấy trạng thái loading */
export function delay<T>(value: T, ms = 150): Promise<T> {
  if (BACKEND) return Promise.resolve(value)
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

export function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`
}

// U-45: theo giờ Việt Nam như dữ liệu mẫu (trước lấy giờ UTC rồi bỏ chữ Z: thông báo / cập nhật mới hiện sớm 7 tiếng,
// từ 0 giờ tới 7 giờ sáng ngày đăng / gửi / vào nhóm thành hôm qua)
export function todayISO() {
  return todayVN()
}

export function nowISO() {
  return localTimeVN()
}
