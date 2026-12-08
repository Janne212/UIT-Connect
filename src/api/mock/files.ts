import type { Attachment } from '@/types'

/**
 * U-22: chế độ dữ liệu mẫu lưu NỘI DUNG tệp đính kèm trong IndexedDB của trình duyệt (localStorage không chứa được
 * tệp; trước đây chỉ còn tên tệp sau khi đăng bài). Bài đăng chỉ giữ { id: 'mf-…', name, size, isPublic }.
 * Chế độ Supabase không dùng file này: tệp nằm ở Storage (src/api/backend/upload.ts).
 */
const DB_NAME = 'uit-connect-mock-files'
const STORE = 'files'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = op(db.transaction(STORE, mode).objectStore(STORE))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } finally {
    db.close()
  }
}

/** Lưu các tệp mới chọn (có `file`) và trả danh sách tệp không còn đối tượng File (để ghi vào localStorage) */
export async function storeMockFiles(list: Attachment[] = []): Promise<Attachment[]> {
  const out: Attachment[] = []
  for (const a of list) {
    const base = { name: a.name, size: a.size, isPublic: a.isPublic ?? true }
    if (!a.file) {
      out.push({ ...base, id: a.id })
      continue
    }
    const id = `mf-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
    try {
      await run('readwrite', (s) => s.put(a.file!, id))
      out.push({ ...base, id })
    } catch {
      // trình duyệt chặn IndexedDB (chế độ ẩn danh cũ): vẫn giữ tên tệp như trước
      out.push(base)
    }
  }
  return out
}

/** Nội dung một tệp đã lưu; undefined nếu tệp thuộc dữ liệu mẫu ban đầu hoặc đã bị trình duyệt xóa */
export async function readMockFile(id: string): Promise<Blob | undefined> {
  try {
    return (await run<Blob | undefined>('readonly', (s) => s.get(id))) ?? undefined
  } catch {
    return undefined
  }
}
