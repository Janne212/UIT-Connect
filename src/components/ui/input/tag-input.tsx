'use client'

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import Tag from '../badge/tag'
import Icon from '../icon/icon'
import { dropdownItemClass, dropdownMotion, dropdownPanelClass, useFloating } from '../menu/use-floating'
import { usePresence } from '@/hooks/use-presence'
import { canonicalTag, normalize, tagSlug } from '@/lib/format'
import { inputStateClass } from './text'

export interface TagInputProps {
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  /** Gợi ý để chọn nhanh (bấm mũi tên hoặc gõ để lọc) */
  suggestions?: string[]
  invalid?: boolean
  id?: string
  /** Giới hạn số thẻ */
  max?: number
  /** U-84: chỉ nhận giá trị có trong `suggestions` (ô Lĩnh vực: danh mục cố định ở database) */
  strict?: boolean
  /**
   * U-86: danh sách thả xuống có ô tìm kiếm ở đầu, chọn / bỏ chọn ngay trong danh sách (ô "Công nghệ sử dụng",
   * "Kỹ năng mong muốn"). Gõ tên chưa có trong danh sách thì có dòng "Thêm …" (trừ khi `strict`).
   */
  searchable?: boolean
  /** U-86: chữ mờ của ô tìm kiếm (`searchable`) */
  searchPlaceholder?: string
}

/**
 * U-84, U-86: tên thẻ sẽ thêm. Chữ gõ trùng một gợi ý (khác hoa thường, dấu) hoặc là một phần của tên gợi ý ("NLP" ->
 * "Natural Language Processing (NLP)") luôn dùng đúng tên gợi ý, để nhãn của bài khớp nhãn của bộ lọc.
 * strict: chữ không có trong gợi ý thì bỏ ('').
 */
function resolveTag(raw: string, suggestions: string[], strict: boolean) {
  const typed = raw.trim().replace(/,$/, '').trim()
  if (!typed) return ''
  return canonicalTag(typed, suggestions) ?? (strict ? '' : typed)
}

/** Đã có thẻ cùng slug (database gắn nhãn theo slug: "react" và "React" là một nhãn) */
const hasTag = (value: string[], tag: string) => value.some((v) => tagSlug(v) === tagSlug(tag))

/**
 * Ô nhập dạng thẻ (form: "Lĩnh vực", "Công nghệ sử dụng", "Kỹ năng mong muốn").
 * Gõ rồi Enter / dấu phẩy để thêm, Backspace khi ô trống để xoá thẻ cuối.
 * Danh sách gợi ý dùng chung khung với ô chọn (Select). `searchable`: xem SearchableTagInput.
 */
export default function TagInput(props: TagInputProps) {
  return props.searchable ? <SearchableTagInput {...props} /> : <InlineTagInput {...props} />
}

function InlineTagInput({
  value,
  onChange,
  placeholder = 'Thêm…',
  suggestions = [],
  invalid,
  id,
  max,
  strict = false,
}: TagInputProps) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  // U-45: -1 = chưa chọn gợi ý nào bằng phím mũi tên / chuột, Enter thêm đúng chữ đã gõ
  const [active, setActive] = useState(-1)
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLUListElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const style = useFloating(open, boxRef, panelRef, 'bottom-start', close)
  const full = !!max && value.length >= max

  const filtered = suggestions.filter(
    (s) => !hasTag(value, s) && normalize(s).includes(normalize(text.trim())),
  )
  // U-35: giữ khung gợi ý thêm một lúc khi đóng để chạy hiệu ứng đóng
  const panel = usePresence(open && !full && filtered.length > 0, 160)

  const add = (raw: string) => {
    // U-84: chữ gõ trùng gợi ý thì dùng tên gợi ý, kể cả khi rời ô (trước chỉ khi Enter)
    const tag = resolveTag(raw, suggestions, strict)
    if (strict && raw.trim() && !tag) setText('')
    if (!tag || hasTag(value, tag) || full) return
    onChange([...value, tag])
    setText('')
    setActive(-1)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(filtered.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      // U-45: trước đây Enter luôn lấy gợi ý đầu tiên, gõ "AI" thành "AI ứng dụng". Giờ chỉ lấy gợi ý
      // khi đã chọn bằng mũi tên / chuột; chữ gõ trùng một gợi ý (khác hoa thường, dấu) thì dùng tên gợi ý.
      const picked = e.key === 'Enter' && open ? filtered[active] : undefined
      // strict: Enter khi chỉ còn một gợi ý khớp chữ đang gõ thì chọn gợi ý đó
      const only = strict && text.trim() && filtered.length === 1 ? filtered[0] : undefined
      add(picked ?? only ?? text)
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <>
      <div
        ref={boxRef}
        onClick={() => inputRef.current?.focus()}
        className={`flex min-h-10 w-full cursor-text flex-wrap items-center gap-1.5 rounded-control border bg-white py-1.5 pr-2 pl-2 transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 ${inputStateClass(invalid)}`}
      >
        {value.map((t) => (
          <Tag
            key={t}
            variant="active"
            onRemove={() => onChange(value.filter((x) => x !== t))}
            removeLabel={`Xóa ${t}`}
          >
            {t}
          </Tag>
        ))}
        <input
          ref={inputRef}
          id={id}
          value={text}
          disabled={full}
          onChange={(e) => {
            setText(e.target.value)
            setActive(-1)
            if (suggestions.length) setOpen(true)
          }}
          onFocus={() => suggestions.length && setOpen(true)}
          onKeyDown={onKeyDown}
          onBlur={() => {
            // chờ lượt bấm vào gợi ý xử lý xong
            setTimeout(() => {
              if (!panelRef.current?.contains(document.activeElement)) add(text)
            }, 120)
          }}
          placeholder={value.length ? '' : placeholder}
          aria-invalid={invalid || undefined}
          aria-expanded={open}
          role={suggestions.length ? 'combobox' : undefined}
          className="h-6 min-w-[100px] flex-1 border-0 bg-transparent px-1 text-body text-text outline-none placeholder:text-muted disabled:cursor-not-allowed"
        />
        {suggestions.length > 0 && !full && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={open ? 'Đóng gợi ý' : 'Mở gợi ý'}
            onClick={(e) => {
              e.stopPropagation()
              setOpen((v) => !v)
              inputRef.current?.focus()
            }}
            className="ml-auto inline-flex size-6 items-center justify-center text-text-3"
          >
            <Icon
              name="chevron-down"
              size={15}
              className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>
      {panel.mounted &&
        createPortal(
          <ul
            ref={panelRef}
            role="listbox"
            style={
              style
                ? { top: style.top, left: style.left, minWidth: style.minWidth, maxHeight: style.maxHeight }
                : { visibility: 'hidden' }
            }
            className={`${dropdownPanelClass} ${dropdownMotion(panel.closing)}`}
          >
            {filtered.map((s, i) => (
              <li key={s} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => {
                    add(s)
                    inputRef.current?.focus()
                  }}
                  className={dropdownItemClass(i === active)}
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  )
}

/**
 * U-86: ô thẻ chọn từ danh sách dài (gần 80 công nghệ). Bấm vào ô mở danh sách, con trỏ nằm sẵn ở ô tìm kiếm đầu
 * danh sách; mỗi dòng có dấu tick, bấm để chọn / bỏ chọn, danh sách giữ mở để chọn liên tiếp (như MultiSelect).
 * Enter: chọn dòng đang sáng, hoặc thêm đúng chữ đã gõ. Esc / Tab / bấm ra ngoài: đóng.
 */
function SearchableTagInput({
  value,
  onChange,
  placeholder = 'Chọn…',
  searchPlaceholder = 'Tìm…',
  suggestions = [],
  invalid,
  id,
  max,
  strict = false,
}: TagInputProps) {
  const autoId = useId()
  const listId = `${id ?? autoId}-list`
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  // -1 = chưa chọn dòng nào bằng phím mũi tên / chuột: Enter thêm chữ đã gõ
  const [active, setActive] = useState(-1)
  const boxRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => {
    // đóng bằng Esc / Tab khi con trỏ đang ở ô tìm kiếm: trả con trỏ về ô để đi tiếp bằng bàn phím
    if (panelRef.current?.contains(document.activeElement)) triggerRef.current?.focus({ preventScroll: true })
    setOpen(false)
  }, [])
  const style = useFloating(open, boxRef, panelRef, 'bottom-start', close, 320)
  // U-35: giữ khung thêm một lúc khi đóng để chạy hiệu ứng đóng
  const panel = usePresence(open, 160)

  // Khung mở lên trên (thiếu chỗ bên dưới ô) được đặt theo chiều cao lúc mở: giữ nguyên chiều cao khi lọc để khung
  // không tách khỏi ô. Mở xuống dưới thì khung co theo số kết quả.
  const [lockedHeight, setLockedHeight] = useState<number | null>(null)
  const openPanel = () => {
    setLockedHeight(null)
    setOpen(true)
  }

  // khung đã có vị trí (lần mở đầu tiên khung còn ẩn để đo) thì đưa con trỏ vào ô tìm kiếm
  const ready = open && !!style
  useEffect(() => {
    if (!ready) return
    searchRef.current?.focus({ preventScroll: true })
    const p = panelRef.current
    const b = boxRef.current
    setLockedHeight(
      p && b && p.getBoundingClientRect().top < b.getBoundingClientRect().top ? p.offsetHeight : null,
    )
  }, [ready])

  // đọc giá trị mới nhất qua ref: bấm liên tiếp trước khi component vẽ lại không làm mất lựa chọn trước
  const latest = useRef(value)
  latest.current = value

  const q = normalize(query.trim())
  const typed = resolveTag(query, suggestions, strict)
  // tên gợi ý mà chữ gõ chỉ tới ("next js" -> "Next.js") luôn có trong danh sách, kể cả khi không chứa chữ gõ
  const filtered = suggestions.filter((s) => s === typed || normalize(s).includes(q))
  // tên chưa có trong danh sách: dòng "Thêm …" ở cuối (database tự tạo nhãn mới)
  const custom = typed && !suggestions.includes(typed) && !hasTag(value, typed) ? typed : ''
  const rows = custom ? [...filtered, custom] : filtered

  const toggle = (tag: string) => {
    const cur = latest.current
    let next: string[]
    if (hasTag(cur, tag)) next = cur.filter((x) => tagSlug(x) !== tagSlug(tag))
    else if (!max || cur.length < max) next = [...cur, tag]
    else if (max === 1) next = [tag]
    else return
    latest.current = next
    onChange(next)
  }

  const pick = (row: string) => {
    toggle(row)
    if (row === custom) setQuery('')
    else searchRef.current?.select() // gõ tiếp là tìm tên khác, chưa gõ thì vẫn chọn tiếp được trong kết quả này
    setActive(-1)
    searchRef.current?.focus({ preventScroll: true })
  }

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      openPanel()
    } else if (e.key === 'Backspace' && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return // đang gõ tiếng Việt bằng bộ gõ: Enter để chốt chữ, không chọn dòng
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(rows.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (rows[active]) return pick(rows[active])
      // chưa chọn dòng nào: thêm chữ đã gõ (đã có thì giữ nguyên, không bỏ chọn); chỉ còn một dòng thì chọn dòng đó
      const tag = typed || (filtered.length === 1 ? filtered[0] : '')
      if (tag && !hasTag(latest.current, tag)) pick(tag)
    } else if (e.key === 'Tab') {
      e.preventDefault()
      close()
    }
  }

  return (
    <>
      <div
        ref={boxRef}
        onClick={() => triggerRef.current?.click()}
        className={`flex min-h-10 w-full cursor-pointer flex-wrap items-center gap-1.5 rounded-control border bg-white py-1.5 pr-2 pl-2 transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 ${
          open ? 'border-brand ring-2 ring-brand/20' : ''
        } ${inputStateClass(invalid)}`}
      >
        {value.map((t) => (
          <span key={t} onClick={(e) => e.stopPropagation()} className="cursor-default">
            <Tag
              variant="active"
              onRemove={() => onChange(value.filter((x) => x !== t))}
              removeLabel={`Xóa ${t}`}
            >
              {t}
            </Tag>
          </span>
        ))}
        <button
          ref={triggerRef}
          id={id}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-invalid={invalid || undefined}
          onClick={(e) => {
            e.stopPropagation()
            if (open) close()
            else openPanel()
          }}
          onKeyDown={onTriggerKey}
          className="flex h-6 min-w-[100px] flex-1 items-center justify-between gap-2 px-1 text-left text-body outline-none"
        >
          <span className="truncate text-muted">{value.length ? '' : placeholder}</span>
          <Icon
            name="chevron-down"
            size={15}
            className={`shrink-0 text-text-3 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>
      {panel.mounted &&
        createPortal(
          <div
            ref={panelRef}
            style={
              style
                ? {
                    top: style.top,
                    left: style.left,
                    minWidth: style.minWidth,
                    maxHeight: style.maxHeight,
                    height: lockedHeight ?? undefined,
                  }
                : { visibility: 'hidden' }
            }
            className={`${dropdownPanelClass} ${dropdownMotion(panel.closing)} flex flex-col`}
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-line px-2 pb-1.5">
              <Icon name="search" size={15} className="shrink-0 text-text-3" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActive(-1)
                }}
                onKeyDown={onSearchKey}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                aria-controls={listId}
                aria-activedescendant={rows[active] ? `${listId}-${active}` : undefined}
                className="h-8 min-w-0 flex-1 border-0 bg-transparent text-body text-text outline-none placeholder:text-muted"
              />
            </div>
            <ul
              id={listId}
              role="listbox"
              aria-multiselectable="true"
              className="min-h-0 flex-1 overflow-y-auto pt-1"
            >
              {filtered.map((s, i) => {
                const checked = hasTag(value, s)
                return (
                  <li key={s} id={`${listId}-${i}`} role="option" aria-selected={checked}>
                    <button
                      type="button"
                      tabIndex={-1}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => pick(s)}
                      className={dropdownItemClass(i === active)}
                    >
                      <span
                        aria-hidden
                        className={`grid size-4 shrink-0 place-items-center rounded-[4px] border transition-colors ${
                          checked ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-white'
                        }`}
                      >
                        {checked && <Icon name="check" size={12} strokeWidth={3} />}
                      </span>
                      <span className="truncate">{s}</span>
                    </button>
                  </li>
                )
              })}
              {custom && (
                <li id={`${listId}-${filtered.length}`} role="option" aria-selected={false}>
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(filtered.length)}
                    onClick={() => pick(custom)}
                    className={dropdownItemClass(active === filtered.length)}
                  >
                    <Icon name="plus" size={15} className="shrink-0" />
                    <span className="truncate">Thêm “{custom}”</span>
                  </button>
                </li>
              )}
              {rows.length === 0 && (
                <li className="px-2.5 py-2 text-body text-muted">Không tìm thấy kết quả</li>
              )}
            </ul>
          </div>,
          document.body,
        )}
    </>
  )
}
