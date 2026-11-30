import { Suspense } from 'react';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { listFaculties } from '@/lib/queries/catalog';
import { ActionForm, Field, SelectField } from '@/components/forms/action-form';
import { Loading, PageTitle } from '@/components/ui';
import { saveProfileAction } from '../account-actions';

// Hồ sơ cá nhân ("Profile"). contact_email/phone là thông tin công khai theo schema v1.1; email đăng nhập nằm ở auth.users.
export default function ProfilePage() {
  return <Suspense fallback={<Loading />}><ProfileForm /></Suspense>;
}

async function ProfileForm() {
  const profile = await requireRole();
  const faculties = await listFaculties(await createClient());
  return (
    <>
      <PageTitle>Hồ sơ của tôi</PageTitle>
      {profile.student_code && <p className="mb-3 text-sm text-gray-600">MSSV: {profile.student_code}</p>}
      <div className="max-w-2xl">
        <ActionForm action={saveProfileAction} submitLabel="Lưu hồ sơ">
          <Field label="Họ và tên" name="full_name" required defaultValue={profile.full_name} />
          <Field label="Giới thiệu một dòng (tối đa 160 ký tự)" name="headline" defaultValue={profile.headline} />
          <Field label="Ảnh đại diện (liên kết)" name="avatar_url" type="url" defaultValue={profile.avatar_url} />
          {(profile.role === 'student' || profile.role === 'lecturer') && (
            <SelectField label="Khoa" name="faculty_id" defaultValue={profile.faculty_id}
              options={faculties.map((f) => ({ value: f.id, label: f.name }))} />
          )}
          {profile.role === 'student' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Chuyên ngành" name="major" defaultValue={profile.major} />
              <Field label="Khóa" name="cohort" defaultValue={profile.cohort} />
            </div>
          )}
          {profile.role === 'lecturer' && <Field label="Học hàm / học vị (VD: TS., ThS.)" name="academic_title" defaultValue={profile.academic_title} />}
          <Field label="Giới thiệu bản thân (tối đa 2000 ký tự)" name="bio" textarea defaultValue={profile.bio} />
          <Field label="GitHub" name="github_url" type="url" defaultValue={profile.github_url} />
          <Field label="Portfolio" name="portfolio_url" type="url" defaultValue={profile.portfolio_url} />
          <fieldset className="space-y-3 rounded border p-3">
            <legend className="px-1 text-sm font-medium">Liên hệ (người dùng đã đăng nhập đều thấy; mặc định là email đăng ký — xóa nếu không muốn chia sẻ)</legend>
            <Field label="Email liên hệ" name="contact_email" type="email" defaultValue={profile.contact_email} />
            <Field label="Số điện thoại" name="phone" defaultValue={profile.phone} />
          </fieldset>
        </ActionForm>
      </div>
    </>
  );
}
