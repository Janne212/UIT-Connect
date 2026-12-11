'use client'

import type { FormEvent } from 'react'
import Button from '../button/button'
import Tag from '../badge/tag'
import FormField from '../formfield/formfield'
import SearchInput from '../input/search'
import MultiSelect from '../input/multi-select'
import Select, { type SelectOption } from '../input/select'

export interface FilterSelect {
  key: string
  label: string
  options: SelectOption[]
  placeholder: string
  /** U-19: chọn nhiều giá trị (giá trị là mảng) */
  multiple?: boolean
  /** U-87: ô chọn nhiều có ô tìm kiếm ở đầu danh sách; chữ mờ của ô tìm kiếm */
  searchPlaceholder?: string
}

export type FilterValue = string | string[]

/** Một bộ lọc đã áp dụng; value có khi bộ lọc chọn nhiều (mỗi giá trị một thẻ, bỏ từng giá trị) */
export interface AppliedFilter {
  key: string
  label: string
  value?: string
}

export interface FilterPanelProps {
  query: string
  onQueryChange: (value: string) => void
  searchPlaceholder?: string
  /** 4 ô chọn: Lĩnh vực, Công nghệ, Trạng thái/Phân loại, Sắp xếp */
  selects: FilterSelect[]
  values: Record<string, FilterValue>
  onValueChange: (key: string, value: FilterValue) => void
  /** Các bộ lọc ĐÃ áp dụng (hiện thành thẻ có nút x ở dòng "Đang lọc") */
  appliedLabels: AppliedFilter[]
  onRemoveApplied: (key: string, value?: string) => void
  onApply: () => void
  className?: string
}

/**
 * Khung tìm kiếm + bộ lọc (trang Danh sách bài toán / sản phẩm).
 * Dòng "Đang lọc" chỉ hiện những bộ lọc người dùng đã áp dụng.
 * Trên điện thoại chỉ còn ô tìm kiếm (Enter để tìm).
 */
export default function FilterPanel({
  query,
  onQueryChange,
  searchPlaceholder = 'Nhập tên bài toán hoặc tên doanh nghiệp…',
  selects,
  values,
  onValueChange,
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
      className={`rounded-card border border-line bg-white p-3 shadow-card sm:p-4 ${className}`}
    >
      <FormField label="Tìm kiếm" htmlFor="filter-q" className="[&_label]:sr-only sm:[&_label]:not-sr-only">
        <SearchInput
          id="filter-q"
          inputSize="sm"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={searchPlaceholder}
        />
      </FormField>
      <div className="mt-3 hidden gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-4">
        {selects.map((s) => (
          <FormField key={s.key} label={s.label} htmlFor={`filter-${s.key}`}>
            {s.multiple ? (
              <MultiSelect
                id={`filter-${s.key}`}
                inputSize="sm"
                placeholder={s.placeholder}
                options={s.options}
                value={asArray(values[s.key])}
                onChange={(v) => onValueChange(s.key, v)}
                searchable={!!s.searchPlaceholder}
                searchPlaceholder={s.searchPlaceholder}
              />
            ) : (
              <Select
                id={`filter-${s.key}`}
                inputSize="sm"
                placeholder={s.placeholder}
                options={s.options}
                value={typeof values[s.key] === 'string' ? (values[s.key] as string) : ''}
                onChange={(e) => onValueChange(s.key, e.target.value)}
              />
            )}
          </FormField>
        ))}
      </div>
      <div className="mt-3 hidden flex-col gap-3 border-t border-line-2 pt-3 sm:flex lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-h-8 flex-wrap items-center gap-2">
          <span className="mr-1 text-caption font-semibold text-text-2">Đang lọc</span>
          {appliedLabels.length === 0 ? (
            <span className="text-caption text-muted">Chưa áp dụng bộ lọc nào</span>
          ) : (
            appliedLabels.map((a) => (
              <Tag
                key={a.value === undefined ? a.key : `${a.key}:${a.value}`}
                variant="active"
                size="md"
                onRemove={() => onRemoveApplied(a.key, a.value)}
              >
                {a.label}
              </Tag>
            ))
          )}
        </div>
        <Button type="submit" size="sm" className="shrink-0">
          Áp dụng bộ lọc
        </Button>
      </div>
    </form>
  )
}

const asArray = (v: FilterValue | undefined) => (Array.isArray(v) ? v : v ? [v] : [])
