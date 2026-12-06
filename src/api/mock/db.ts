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

/**
 * "Cơ sở dữ liệu" giả chạy trong trình duyệt.
 * - Khởi tạo từ seed.ts
 * - Mọi thay đổi được lưu vào localStorage (F5 không mất), bấm "Khôi phục dữ liệu mẫu" để xoá
 * - Component đăng ký lắng nghe qua subscribe() để tự cập nhật
 *
 * KHI CÓ BACKEND: xoá thư mục mock/ và viết lại các hàm trong src/api/*.ts bằng fetch().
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

const STORAGE_KEY = 'uit-connect:mock-db:v2'

function createSeed(): MockDB {
  // structuredClone để không sửa trực tiếp vào seed
  return structuredClone({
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
}

let db: MockDB = createSeed()
let loaded = false
let version = 0
const listeners = new Set<() => void>()

function load() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) db = { ...createSeed(), ...JSON.parse(raw) }
  } catch {
    // localStorage bị chặn hoặc dữ liệu hỏng: dùng dữ liệu mẫu
  }
}

function persist() {
  if (typeof window === 'undefined') return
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
  if (loaded) return
  load()
  version++
  listeners.forEach((l) => l())
}

/** Sửa dữ liệu rồi báo cho mọi component đang lắng nghe */
export function write(mutator: (draft: MockDB) => void) {
  load()
  mutator(db)
  version++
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

/** Xoá mọi thay đổi, quay về dữ liệu mẫu ban đầu */
export function resetDb() {
  db = createSeed()
  version++
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* bỏ qua */
    }
  }
  listeners.forEach((l) => l())
}

/** Giả lập độ trễ mạng để thấy trạng thái loading */
export function delay<T>(value: T, ms = 150): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

export function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export function nowISO() {
  return new Date().toISOString().slice(0, 19)
}
