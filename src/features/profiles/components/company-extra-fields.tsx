'use client'

import { useState, type KeyboardEvent } from 'react'
import EditableTagList from '@/components/ui/edit-profile-panel/editable-tag-list'
import Icon from '@/components/ui/icon/icon'
import TextInput from '@/components/ui/input/text'
import type { Company } from '@/types'

const removeBtn =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger-soft hover:text-danger'

/** Nhập "Năng lực & Dịch vụ": nhiều nhóm, mỗi nhóm có tên nhóm + danh sách thẻ */
export function CapabilitiesEditor({
  value,
  onChange,
}: {
  value: Company['capabilities']
  onChange: (v: Company['capabilities']) => void
}) {
  const update = (i: number, patch: Partial<Company['capabilities'][number]>) =>
    onChange(value.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  return (
    <div>
      <p className="mb-2 text-caption font-semibold text-text-2">Năng lực & Dịch vụ</p>
      <div className="flex flex-col gap-3">
        {value.map((c, i) => (
          <div key={i} className="rounded-control border border-line-2 p-3">
            <div className="mb-2 flex items-center gap-2">
              <TextInput
                inputSize="sm"
                value={c.label}
                onChange={(e) => update(i, { label: e.target.value })}
                placeholder="Tên nhóm năng lực, ví dụ: Công nghệ chính"
                aria-label="Tên nhóm năng lực"
              />
              <button
                type="button"
                aria-label={`Xóa nhóm ${c.label}`}
                onClick={() => onChange(value.filter((_, j) => j !== i))}
                className={removeBtn}
              >
                <Icon name="x" size={14} />
              </button>
            </div>
            <EditableTagList label="Các mục" value={c.items} onChange={(items) => update(i, { items })} />
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange([...value, { label: '', items: [] }])}
        className="mt-3 flex items-center gap-2 text-body font-medium text-text hover:text-brand"
      >
        <Icon name="plus" size={15} /> Thêm nhóm năng lực
      </button>
    </div>
  )
}

/**
 * Định hướng hợp tác - cùng kiểu với "Kinh nghiệm & Hoạt động" của hồ sơ sinh viên:
 * mục đã có hiện dạng chữ (nhãn | tiêu đề + mô tả | nút X), dòng cuối để nhập mục mới.
 * Enter trong ô nhập chỉ thêm mục, không lưu cả hồ sơ.
 * U-45: form truyền `draft` / `onDraftChange` để mục đang gõ dở (chưa bấm "Thêm") vẫn được lưu cùng hồ sơ.
 */
export function DirectionsEditor({
  value,
  onChange,
  draft: draftProp,
  onDraftChange,
}: {
  value: Company['directions']
  onChange: (v: Company['directions']) => void
  draft?: Company['directions'][number]
  onDraftChange?: (d: Company['directions'][number]) => void
}) {
  const empty = { label: '', title: '', description: '' }
  const [ownDraft, setOwnDraft] = useState(empty)
  const draft = draftProp ?? ownDraft
  const setDraft = (fn: (d: typeof draft) => typeof draft) => {
    const next = fn(draft)
    if (onDraftChange) onDraftChange(next)
    else setOwnDraft(next)
  }
  const add = () => {
    if (!draft.title.trim()) return
    onChange([
      ...value,
      { label: draft.label.trim(), title: draft.title.trim(), description: draft.description.trim() },
    ])
    setDraft(() => empty)
  }
  const onEnter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    add()
  }
  return (
    <div>
      <p className="mb-1 text-caption font-semibold text-text-2">Định hướng hợp tác</p>
      {value.map((d, i) => (
        <div
          key={i}
          className="grid gap-2 border-t border-line-2 py-4 sm:grid-cols-[130px_minmax(0,1fr)_auto] sm:gap-6"
        >
          <p className="text-caption font-bold text-text-strong uppercase">{d.label}</p>
          <div>
            <p className="font-heading text-subtitle font-semibold text-ink">{d.title}</p>
            {d.description && <p className="mt-1 text-small leading-6 text-text-3">{d.description}</p>}
          </div>
          <button
            type="button"
            aria-label={`Xóa ${d.title}`}
            onClick={() => onChange(value.filter((_, j) => j !== i))}
            className={`${removeBtn} self-start`}
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
      <div className="grid gap-2 border-t border-line-2 py-4 sm:grid-cols-[130px_minmax(0,1fr)] sm:gap-6">
        <input
          value={draft.label}
          onChange={(e) => setDraft((x) => ({ ...x, label: e.target.value }))}
          onKeyDown={onEnter}
          placeholder="Thêm nhãn"
          aria-label="Nhãn định hướng mới"
          className="h-7 bg-transparent text-caption font-bold text-text uppercase outline-none placeholder:font-semibold placeholder:normal-case placeholder:text-muted"
        />
        <div className="flex flex-col gap-1">
          <input
            value={draft.title}
            onChange={(e) => setDraft((x) => ({ ...x, title: e.target.value }))}
            onKeyDown={onEnter}
            placeholder="Tên định hướng"
            aria-label="Tên định hướng mới"
            className="bg-transparent font-heading text-subtitle font-semibold text-ink outline-none placeholder:text-text-3"
          />
          <input
            value={draft.description}
            onChange={(e) => setDraft((x) => ({ ...x, description: e.target.value }))}
            onKeyDown={onEnter}
            placeholder="Mô tả ngắn"
            aria-label="Mô tả định hướng mới"
            className="bg-transparent text-small text-text outline-none placeholder:text-muted"
          />
        </div>
      </div>
      <button
        type="button"
        onClick={add}
        className="flex items-center gap-3 text-body font-medium text-text hover:text-brand"
      >
        <Icon name="plus" size={16} /> Thêm định hướng mới
      </button>
    </div>
  )
}
