'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { getDataVersion, getVersion, subscribe } from '@/api/mock/db'

/**
 * Gọi một hàm trong src/api và tự gọi lại khi dữ liệu thay đổi.
 *
 *   const { data, loading, error, reload } = useApi(() => listProblems(filters), [filters])
 *
 * Chế độ BACKEND: các hàm src/api gọi server; ghi xong gọi invalidate() để mọi useApi đang mở đọc lại.
 * D-02: màn hình phải xử lý `error` (báo "Không tải được dữ liệu" + nút gọi `reload`), không coi lỗi là danh sách rỗng.
 * D-14: `resetOnChange` = khi tham số (deps) đổi thì không trả kết quả của tham số cũ (danh sách, tổng số trang)
 * trong lúc chờ hay khi lần đọc mới lỗi; mặc định giữ kết quả cũ để màn hình không nháy (vd ô tìm kiếm gõ từng chữ).
 */
export function useApi<T>(
  fetcher: () => Promise<T>,
  deps: unknown[] = [],
  options: { resetOnChange?: boolean } = {},
) {
  // chỉ đọc lại khi dữ liệu đổi (ghi / làm mới), không đọc lại khi bộ nhớ đệm vừa được đổ thêm
  const version = useSyncExternalStore(subscribe, getDataVersion, () => 0)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ deps: unknown[] | null; data?: T; error: Error | null }>({
    deps: null,
    error: null,
  })
  const [loading, setLoading] = useState(true)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => {
    let alive = true
    const key = deps
    setLoading(true)
    fetcherRef
      .current()
      .then((res) => alive && setResult({ deps: key, data: res, error: null }))
      .catch((e: Error) => alive && setResult((r) => ({ deps: key, data: r.data, error: e })))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, attempt, ...deps])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  const fresh = !options.resetOnChange || (result.deps !== null && sameDeps(result.deps, deps))
  return {
    data: fresh ? result.data : undefined,
    error: fresh ? result.error : null,
    loading: loading || !fresh,
    reload,
  }
}

function sameDeps(a: unknown[], b: unknown[]) {
  return a.length === b.length && a.every((x, i) => Object.is(x, b[i]))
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
