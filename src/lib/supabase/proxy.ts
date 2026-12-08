import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database';

// Chỉ làm mới phiên Supabase (cookie) cho mỗi request. Việc chặn route theo vai trò nằm ở src/proxy.ts
// + src/constants/roles.ts của frontend, không lặp lại ở đây.
export function isSupabaseConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

// Trả về response (mang cookie phiên đã làm mới) + người dùng theo JWT: id (sub) và vai trò (claim user_role do
// Custom Access Token Hook public.custom_access_token_hook gắn; thiếu claim thì đọc Profile).
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getClaims() xác minh chữ ký JWT và làm mới token khi cần; không dùng getSession() trong mã server.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string; user_role?: string } | undefined;
  let role = claims?.user_role ?? null;
  if (claims?.sub && !role) {
    const { data: profile } = await supabase.from('Profile').select('role, is_active').eq('id', claims.sub).maybeSingle();
    role = profile?.is_active ? profile.role : null;
  }
  return { response, user: claims?.sub && role ? { id: claims.sub, role } : null };
}
