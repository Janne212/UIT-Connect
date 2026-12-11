'use client'

import { useMemo } from 'react'
import type { HomeScale } from '@/types'
import { useApi, useDbVersion } from './use-api'
import { getPlatformScale, getPlatformScaleSync } from '@/api/home'
import { BACKEND } from '@/api/backend/config'

/**
 * U-41, U-64: mức dữ liệu của nền tảng (mới lập / ít / nhiều, theo số dòng bảng Post), cùng mức với trang chủ.
 * undefined = đang tải hoặc đọc lỗi: các trang chỉ dùng để thêm khung mời, nên lỗi thì coi như không có khung (danh
 * sách bài vẫn tự báo lỗi của nó).
 */
export function usePlatformScale(): HomeScale | undefined {
  const version = useDbVersion()
  const local = useMemo(() => (!BACKEND && version > 0 ? getPlatformScaleSync() : undefined), [version])
  const remote = useApi(() => (BACKEND ? getPlatformScale() : Promise.resolve(undefined)))
  return BACKEND ? remote.data : local
}
