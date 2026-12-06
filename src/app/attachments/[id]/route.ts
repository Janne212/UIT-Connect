import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getAttachmentSignedUrl } from '@/lib/queries/connections';

// Tải tệp đính kèm (bài đăng hoặc kết nối). Bucket private: chỉ đọc được dòng "Attachment" khi RLS cho phép,
// sau đó tạo signed URL ngắn hạn (policy storage kiểm tra lại quyền theo thư mục {post_id}/ hoặc {connection_id}/).
export async function GET(request: NextRequest, ctx: RouteContext<'/attachments/[id]'>) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new NextResponse('Không tìm thấy tệp', { status: 404 });
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.redirect(new URL('/login', request.url));

  const { data: a } = await db.from('Attachment')
    .select('id, post_id, connection_id, storage_path, external_url').eq('id', id).maybeSingle();
  if (!a) return new NextResponse('Không tìm thấy tệp hoặc bạn không có quyền xem', { status: 404 });
  if (a.external_url) return NextResponse.redirect(a.external_url);
  if (!a.storage_path) return new NextResponse('Tệp không còn tồn tại', { status: 404 });
  try {
    const url = await getAttachmentSignedUrl(db, a.post_id ? 'post' : 'connection', a.storage_path);
    return NextResponse.redirect(url);
  } catch {
    return new NextResponse('Không tạo được liên kết tải tệp', { status: 403 });
  }
}
