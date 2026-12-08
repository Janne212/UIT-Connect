import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

// Tải tệp đính kèm (bài đăng hoặc kết nối). RPC attachment_link kiểm tra quyền (B-04): khách tải được tệp CÔNG KHAI
// của bài đang hiển thị; tệp không công khai cần đăng nhập; tệp của kết nối chỉ các bên + giảng viên.
// Sau đó tạo signed URL ngắn hạn (policy Storage kiểm tra lại quyền theo thư mục {post_id}/ hoặc {connection_id}/).
export async function GET(request: NextRequest, ctx: RouteContext<'/attachments/[id]'>) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new NextResponse('Không tìm thấy tệp', { status: 404 });
  const db = await createClient();
  const { data: claims } = await db.auth.getClaims();
  const signedIn = !!claims?.claims?.sub;

  const { data, error } = await db.rpc('attachment_link', { p_id: id });
  if (error) {
    // Khách gặp tệp cần đăng nhập -> trang đăng nhập rồi quay lại tải
    if (!signedIn && error.code === '42501') {
      const url = new URL('/login', request.url);
      url.searchParams.set('next', `/attachments/${id}`);
      return NextResponse.redirect(url);
    }
    return new NextResponse('Không tìm thấy tệp hoặc bạn không có quyền xem', { status: error.code === '42501' ? 403 : 404 });
  }
  const a = data as { bucket: string; storage_path: string | null; external_url: string | null; file_name: string | null } | null;
  if (!a) return new NextResponse('Không tìm thấy tệp', { status: 404 });
  if (a.external_url) return NextResponse.redirect(a.external_url);
  if (!a.storage_path) return new NextResponse('Tệp không còn tồn tại', { status: 404 });
  const { data: signed, error: signError } = await db.storage
    .from(a.bucket)
    .createSignedUrl(a.storage_path, 60, { download: a.file_name ?? true });
  if (signError || !signed) return new NextResponse('Không tạo được liên kết tải tệp', { status: 403 });
  return NextResponse.redirect(signed.signedUrl);
}
