import { Suspense } from 'react';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getMyCompany } from '@/lib/queries/companies';
import { ActionForm, Field } from '@/components/forms/action-form';
import { Loading, PageTitle } from '@/components/ui';
import { saveCompanyAction } from '../account-actions';

// Hồ sơ doanh nghiệp — 1 tài khoản = 1 công ty ("Company".owner_id); bắt buộc có trước khi đăng bài toán
export default function CompanyPage() {
  return <Suspense fallback={<Loading />}><CompanyForm /></Suspense>;
}

async function CompanyForm() {
  const profile = await requireRole('company');
  const c = await getMyCompany(await createClient(), profile.id);
  return (
    <>
      <PageTitle>Hồ sơ doanh nghiệp</PageTitle>
      <div className="max-w-2xl">
        <ActionForm action={saveCompanyAction} submitLabel="Lưu hồ sơ">
          <Field label="Tên doanh nghiệp (2–200 ký tự)" name="name" required defaultValue={c?.name} />
          <Field label="Mô tả ngắn (tối đa 200 ký tự)" name="short_description" defaultValue={c?.short_description} />
          <Field label="Email liên hệ công khai" name="contact_email" type="email" required defaultValue={c?.contact_email} />
          <Field label="Số điện thoại" name="phone" defaultValue={c?.phone} />
          <Field label="Website" name="website" type="url" placeholder="https://" defaultValue={c?.website} />
          <Field label="Logo (liên kết)" name="logo_url" type="url" placeholder="https://" defaultValue={c?.logo_url} />
          <Field label="Hợp tác với UIT từ năm" name="partner_since_year" type="number" min={1990} max={2100} defaultValue={c?.partner_since_year} />
          <Field label="Giới thiệu (tối đa 5000 ký tự)" name="description" textarea rows={5} defaultValue={c?.description} />
          <fieldset className="space-y-3 rounded border p-3">
            <legend className="px-1 text-sm font-medium">Người đại diện</legend>
            <Field label="Họ tên" name="representative_name" defaultValue={c?.representative_name} />
            <Field label="Chức vụ" name="representative_title" defaultValue={c?.representative_title} />
            <Field label="Email" name="representative_email" type="email" defaultValue={c?.representative_email} />
            <Field label="Số điện thoại" name="representative_phone" defaultValue={c?.representative_phone} />
            <Field label="Website / LinkedIn" name="representative_website" type="url" defaultValue={c?.representative_website} />
          </fieldset>
        </ActionForm>
      </div>
    </>
  );
}
