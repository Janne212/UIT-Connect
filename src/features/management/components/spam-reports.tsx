'use client'

import Button from '@/components/ui/button/button'
import { useToast } from '@/components/ui/toast/toast'
import { listSpamReports, resolveSpamReport, scanSpamNow, type SpamReport } from '@/api/moderation'
import { BACKEND } from '@/api/backend/config'
import { useAction, useApi } from '@/hooks/use-api'
import { formatDate } from '@/lib/format'

/** B-08: khối "Báo cáo spam" trên trang Duyệt bài (chỉ chế độ BACKEND) */
export default function SpamReports() {
  const toast = useToast()
  const { data } = useApi(() => listSpamReports('open'), [])
  const scan = useAction(scanSpamNow)
  const resolve = useAction(resolveSpamReport)
  if (!BACKEND) return null

  const decide = async (r: SpamReport, status: 'dismissed' | 'confirmed') => {
    const ok = await resolve.run(r.id, status)
    if (ok) toast.show(status === 'confirmed' ? 'Đã xác nhận spam và cảnh báo người gửi.' : 'Đã đánh dấu không phải spam.')
    else toast.show(resolve.error?.message ?? 'Chưa xử lý được báo cáo.', 'danger')
  }

  return (
    <section className="rounded-card border border-line bg-white px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-body font-semibold text-text">Báo cáo spam kết nối ({data?.length ?? 0})</h2>
        <Button
          variant="secondary"
          size="sm"
          disabled={scan.pending}
          onClick={async () => {
            const msg = await scan.run()
            toast.show(msg ?? scan.error?.message ?? 'Chưa quét được.', msg ? 'info' : 'danger')
          }}
        >
          {scan.pending ? 'Đang quét…' : 'Quét ngay'}
        </Button>
      </div>
      {!data?.length ? (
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
                <Button variant="secondary" size="sm" disabled={resolve.pending} onClick={() => decide(r, 'dismissed')}>
                  Không phải spam
                </Button>
                <Button variant="danger" size="sm" disabled={resolve.pending} onClick={() => decide(r, 'confirmed')}>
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
