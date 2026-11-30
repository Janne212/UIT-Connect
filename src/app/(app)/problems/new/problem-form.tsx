import { ActionForm, Field, FieldError, SelectField } from '@/components/forms/action-form';
import { COLLABORATION_TYPE_LABEL, TAG_KIND_LABEL } from '@/lib/constants';
import type { ActionState, Tag, TagKind } from '@/types';

export type ProblemDefaults = {
  title: string; summary: string; description: string; collaboration_type: string; deadline_on: string;
  team_size_min: number | null; team_size_max: number | null; funding_amount_vnd: number | null; estimated_duration_days: number | null;
  background: string; constraints: string; requirements: string; deliverables: string; benefits: string; tag_ids: number[];
};

// Form "Đăng / sửa bài toán" — ánh xạ Post + BusinessProblem + PostTag + PostContentItem (requirement / deliverable / benefit)
export function ProblemForm({ tags, action, defaults, submitLabel = 'Publish' }: {
  tags: Tag[]; action: (s: ActionState, f: FormData) => Promise<ActionState>; defaults?: ProblemDefaults; submitLabel?: string;
}) {
  const groups = (['field', 'skill', 'programming_language', 'technology'] as TagKind[])
    .map((k) => ({ kind: k, tags: tags.filter((t) => t.tag_kind === k) })).filter((g) => g.tags.length);
  return (
    <ActionForm action={action} submitLabel={submitLabel} pendingLabel="Đang gửi…">
      <Field label="Tên bài toán (3–250 ký tự)" name="title" required defaultValue={defaults?.title} />
      <Field label="Tóm tắt (10–1000 ký tự)" name="summary" textarea rows={3} required defaultValue={defaults?.summary} />
      <Field label="Mô tả vấn đề (tối thiểu 30 ký tự)" name="description" textarea rows={6} required defaultValue={defaults?.description} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField label="Hình thức hợp tác" name="collaboration_type" required defaultValue={defaults?.collaboration_type}
          options={Object.entries(COLLABORATION_TYPE_LABEL).map(([value, label]) => ({ value, label }))} />
        <Field label="Thời hạn nhận hồ sơ" name="deadline_on" type="date" required defaultValue={defaults?.deadline_on} />
        <Field label="Quy mô nhóm tối thiểu (mặc định 3)" name="team_size_min" type="number" min={1} max={50} defaultValue={defaults?.team_size_min} />
        <Field label="Quy mô nhóm tối đa (mặc định 5)" name="team_size_max" type="number" min={1} max={50} defaultValue={defaults?.team_size_max} />
        <Field label="Kinh phí hỗ trợ (VNĐ)" name="funding_amount_vnd" type="number" min={0} step={1000} defaultValue={defaults?.funding_amount_vnd} />
        <Field label="Ước lượng thời gian thực hiện (ngày, 1–730)" name="estimated_duration_days" type="number" min={1} max={730} defaultValue={defaults?.estimated_duration_days} />
      </div>
      <Field label="Yêu cầu (mỗi dòng: Tiêu đề | mô tả)" name="requirements" textarea rows={3} defaultValue={defaults?.requirements}
        placeholder={'Thành thạo Python | ưu tiên có kinh nghiệm FastAPI\nBiết Docker'} />
      <Field label="Sản phẩm bàn giao (mỗi dòng: Tiêu đề | mô tả)" name="deliverables" textarea rows={3} defaultValue={defaults?.deliverables} />
      <Field label="Quyền lợi (mỗi dòng: Tiêu đề | mô tả)" name="benefits" textarea rows={3} defaultValue={defaults?.benefits} />
      <fieldset className="space-y-3 rounded border p-3">
        <legend className="px-1 text-sm font-medium">Thông tin mở rộng (không bắt buộc)</legend>
        <Field label="Bối cảnh" name="extra.background" textarea defaultValue={defaults?.background} />
        <Field label="Ràng buộc kỹ thuật" name="extra.constraints" textarea defaultValue={defaults?.constraints} />
      </fieldset>
      {groups.map((g) => (
        <fieldset key={g.kind} className="text-sm">
          <legend className="font-medium">{TAG_KIND_LABEL[g.kind]}</legend>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
            {g.tags.map((t) => <label key={t.id}><input type="checkbox" name="tag_ids" value={t.id} defaultChecked={defaults?.tag_ids.includes(t.id)} /> {t.name}</label>)}
          </div>
        </fieldset>
      ))}
      <FieldError name="tag_ids" />
    </ActionForm>
  );
}
