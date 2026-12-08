'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toNotification } from '@/lib/mappers/connections'
import type { NotificationRow } from '@/lib/mappers/rows'
import { prime } from '@/api/mock/db'
import { refresh } from '@/api/backend/client'

/**
 * Chế độ BACKEND (FLAW L-21): nghe thông báo mới của chính mình qua Supabase Realtime (bảng Notification nằm trong
 * publication supabase_realtime, Realtime vẫn áp RLS nên chỉ nhận dòng recipient_id = mình). Đây là ngoại lệ có ghi
 * trong CLAUDE.md mục 7: client Supabase của trình duyệt chỉ dùng cho Storage và kênh thông báo này.
 * Có thông báo mới -> đưa vào bộ nhớ đệm (LiveNotifications hiện thông báo nổi) và tải lại dữ liệu của tôi.
 */
export default function RealtimeNotifications({ userId }: { userId: string }) {
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'Notification', filter: `recipient_id=eq.${userId}` },
        (payload) => {
          prime({ notifications: [toNotification(payload.new as NotificationRow)] })
          void refresh()
        },
      )
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [userId])
  return null
}
