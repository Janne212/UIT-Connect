import { NextResponse, type NextRequest } from 'next/server'
import { isSupabaseConfigured } from '@/lib/supabase/proxy'
import { mapDbError } from '@/lib/errors'
import { getViewer } from '@/server/bridge/context'
import { BridgeError, reads, type ReadName } from '@/server/bridge/reads'

// Lớp nối frontend -> backend, phần ĐỌC: POST { fn, args } -> { ok: true, data } | { ok: false, error }.
// Chỉ gọi được các hàm trong danh sách reads (src/server/bridge/reads.ts); quyền đọc do RLS của người xem quyết định.
// Lỗi trả câu tiếng Việt, không trả lỗi gốc của PostgreSQL.
export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.json({ ok: false, error: 'Chưa cấu hình Supabase' }, { status: 503 })
  let body: { fn?: unknown; args?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ ok: false, error: 'Yêu cầu không hợp lệ' }, { status: 400 })
  }
  const fn = typeof body.fn === 'string' && Object.hasOwn(reads, body.fn) ? (body.fn as ReadName) : null
  const args = Array.isArray(body.args) ? body.args : []
  if (!fn) return NextResponse.json({ ok: false, error: 'Không có chức năng này' }, { status: 404 })
  try {
    const viewer = await getViewer()
    const call = reads[fn] as (v: typeof viewer, ...a: unknown[]) => Promise<unknown>
    const data = await call(viewer, ...args)
    return NextResponse.json({ ok: true, data: data ?? null })
  } catch (e) {
    if (e instanceof BridgeError) return NextResponse.json({ ok: false, error: e.message, field: e.field })
    const err = e as { code?: string; message?: string }
    if (err?.code) return NextResponse.json({ ok: false, error: mapDbError({ code: err.code, message: err.message ?? '' }) })
    console.error('[bridge]', fn, e)
    return NextResponse.json({ ok: false, error: 'Có lỗi xảy ra, vui lòng thử lại' }, { status: 500 })
  }
}
