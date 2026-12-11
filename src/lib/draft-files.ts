/**
 * U-80: tệp chọn từ máy của bản nháp form đăng bài. localStorage chỉ giữ được chữ (không giữ đối tượng File, tối đa
 * vài MB), nên tệp lưu ở IndexedDB của trình duyệt theo cùng khóa nháp; tệp không rời máy người dùng.
 * Mọi lỗi (trình duyệt chặn IndexedDB, hết chỗ) chỉ làm mất phần tệp của bản nháp, không làm hỏng form.
 */
import type { Attachment } from '@/types'

const DB_NAME = 'uit-connect-drafts'
const STORE = 'files'

interface StoredFile {
  name: string
  size: string
  isPublic?: boolean
  file: File
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = fn(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

/** Dấu nhận biết danh sách tệp chọn từ máy (để chỉ ghi lại IndexedDB khi tệp đổi) */
export function draftFilesSignature(list: Attachment[]) {
  return list
    .filter((a) => a.file)
    .map((a) => `${a.name}|${a.file!.size}|${a.file!.lastModified}|${a.isPublic !== false}`)
    .join('/')
}

/** Ghi các tệp chọn từ máy của bản nháp; không còn tệp nào thì xóa */
export async function saveDraftFiles(key: string, list: Attachment[]) {
  const local: StoredFile[] = list
    .filter((a) => a.file)
    .map((a) => ({
      name: a.name,
      size: a.size,
      file: a.file!,
      ...(a.isPublic !== undefined ? { isPublic: a.isPublic } : {}),
    }))
  if (!local.length) return clearDraftFiles(key)
  await withStore('readwrite', (s) => s.put(local, key))
}

/** Đọc lại các tệp của bản nháp (không có / lỗi -> mảng rỗng) */
export async function loadDraftFiles(key: string): Promise<Attachment[]> {
  const rows = await withStore<unknown>('readonly', (s) => s.get(key))
  if (!Array.isArray(rows)) return []
  return (rows as StoredFile[])
    .filter((r) => r && r.file instanceof Blob)
    .map((r) => ({
      name: r.name,
      size: r.size,
      file: r.file,
      ...(r.isPublic !== undefined ? { isPublic: r.isPublic } : {}),
    }))
}

export async function clearDraftFiles(key: string) {
  await withStore('readwrite', (s) => s.delete(key))
}
