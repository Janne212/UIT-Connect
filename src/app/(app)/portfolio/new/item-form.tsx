'use client';

import { useState } from 'react';
import { ActionForm, Field, FieldError, SelectField } from '@/components/forms/action-form';
import { PROJECT_FORM_LABEL, TAG_KIND_LABEL } from '@/lib/constants';
import type { ActionState, ItemType, Tag, TagKind } from '@/types';

export type TeamOption = {
  id: string;
  name: string;
  members: Array<{ id: string; full_name: string }>;
  projects: Array<{ id: string; title: string }>;
};

export type ItemDefaults = {
  post_type: ItemType; team_id: string; parent_id: string | null; title: string; summary: string; description: string;
  project_form: string | null; cover_image_url: string | null; started_on: string | null; finished_on: string | null;
  paper_application: string | null; advisor_id: string | null; links: string; highlights: string;
  tag_ids: number[]; member_ids: string[];
};

// Form "Thêm / sửa project, product hoặc paper" — mỗi ô ánh xạ cột Post / PortfolioItem / PostTag / ItemMember / PostContentItem
export function PortfolioItemForm({ teams, tags, lecturers, action, defaults, submitLabel = 'Publish' }: {
  teams: TeamOption[]; tags: Tag[]; lecturers: Array<{ id: string; full_name: string; academic_title: string | null }>;
  action: (s: ActionState, f: FormData) => Promise<ActionState>; defaults?: ItemDefaults; submitLabel?: string;
}) {
  const editing = !!defaults;
  const [type, setType] = useState<ItemType>(defaults?.post_type ?? 'project');
  const [teamId, setTeamId] = useState(defaults?.team_id ?? teams[0]?.id ?? '');
  const team = teams.find((t) => t.id === teamId);
  const groups = (['field', 'skill', 'programming_language', 'technology'] as TagKind[])
    .map((k) => ({ kind: k, tags: tags.filter((t) => t.tag_kind === k) })).filter((g) => g.tags.length);

  return (
    <ActionForm action={action} submitLabel={submitLabel} pendingLabel="Đang gửi…">
      <fieldset disabled={editing}>
        <legend className="text-sm font-medium">Loại nội dung <span className="text-red-700">*</span></legend>
        <div className="mt-1 flex gap-4 text-sm">
          {(['project', 'product', 'paper'] as const).map((k) => (
            <label key={k}><input type="radio" name="post_type" value={k} checked={type === k} onChange={() => setType(k)} /> {k}</label>
          ))}
        </div>
      </fieldset>
      {editing && <input type="hidden" name="post_type" value={type} />}

      <div>
        <label htmlFor="f-team_id" className="block text-sm font-medium">Nhóm đăng <span className="text-red-700">*</span></label>
        <select id="f-team_id" name="team_id" value={teamId} disabled={editing} onChange={(e) => setTeamId(e.target.value)}
          className="mt-1 w-full rounded border px-3 py-2 text-sm">
          {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        {editing && <input type="hidden" name="team_id" value={teamId} />}
        <FieldError name="team_id" />
      </div>

      {type !== 'project' && !editing && (
        <SelectField key={teamId} label="Thuộc project (không bắt buộc)" name="parent_id"
          options={(team?.projects ?? []).map((p) => ({ value: p.id, label: p.title }))}
          placeholder={team?.projects.length ? '— Đứng riêng —' : 'Nhóm chưa có project nào'} />
      )}

      <Field label="Tiêu đề (3–250 ký tự)" name="title" required defaultValue={defaults?.title} />
      <Field label="Mô tả tóm tắt (10–1000 ký tự)" name="summary" textarea rows={3} required defaultValue={defaults?.summary} />
      <Field label="Mô tả chi tiết (tối thiểu 30 ký tự)" name="description" textarea rows={6} required defaultValue={defaults?.description} />
      {type === 'project' && (
        <SelectField label="Hình thức" name="project_form" defaultValue={defaults?.project_form}
          options={Object.entries(PROJECT_FORM_LABEL).map(([value, label]) => ({ value, label }))} />
      )}
      <Field label="Ảnh bìa (liên kết)" name="cover_image_url" type="url" placeholder="https://" defaultValue={defaults?.cover_image_url} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Bắt đầu" name="started_on" type="date" defaultValue={defaults?.started_on} />
        <Field label="Kết thúc" name="finished_on" type="date" defaultValue={defaults?.finished_on} />
      </div>
      {type === 'paper' && <Field label="Ứng dụng thực tiễn (tối đa 3000 ký tự)" name="paper_application" textarea defaultValue={defaults?.paper_application} />}
      {type === 'project' && (
        <SelectField label="Giảng viên hướng dẫn" name="advisor_id" defaultValue={defaults?.advisor_id}
          options={lecturers.map((l) => ({ value: l.id, label: [l.academic_title, l.full_name].filter(Boolean).join(' ') }))} />
      )}
      <Field label="Liên kết (mỗi dòng: Nhãn | https://…, tối đa 10)" name="links" textarea rows={3} defaultValue={defaults?.links}
        placeholder={'Mã nguồn | https://github.com/…\nhttps://demo.example.com'} />
      <Field label="Kết quả nổi bật (mỗi dòng: chỉ số | tiêu đề | mô tả)" name="highlights" textarea rows={3} defaultValue={defaults?.highlights}
        placeholder={'92% | Độ chính xác\n40ms | Độ trễ trung bình'} />

      {groups.map((g) => (
        <fieldset key={g.kind} className="text-sm">
          <legend className="font-medium">{TAG_KIND_LABEL[g.kind]}</legend>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
            {g.tags.map((t) => <label key={t.id}><input type="checkbox" name="tag_ids" value={t.id} defaultChecked={defaults?.tag_ids.includes(t.id)} /> {t.name}</label>)}
          </div>
        </fieldset>
      ))}
      <FieldError name="tag_ids" />

      <fieldset key={teamId} className="text-sm">
        <legend className="font-medium">Tác giả (thành viên đang hoạt động của nhóm)</legend>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
          {(team?.members ?? []).map((m) => (
            <label key={m.id}><input type="checkbox" name="member_ids" value={m.id} defaultChecked={defaults?.member_ids.includes(m.id)} /> {m.full_name}</label>
          ))}
        </div>
        <FieldError name="member_ids" />
      </fieldset>
    </ActionForm>
  );
}
