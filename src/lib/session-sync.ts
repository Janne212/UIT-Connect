/**
 * S-07: mọi tab của một trình duyệt dùng chung cookie phiên. Đăng nhập tài khoản khác (hoặc đăng xuất) ở một tab thì
 * tab đang mở vẫn hiện giao diện và bộ nhớ đệm của tài khoản cũ, nhưng mọi lời gọi server đã chạy dưới phiên mới:
 * thao tác bị chặn với lỗi quyền khó hiểu, F5 thì hiện dữ liệu của tài khoản kia (trông như dữ liệu bị mất).
 *
 * Mỗi tab nhớ phiên lúc tải trang (expectSession) rồi đối chiếu với phiên hiện tại mỗi khi biết được (reportSession):
 * sau khi tải dữ liệu của tôi, khi thao tác ghi bị từ chối, khi quay lại tab, khi tab khác vừa tải trang. Khác nhau thì
 * SessionWatcher (src/components/shared/providers/session-watcher.tsx) hiện hộp thoại bắt tải lại trang.
 * Chỉ chạy trong trình duyệt; không dùng để phân quyền (quyền thật do RLS kiểm tra theo phiên của từng request).
 */

export type SessionChange = {
  /** Người dùng mà giao diện tab này đang hiện (null = khách) */
  expected: string | null
  /** Người dùng của phiên hiện tại trong cookie (null = đã đăng xuất / hết phiên) */
  current: string | null
}

let expected: string | null | undefined // undefined = không đối chiếu (chưa tải xong, hoặc tab đang tự đăng nhập / đăng xuất)
let change: SessionChange | null = null
const listeners = new Set<(change: SessionChange | null) => void>()

function setChange(next: SessionChange | null) {
  if (change?.current === next?.current && !change === !next) return
  change = next
  listeners.forEach((l) => l(change))
}

/** Phiên mà giao diện tab này đang hiện (gọi khi tải trang) */
export function expectSession(userId: string | null) {
  expected = userId
  setChange(null)
}

/** Tab tự đăng nhập / đăng xuất rồi tải lại trang: thôi đối chiếu để không báo nhầm trong lúc chuyển trang */
export function stopSessionCheck() {
  expected = undefined
  setChange(null)
}

/** Phiên hiện tại của trình duyệt vừa biết được (từ server, hoặc cookie ở chế độ dữ liệu mẫu) */
export function reportSession(userId: string | null) {
  if (expected === undefined) return
  setChange(userId === expected ? null : { expected, current: userId })
}

export function isSessionChanged() {
  return change !== null
}

/** Nghe thay đổi; trả hàm hủy */
export function onSessionChange(listener: (change: SessionChange | null) => void) {
  listeners.add(listener)
  listener(change)
  return () => {
    listeners.delete(listener)
  }
}

// ------------------------------------------------------------------ Báo giữa các tab
// BroadcastChannel chỉ là tín hiệu để kiểm tra lại ngay: tab nhận được vẫn hỏi phiên hiện tại rồi mới báo.
// Trình duyệt không có BroadcastChannel thì vẫn kiểm tra khi người dùng quay lại tab.
const CHANNEL = 'uit-connect:session'

function openChannel() {
  return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL)
}

/** Tab vừa tải trang: báo các tab khác phiên của trình duyệt lúc này */
export function announceSession(userId: string | null) {
  const channel = openChannel()
  channel?.postMessage({ userId })
  channel?.close()
}

/** Nghe tab khác báo vừa tải trang; trả hàm hủy */
export function listenSessionAnnouncements(listener: (userId: string | null) => void) {
  const channel = openChannel()
  if (!channel) return () => {}
  channel.onmessage = (e: MessageEvent<{ userId?: unknown }>) => {
    const userId = e.data?.userId
    if (userId === null || typeof userId === 'string') listener(userId)
  }
  return () => channel.close()
}
