import type { AppNotification } from '@/types'
import { delay, newId, nowISO, read, write, type MockDB } from './mock/db'

/** Tạo thông báo (dùng bên trong các hàm api khác) */
export function pushNotification(db: MockDB, n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) {
  db.notifications.unshift({ ...n, id: newId('n'), createdAt: nowISO(), read: false })
}

export async function listNotifications(userId: string) {
  return delay(
    read()
      .notifications.filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  )
}

export function countUnreadSync(userId: string) {
  return read().notifications.filter((n) => n.userId === userId && !n.read).length
}

export async function markNotificationRead(id: string) {
  write((db) => {
    const n = db.notifications.find((x) => x.id === id)
    if (n) n.read = true
  })
  return delay(true, 0)
}

export async function markAllNotificationsRead(userId: string) {
  write((db) => {
    db.notifications.forEach((n) => {
      if (n.userId === userId) n.read = true
    })
  })
  return delay(true, 0)
}
