import { delay } from './mock/db'
import { BACKEND } from './backend/config'
import { act, call } from './backend/client'
import { resolveSpamAction, scanSpamAction } from '@/server/bridge/actions'

/** B-08: báo cáo yêu cầu kết nối có dấu hiệu spam (giảng viên xử lý) */
export interface SpamReport {
  id: string
  sender_id: string
  sender_name: string
  sender_role: string
  window_start: string
  window_end: string
  request_count: number
  status: 'open' | 'dismissed' | 'confirmed'
  handled_by_name: string | null
  handled_at: string | null
  note: string | null
  created_at: string
}

export async function listSpamReports(status: SpamReport['status'] | null = 'open'): Promise<SpamReport[]> {
  if (BACKEND) return (await call('listSpamReports', status)) as SpamReport[]
  return delay([]) // chế độ dữ liệu mẫu không quét spam
}

/** Quét ngay (bình thường database tự quét định kỳ). Trả câu thông báo kết quả */
export async function scanSpamNow(): Promise<string> {
  if (BACKEND) return act(scanSpamAction())
  return delay('Chế độ dữ liệu mẫu không quét spam.')
}

export async function resolveSpamReport(id: string, status: 'dismissed' | 'confirmed', note?: string) {
  if (BACKEND) return act(resolveSpamAction(id, status, note))
  return delay(true)
}
