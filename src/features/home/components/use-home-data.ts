'use client'

import { useMemo } from 'react'
import type { HomeData } from '@/types'
import { useApi, useDbVersion } from '@/hooks/use-api'
import { getHomeData, getHomeDataSync } from '@/api/home'
import { BACKEND } from '@/api/backend/config'

const noop = () => {}

/**
 * U-41: dữ liệu trang chủ (mức dữ liệu, số liệu, đối tác, dự án tiêu biểu…); `data` null = đang tải.
 * - Dữ liệu mẫu: tính đồng bộ, tự vẽ lại khi dữ liệu giả đổi. Dữ liệu giả (và bộ Nhiều / Ít / Mới lập) nạp từ
 *   localStorage sau khi trang hiện (hydrateFromStorage), nên lần vẽ trên server và lần vẽ đầu ở trình duyệt trả null
 *   (khung chờ) để hai bên giống nhau.
 * - Chế độ Supabase: đọc RPC home_overview qua lớp nối, đọc lại khi dữ liệu đổi; lỗi thì `error` + `reload`.
 */
export function useHomeData(): { data: HomeData | null; error: Error | null; reload: () => void } {
  const version = useDbVersion()
  const local = useMemo(() => (!BACKEND && version > 0 ? getHomeDataSync() : null), [version])
  const remote = useApi(() => (BACKEND ? getHomeData() : Promise.resolve(null)))
  if (!BACKEND) return { data: local, error: null, reload: noop }
  return { data: remote.data ?? null, error: remote.data ? null : remote.error, reload: remote.reload }
}
