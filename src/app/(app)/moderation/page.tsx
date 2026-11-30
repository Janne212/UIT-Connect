import Link from 'next/link';
import { Suspense } from 'react';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getStaffDashboard } from '@/lib/queries/dashboard';
import { listReasonOptions } from '@/lib/queries/catalog';
import { POST_TYPE_LABEL } from '@/lib/constants';
import { formatDateTime } from '@/lib/utils';
import { ActionForm, Field, SelectField } from '@/components/forms/action-form';
import { Card, Empty, Loading, PageTitle } from '@/components/ui';
import { reviewPostAction } from './actions';

// Duyệt bài đăng (giảng viên/điều phối, admin): sắp theo hạn duyệt, hiện số ngày chờ / còn lại.
// Từ chối phải chọn lý do ("ReasonOption" post_rejection) + ghi chú, và quyết định có cho gửi duyệt lại không.
export default function ModerationPage() {
  return <Suspense fallback={<Loading />}><Queue /></Suspense>;
}

async function Queue() {
  await requireRole('lecturer', 'admin');
  const db = await createClient();
  const [{ moderation }, reasons] = await Promise.all([getStaffDashboard(db), listReasonOptions(db, 'post_rejection')]);
  return (
    <>
      <PageTitle>Duyệt bài đăng ({moderation.length})</PageTitle>
      {moderation.length === 0 ? <Empty>Không có bài cần duyệt</Empty> : (
        <div className="space-y-3">
          {moderation.map((m) => m.post_id && (
            <Card key={m.post_id}>
              <p className="font-medium">
                <Link href={m.post_type === 'business_problem' ? `/problems/${m.post_id}` : `/portfolio/${m.post_id}`} className="underline">{m.title}</Link>
                <span className="ml-2 text-xs text-gray-600">
                  {m.post_code} · {m.post_type && POST_TYPE_LABEL[m.post_type]} · {m.owner_name ?? m.author_name} · lần gửi {String(m.submission_no ?? 1).padStart(2, '0')}
                </span>
              </p>
              <p className="mb-2 text-xs text-gray-600">
                Gửi {formatDateTime(m.submitted_at)} (chờ {m.waiting_days} ngày) · hạn duyệt {formatDateTime(m.expires_at)}
                <span className={m.days_left <= 1 ? 'font-semibold text-red-700' : ''}> (còn {m.days_left} ngày)</span>
              </p>
              <ActionForm action={reviewPostAction} submitLabel="Xác nhận">
                <input type="hidden" name="postId" value={m.post_id} />
                <fieldset className="flex gap-3 text-sm">
                  <legend className="sr-only">Quyết định</legend>
                  <label><input type="radio" name="decision" value="approve" /> Duyệt</label>
                  <label><input type="radio" name="decision" value="reject" /> Từ chối</label>
                </fieldset>
                <div className="grid gap-3 sm:grid-cols-2">
                  <SelectField label="Lý do từ chối" name="reasonOptionId" options={reasons.map((r) => ({ value: r.id, label: r.label }))} />
                  <Field label="Ghi chú lý do (bắt buộc khi từ chối)" name="reasonNote" />
                </div>
                <label className="block text-sm"><input type="checkbox" name="allowResubmit" defaultChecked /> Cho phép chỉnh sửa và gửi duyệt lại</label>
              </ActionForm>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
