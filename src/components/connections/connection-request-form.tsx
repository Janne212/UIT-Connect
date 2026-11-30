'use client';

import { useActionState, useRef, useState, startTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { CONNECTION_BUCKET } from '@/lib/constants';
import { sanitizeFileName } from '@/lib/utils';
import { createConnectionRequestAction, recordAttachmentAction } from '@/app/(app)/connections/actions';
import type { ActionState } from '@/types';

type Option = { value: string; label: string };

// Cửa sổ xác nhận "Tạo kết nối" + ô đính kèm đề xuất (proposal).
//  - Sinh viên ở trang bài toán: chọn "Kết nối cá nhân" hoặc "Theo nhóm" (thành viên nào của nhóm cũng gửi được)
//  - Doanh nghiệp ở trang sản phẩm / nhóm / hồ sơ sinh viên: chọn bài toán của mình, thư ngỏ >= 10 ký tự
// Luồng: Submit -> RPC tạo yêu cầu (chờ phản hồi) -> có tệp thì tải thẳng lên Storage {id}/…
//        -> ghi "Attachment" -> chuyển tới trang kết nối. Hủy -> không tạo gì.
export function ConnectionRequestForm(props: {
  mode: 'student' | 'company';
  problemId?: string;
  teamId?: string;
  applicantId?: string;
  itemId?: string;
  teamOptions?: Option[];
  itemOptions?: Option[];
  problemOptions?: Option[];
  ttlOptions: number[];
  defaultTtl: number;
  maxMb: number;
  allowedMime: string[];
  targetLabel: string;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const canTeam = props.mode === 'company' ? !!props.teamId : (props.teamOptions?.length ?? 0) > 0;
  const [applicantType, setApplicantType] = useState<'team' | 'individual'>(
    props.mode === 'company' ? (props.teamId ? 'team' : 'individual') : canTeam ? 'team' : 'individual');

  const [state, formAction, pending] = useActionState(async (prev: ActionState, fd: FormData): Promise<ActionState> => {
    setUploadError(null);
    if (file && fd.get('attachmentUrl')) return { error: 'Chỉ chọn tệp HOẶC liên kết đề xuất, không chọn cả hai' };
    if (file && file.size > props.maxMb * 1024 * 1024) return { error: `Tệp đề xuất tối đa ${props.maxMb} MB` };
    if (file && props.allowedMime.length && !props.allowedMime.includes(file.type)) return { error: 'Định dạng tệp đề xuất không được phép' };
    const res = await createConnectionRequestAction(prev, fd);
    if (!res?.ok || !res.id) return res;
    if (file) {
      const path = `${res.id}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
      const up = await createClient().storage.from(CONNECTION_BUCKET).upload(path, file, { contentType: file.type });
      if (up.error) {
        setUploadError('Đã gửi yêu cầu nhưng tải tệp đề xuất thất bại. Bạn có thể đính kèm lại ở trang kết nối.');
      } else {
        const rec = await recordAttachmentAction({ target: 'connection', targetId: res.id, kind: 'proposal', label: 'Đề xuất',
          storagePath: path, fileName: file.name, mimeType: file.type, sizeBytes: file.size });
        if (rec?.error) setUploadError(`Đã gửi yêu cầu nhưng chưa lưu được tệp: ${rec.error}`);
      }
    }
    startTransition(() => router.push(`/connections/${res.id}`));
    return res;
  }, null);

  const err = (name: string) => state?.fieldErrors?.[name] && <p className="text-xs text-red-700">{state.fieldErrors[name]}</p>;
  const area = (name: string, label: string, max: number, required = false) => (
    <label className="block text-sm font-medium">
      {label}{required && <span className="text-red-700"> *</span>}
      <textarea name={name} rows={3} maxLength={max} className="mt-1 w-full rounded border px-3 py-2 text-sm" />
      {err(name)}
    </label>
  );

  return (
    <>
      <button type="button" onClick={() => dialogRef.current?.showModal()} className="rounded bg-blue-700 px-4 py-2 text-sm font-medium text-white">
        Tạo kết nối
      </button>
      <dialog ref={dialogRef} className="w-full max-w-xl rounded p-0 backdrop:bg-black/40" aria-labelledby="conn-title">
        <form action={formAction} className="max-h-[85vh] space-y-3 overflow-y-auto p-5">
          <h2 id="conn-title" className="text-lg font-semibold">Xác nhận gửi yêu cầu kết nối</h2>
          <p className="text-sm text-gray-600">{props.targetLabel}</p>

          {props.problemId && <input type="hidden" name="problemId" value={props.problemId} />}
          {props.mode === 'company' && props.teamId && <input type="hidden" name="teamId" value={props.teamId} />}
          {props.mode === 'company' && props.applicantId && <input type="hidden" name="applicantId" value={props.applicantId} />}
          {props.itemId && <input type="hidden" name="itemId" value={props.itemId} />}
          <input type="hidden" name="applicantType" value={applicantType} />

          {props.mode === 'student' && (
            <fieldset className="flex gap-4 text-sm">
              <legend className="mb-1 font-medium">Hình thức kết nối</legend>
              <label><input type="radio" checked={applicantType === 'individual'} onChange={() => setApplicantType('individual')} /> Cá nhân</label>
              <label className={canTeam ? '' : 'text-gray-400'}>
                <input type="radio" disabled={!canTeam} checked={applicantType === 'team'} onChange={() => setApplicantType('team')} /> Theo nhóm
                {!canTeam && ' (bạn chưa thuộc nhóm nào)'}
              </label>
            </fieldset>
          )}
          {props.mode === 'student' && applicantType === 'team' && (
            <><Select name="teamId" label="Nhóm của bạn (gửi thay mặt nhóm)" options={props.teamOptions ?? []} required />{err('teamId')}</>
          )}
          {props.mode === 'student' && (
            <Select name="itemId" label="Sản phẩm giới thiệu (không bắt buộc)" options={props.itemOptions ?? []} />
          )}
          {props.mode === 'company' && (
            <><Select name="problemId" label="Bài toán của bạn" options={props.problemOptions ?? []} required />{err('problemId')}</>
          )}

          {area('message', props.mode === 'company' ? 'Thư ngỏ (tối thiểu 10 ký tự)' : 'Thư ngỏ', 3000, props.mode === 'company')}
          {area('contextGoal', 'Bối cảnh & mục tiêu hợp tác', 5000)}
          {area('technicalProposal', 'Đề xuất kỹ thuật', 5000)}
          {area('resourcesSupport', 'Tài nguyên & hỗ trợ', 3000)}

          <label className="block text-sm font-medium">
            Thời hạn phản hồi <span className="text-red-700">*</span>
            <select name="ttlDays" defaultValue={props.defaultTtl} className="mt-1 w-full rounded border px-3 py-2 text-sm">
              {props.ttlOptions.map((d) => <option key={d} value={d}>{d} ngày</option>)}
            </select>
          </label>

          <fieldset className="space-y-2 rounded border p-3">
            <legend className="px-1 text-sm font-medium">Đề xuất (proposal) — tệp hoặc liên kết</legend>
            <input type="file" aria-label={`Tệp đề xuất (tối đa ${props.maxMb} MB)`} accept={props.allowedMime.join(',')}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
            <input type="url" name="attachmentUrl" placeholder="https://… (Google Drive, GitHub…)" className="w-full rounded border px-3 py-2 text-sm" />
            {err('attachmentUrl')}
          </fieldset>

          {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
          {uploadError && <p role="alert" className="text-sm text-amber-700">{uploadError}</p>}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => dialogRef.current?.close()} className="rounded border px-4 py-2 text-sm">Hủy</button>
            <button type="submit" disabled={pending} className="rounded bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
              {pending ? 'Đang gửi…' : 'Submit'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function Select({ name, label, options, required }: { name: string; label: string; options: Option[]; required?: boolean }) {
  return (
    <label className="block text-sm font-medium">
      {label}{required && <span className="text-red-700"> *</span>}
      <select name={name} className="mt-1 w-full rounded border px-3 py-2 text-sm" defaultValue={options.length === 1 ? options[0].value : ''}>
        <option value="">— Chọn —</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
