'use client'

import { useState } from 'react'
import Button from '@/components/ui/button/button'
import LoadError from '@/components/ui/empty-state/load-error'
import Skeleton, { SkeletonRegion } from '@/components/ui/skeleton/skeleton'
import { useToast } from '@/components/ui/toast/toast'
import { listSpamReports, resolveSpamReport, scanSpamNow, type SpamReport } from '@/api/moderation'
import { BACKEND } from '@/api/backend/config'
import { useApi } from '@/hooks/use-api'
import { formatDate } from '@/lib/format'

/** B-08: khối "Báo cáo spam" trên trang Duyệt bài (chỉ chế độ BACKEND) */
export default function SpamReports() {
  const toast = useToast()
  const { data, loading, error, reload } = useApi(() => listSpamReports('open'), [])
  // D-15: lỗi lấy từ catch (trước đọc .error ngay sau await là giá trị cũ, lần lỗi đầu chỉ báo câu chung)
  const [busy, setBusy] = useState<'scan' | 'resolve' | null>(null)
  if (!BACKEND) return null

  const decide = async (r: SpamReport, status: 'dismissed' | 'confirmed') => {
    setBusy('resolve')
    try {
      await resolveSpamReport(r.id, status)
      toast.show(status === 'confirmed' ? 'Đã xác nhận spam và cảnh báo người gửi.' : 'Đã đánh dấu không phải spam.')
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Chưa xử lý được báo cáo.', 'danger')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="rounded-card border border-line bg-white px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-body font-semibold text-text">
          Báo cáo spam kết nối{data ? ` (${data.length})` : ''}
        </h2>
        <Button
          variant="secondary"
          size="sm"
          disabled={busy === 'scan'}
          onClick={async () => {
            setBusy('scan')
            try {
              toast.show((await scanSpamNow()) ?? 'Đã quét xong.', 'info')
            } catch (e) {
              toast.show(e instanceof Error ? e.message : 'Chưa quét được.', 'danger')
            } finally {
              setBusy(null)
            }
          }}
        >
          {busy === 'scan' ? 'Đang quét…' : 'Quét ngay'}
        </Button>
      </div>
      {error && !data ? (
        // U-39: đọc lỗi thì báo lỗi + Thử lại; trước đây lỗi và đang tải đều hiện như không có báo cáo nào
        <LoadError variant="plain" onRetry={reload} retrying={loading} />
      ) : loading && !data ? (
        <SkeletonRegion className="mt-3 flex flex-col gap-4 py-1">
          {['w-3/5', 'w-1/2'].map((w) => (
            <span key={w} className="flex items-center justify-between gap-3">
              <Skeleton className={`h-3 rounded-full ${w}`} />
              <Skeleton className="h-8 w-56 rounded-control" />
            </span>
          ))}
        </SkeletonRegion>
      ) : !data?.length ? (
        <p className="mt-2 text-caption text-text-3">Không có báo cáo nào cần xử lý.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-caption">
              <span className="text-text-2">
                <strong className="text-text">{r.sender_name}</strong> gửi {r.request_count} yêu cầu kết nối từ{' '}
                {formatDate(r.window_start)} đến {formatDate(r.window_end)}
              </span>
              <span className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={busy === 'resolve'} onClick={() => decide(r, 'dismissed')}>
                  Không phải spam
                </Button>
                <Button variant="danger" size="sm" disabled={busy === 'resolve'} onClick={() => decide(r, 'confirmed')}>
                  Xác nhận spam
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
