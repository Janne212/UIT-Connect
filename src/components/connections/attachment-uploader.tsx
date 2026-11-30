'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { CONNECTION_BUCKET, POST_BUCKET } from '@/lib/constants';
import { sanitizeFileName } from '@/lib/utils';
import { recordAttachmentAction } from '@/app/(app)/connections/actions';

type Kind = 'post_file' | 'proposal' | 'deliverable' | 'termination_agreement' | 'handover_photo';

// Tải tệp thẳng từ trình duyệt lên bucket private rồi ghi dòng "Attachment".
//  target 'post'       -> post-attachments/{postId}/…       (tệp minh chứng của bài đăng)
//  target 'connection' -> connection-attachments/{connId}/… (đề xuất, bàn giao, biên bản…)
// Giới hạn MIME/dung lượng lấy từ SystemSetting; trigger DB kiểm tra lại.
export function AttachmentUploader({ target, targetId, kind, label, maxMb, allowedMime }: {
  target: 'post' | 'connection'; targetId: string; kind: Kind; label: string; maxMb: number; allowedMime: string[];
}) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function onUpload(file: File | undefined) {
    if (!file) return;
    if (file.size > maxMb * 1024 * 1024) return setMessage({ ok: false, text: `Tệp tối đa ${maxMb} MB` });
    if (allowedMime.length && !allowedMime.includes(file.type)) return setMessage({ ok: false, text: 'Định dạng tệp không được phép' });
    startTransition(async () => {
      const path = `${targetId}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
      const up = await createClient().storage.from(target === 'post' ? POST_BUCKET : CONNECTION_BUCKET)
        .upload(path, file, { contentType: file.type });
      if (up.error) return setMessage({ ok: false, text: 'Tải tệp thất bại, hãy thử lại' });
      const res = await recordAttachmentAction({
        target, targetId, kind, storagePath: path, fileName: file.name, mimeType: file.type, sizeBytes: file.size,
        isPublic: target === 'post',
      });
      setMessage(res?.ok ? { ok: true, text: 'Đã đính kèm tệp' } : { ok: false, text: res?.error ?? 'Không lưu được tệp' });
      if (res?.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-1">
      <label className="block text-sm font-medium">
        {label} (tối đa {maxMb} MB)
        <input type="file" disabled={pending} accept={allowedMime.join(',')} onChange={(e) => onUpload(e.target.files?.[0])} className="mt-1 block text-sm" />
      </label>
      {pending && <p className="text-xs text-gray-600">Đang tải lên…</p>}
      {message && <p className={`text-xs ${message.ok ? 'text-green-700' : 'text-red-700'}`}>{message.text}</p>}
    </div>
  );
}
