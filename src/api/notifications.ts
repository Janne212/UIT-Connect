import type { AppNotification } from '@/types'
import { delay, newId, nowISO, prime, read, write, type MockDB } from './mock/db'
import { BACKEND } from './backend/config'
import { act, call, meta } from './backend/client'
import { markNotificationsReadAction } from '@/server/bridge/actions'

/** Tạo thông báo (dùng bên trong các hàm api khác) */
export function pushNotification(db: MockDB, n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) {
  db.notifications.unshift({ ...n, id: newId('n'), createdAt: nowISO(), read: false })
}

export async function listNotifications(userId: string) {
  if (BACKEND) {
    const list = await call('listNotifications')
    prime({ notifications: list }, ['notifications'])
    meta.unread = list.filter((n) => !n.read).length
    return list
  }
  return delay(
    read()
      .notifications.filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  )
}

export function countUnreadSync(userId: string) {
  if (BACKEND) return meta.unread
  return read().notifications.filter((n) => n.userId === userId && !n.read).length
}

export async function markNotificationRead(id: string) {
  if (BACKEND) return act(markNotificationsReadAction([id]))
  write((db) => {
    const n = db.notifications.find((x) => x.id === id)
    if (n) n.read = true
  })
  return delay(true, 0)
}

export async function markAllNotificationsRead(userId: string) {
  if (BACKEND) return act(markNotificationsReadAction('all'))
  write((db) => {
    db.notifications.forEach((n) => {
      if (n.userId === userId) n.read = true
    })
  })
  return delay(true, 0)
}
