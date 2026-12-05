'use client'

import type { FormEvent } from 'react'
import Button from '../button/button'
import Tag from '../badge/tag'
import FormField from '../formfield/formfield'
import SearchInput from '../input/search'
import Select, { type SelectOption } from '../input/select'

export interface FilterSelect {
  key: string
  label: string
  options: SelectOption[]
  placeholder: string
}

export interface FilterPanelProps {
  query: string
  onQueryChange: (value: string) => void
  searchPlaceholder?: string
  /** 4 ô chọn: Lĩnh vực, Kỹ năng, Trạng thái/Phân loại, Sắp xếp */
  selects: FilterSelect[]
  values: Record<string, string>
  onValueChange: (key: string, value: string) => void
  /** Chip lĩnh vực chọn nhanh ở dòng "Đang lọc" */
  quickChips: string[]
  activeChips: string[]
  onToggleChip: (chip: string) => void
  /** Nhãn của các bộ lọc đang bật (hiện thành chip có nút x) */
  appliedLabels: { key: string; label: string }[]
  onRemoveApplied: (key: string) => void
  onApply: () => void
  className?: string
}

/** Khung tìm kiếm + bộ lọc (Figma: section · Tìm kiếm trên trang Danh sách bài toán / sản phẩm) */
export default function FilterPanel({
  query,
  onQueryChange,
  searchPlaceholder = 'Nhập tên bài toán hoặc tên doanh nghiệp…',
  selects,
  values,
  onValueChange,
  quickChips,
  activeChips,
  onToggleChip,
  appliedLabels,
  onRemoveApplied,
  onApply,
  className = '',
}: FilterPanelProps) {
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onApply()
  }
  return (
    <form
      onSubmit={submit}
      role="search"
      className={`rounded-card border border-line bg-white p-5 shadow-card ${className}`}
    >
      <FormField label="Tìm kiếm" htmlFor="filter-q">
        <SearchInput
          id="filter-q"
          inputSize="sm"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={searchPlaceholder}
        />
      </FormField>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {selects.map((s) => (
          <FormField key={s.key} label={s.label} htmlFor={`filter-${s.key}`}>
            <Select
              id={`filter-${s.key}`}
              inputSize="sm"
              options={[{ value: '', label: s.placeholder }, ...s.options]}
              value={values[s.key] ?? ''}
              onChange={(e) => onValueChange(s.key, e.target.value)}
              className={values[s.key] ? '' : 'text-muted'}
            />
          </FormField>
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-3 border-t border-line-2 pt-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-caption font-semibold text-text-2">Đang lọc</span>
          {appliedLabels.map((a) => (
            <Tag
              key={a.key}
              variant="active"
              size="md"
              onRemove={() => onRemoveApplied(a.key)}
              className="bg-brand-soft"
            >
              {a.label}
            </Tag>
          ))}
          {quickChips
            .filter((c) => !appliedLabels.some((a) => a.label === c))
            .map((c) => (
              <Tag
                key={c}
                size="md"
                variant={activeChips.includes(c) ? 'active' : 'default'}
                onClick={() => onToggleChip(c)}
                onRemove={activeChips.includes(c) ? () => onToggleChip(c) : undefined}
              >
                {c}
              </Tag>
            ))}
        </div>
        <Button type="submit" className="shrink-0">
          Áp dụng bộ lọc
        </Button>
      </div>
    </form>
  )
}
