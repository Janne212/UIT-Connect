import Link from 'next/link';
import { Suspense } from 'react';
import { createClient } from '@/lib/supabase/server';
import { listFaculties } from '@/lib/queries/catalog';
import { Loading } from '@/components/ui';
import { RegisterForm } from './register-form';

// Đăng ký: chỉ Sinh viên hoặc Doanh nghiệp tự đăng ký (giảng viên/admin do quản trị cấp).
// Danh mục khoa đọc được khi chưa đăng nhập (policy faculty_read cho anon trong schema logic).
export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">Đăng ký tài khoản</h1>
      <Suspense fallback={<Loading />}><Form /></Suspense>
      <p className="mt-4 text-sm">Đã có tài khoản? <Link href="/login" className="underline">Đăng nhập</Link></p>
    </>
  );
}

async function Form() {
  const faculties = await listFaculties(await createClient()).catch(() => []);
  return <RegisterForm faculties={faculties} />;
}
