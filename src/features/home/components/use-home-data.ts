'use client'

import { useMemo } from 'react'
import type { HomeData } from '@/types'
import { useDbVersion } from '@/hooks/use-api'
import { getHomeDataSync } from '@/api/home'
import { BACKEND } from '@/api/backend/config'

/**
 * U-41: dữ liệu trang chủ (số liệu, đối tác, dự án tiêu biểu…), tự vẽ lại khi dữ liệu giả đổi.
 * Dữ liệu giả (và bộ dữ liệu Nhiều / Ít / Mới lập) nạp từ localStorage sau khi trang hiện (hydrateFromStorage), nên lần
 * vẽ trên server và lần vẽ đầu ở trình duyệt chưa có dữ liệu thật: trả null (khung chờ) để hai bên giống nhau. Chế độ
 * BACKEND: nội dung tĩnh, có ngay.
 */
export function useHomeData(): HomeData | null {
  const version = useDbVersion()
  return useMemo(() => (BACKEND || version > 0 ? getHomeDataSync() : null), [version])
}
