'use client'

import { useEffect, useState } from 'react'
import Button from '@/components/ui/button/button'
import Modal from '@/components/ui/modal/modal'
import { getCurrentSession } from '@/api/auth'
import { useSession } from '@/hooks/use-session'
import {
  announceSession,
  expectSession,
  isSessionChanged,
  listenSessionAnnouncements,
  onSessionChange,
  reportSession,
  type SessionChange,
} from '@/lib/session-sync'

/**
 * S-07: các tab của một trình duyệt dùng chung phiên đăng nhập. Tab khác đăng nhập tài khoản khác / đăng xuất (hoặc phiên
 * hết hạn) thì tab này phải tải lại: giữ giao diện cũ thì mọi thao tác chạy dưới tài khoản mới (lỗi quyền khó hiểu,
 * F5 thì như mất dữ liệu). Đối chiếu khi tab khác vừa tải trang và khi quay lại tab (thêm các điểm ở
 * src/api/backend/client.ts); khác thì hiện hộp thoại không đóng được, chỉ có nút tải lại trang.
 */
export default function SessionWatcher() {
  const { session } = useSession()
  const userId = session?.userId ?? null
  const [change, setChange] = useState<SessionChange | null>(null)

  useEffect(() => {
    expectSession(userId)
    const unsubscribe = onSessionChange(setChange)

    let running = false
    let again = false
    let lastCheck = 0
    const check = async () => {
      if (running) {
        again = true
        return
      }
      running = true
      try {
        do {
          again = false
          try {
            reportSession((await getCurrentSession())?.userId ?? null)
          } catch {
            // mất mạng: lần quay lại tab sau kiểm tra lại
          }
        } while (again)
      } finally {
        running = false
        lastCheck = Date.now()
      }
    }
    // chuyển tab gây cả focus lẫn visibilitychange: bỏ lần thứ hai
    const onReturn = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastCheck > 1000) void check()
    }

    announceSession(userId) // gửi trước khi nghe: tab không tự nhận lời báo của chính mình
    const stopListening = listenSessionAnnouncements((other) => {
      if (other !== userId || isSessionChanged()) void check()
    })
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('focus', onReturn)
    return () => {
      unsubscribe()
      stopListening()
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('focus', onReturn)
    }
  }, [userId])

  if (!change) return null
  const message =
    change.current === null
      ? 'Bạn đã đăng xuất ở tab hoặc cửa sổ khác, hoặc phiên đăng nhập đã hết hạn. Hãy tải lại trang để tiếp tục.'
      : change.expected === null
        ? 'Bạn vừa đăng nhập ở tab hoặc cửa sổ khác. Hãy tải lại trang để tiếp tục với tài khoản đó.'
        : 'Trình duyệt này vừa đăng nhập bằng một tài khoản khác ở tab hoặc cửa sổ khác. Các tab dùng chung một phiên đăng nhập, nên cần tải lại trang để làm việc đúng với tài khoản đang đăng nhập.'

  return (
    <Modal
      open
      onClose={() => undefined}
      title="Phiên đăng nhập đã thay đổi"
      size="md"
      hideClose
      persistent
      footer={<Button onClick={() => window.location.reload()}>Tải lại trang</Button>}
    >
      <p className="text-body text-text-2">{message}</p>
    </Modal>
  )
}
