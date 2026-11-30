'use client';

import { useState } from 'react';
import { ActionForm, Field, FieldError, SelectField } from '@/components/forms/action-form';
import { signUp } from '../actions';

// Mỗi ô là một khóa metadata mà trigger handle_new_user (schema logic) đọc khi tạo "Profile" / "Company"
export function RegisterForm({ faculties }: { faculties: Array<{ code: string; name: string }> }) {
  const [role, setRole] = useState<'student' | 'company'>('student');
  return (
    <ActionForm action={signUp} submitLabel="Đăng ký" pendingLabel="Đang tạo tài khoản…">
      <fieldset>
        <legend className="text-sm font-medium">Loại tài khoản</legend>
        <div className="mt-1 flex gap-4 text-sm">
          <label><input type="radio" name="role" value="student" checked={role === 'student'} onChange={() => setRole('student')} /> Sinh viên</label>
          <label><input type="radio" name="role" value="company" checked={role === 'company'} onChange={() => setRole('company')} /> Doanh nghiệp</label>
        </div>
      </fieldset>
      <Field label={role === 'company' ? 'Họ tên người đại diện' : 'Họ và tên'} name="full_name" required />
      <Field label={role === 'student' ? 'Email (sinh viên UIT dùng email @gm.uit.edu.vn để tự nhận MSSV)' : 'Email'} name="email" type="email" required />
      <Field label="Mật khẩu (tối thiểu 6 ký tự)" name="password" type="password" required />
      <Field label="Số điện thoại" name="phone" />
      {role === 'student' ? (
        <>
          <SelectField label="Khoa" name="faculty_code" options={faculties.map((f) => ({ value: f.code, label: f.name }))} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Chuyên ngành" name="major" />
            <Field label="Khóa (vd K19)" name="cohort" />
          </div>
        </>
      ) : (
        <fieldset className="space-y-3 rounded border p-3">
          <legend className="px-1 text-sm font-medium">Doanh nghiệp (có thể bổ sung sau ở Hồ sơ doanh nghiệp)</legend>
          <Field label="Tên doanh nghiệp (2–200 ký tự)" name="company_name" />
          <Field label="Website" name="website" type="url" placeholder="https://" />
        </fieldset>
      )}
      <label className="block text-sm"><input type="checkbox" name="accepted_terms" /> Tôi đồng ý điều khoản sử dụng và chính sách bảo mật</label>
      <FieldError name="accepted_terms" />
    </ActionForm>
  );
}
