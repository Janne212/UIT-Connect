'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { getVersion, subscribe } from '@/api/mock/db'

/**
 * Gọi một hàm trong src/api và tự gọi lại khi dữ liệu thay đổi.
 *
 *   const { data, loading } = useApi(() => listProblems(filters), [filters])
 *
 * KHI CÓ BACKEND: có thể thay bằng SWR / React Query mà không phải sửa component.
 */
export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[] = []) {
  const version = useDbVersion()
  const [data, setData] = useState<T | undefined>(undefined)
  const [error, setError] = useState<Error | null>(null)
  const [loading, setLoading] = useState(true)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => {
    let alive = true
    setLoading(true)
    fetcherRef
      .current()
      .then((res) => {
        if (!alive) return
        setData(res)
        setError(null)
      })
      .catch((e: Error) => alive && setError(e))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps])

  return { data, error, loading }
}

/** Số phiên bản dữ liệu giả: đổi mỗi khi có thay đổi */
export function useDbVersion() {
  return useSyncExternalStore(subscribe, getVersion, () => 0)
}

/** Chạy một thao tác (gửi form, bấm nút) và theo dõi trạng thái đang gửi / lỗi */
export function useAction<A extends unknown[], R>(action: (...args: A) => Promise<R>) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      setPending(true)
      setError(null)
      try {
        return await action(...args)
      } catch (e) {
        setError(e as Error)
        return undefined
      } finally {
        setPending(false)
      }
    },
    [action],
  )
  return { run, pending, error, setError }
}

const noopSubscribe = () => () => {}

/**
 * false trong lúc React đang "hydrate" trang, true sau đó.
 * Dùng cho phần giao diện đọc dữ liệu giả ĐỒNG BỘ ngay khi render (nằm trong <Suspense>),
 * để lần render đầu khớp với HTML từ server.
 */
export function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  )
}
