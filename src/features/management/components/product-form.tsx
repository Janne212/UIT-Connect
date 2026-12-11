'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { safeInternalPath } from '@/lib/utils'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
import LinkButton from '@/components/ui/button/link-button'
import EmptyState from '@/components/ui/empty-state/empty-state'
import FileDropzone from '@/components/ui/file-dropzone/file-dropzone'
import FormField from '@/components/ui/formfield/formfield'
import Select from '@/components/ui/input/select'
import TagInput from '@/components/ui/input/tag-input'
import TextInput from '@/components/ui/input/text'
import Textarea from '@/components/ui/input/textarea'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import PageSectionHeader from '@/components/ui/pagehero/section'
import RadioCard from '@/components/ui/radio-card/radio-card'
import { useToast } from '@/components/ui/toast/toast'
import { getGroupSync, listMyGroupsSync } from '@/api/groups'
import { createProduct, getProduct, updateProduct } from '@/api/products'
import type { ApiError } from '@/api/errors'
import { BACKEND } from '@/api/backend/config'
import { read } from '@/api/mock/db'
import { FIELDS, PRODUCT_KIND_INFO, SKILLS } from '@/constants/options'
import { useAction, useDbVersion, useHydrated } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { isUrl, hasErrors, type Errors } from '@/lib/validate'
import { canonicalTags } from '@/lib/format'
import type { Attachment, ProductKind } from '@/types'
import { FormSection, sameValues, useDraftAutosave } from './form-shared'
import UcaiSummaryField from './ucai-summary-field'

interface Values {
  kind: ProductKind
  attachments: Attachment[]
  title: string
  description: string
  summary: string
  highlightsText: string
  fields: string[]
  tech: string[]
  link: string
  advisor: string
  groupId: string
  authorIds: string[]
}

type Field = 'title' | 'description' | 'summary' | 'highlightsText' | 'fields' | 'tech' | 'link' | 'groupId'

const FORM_FIELDS: Field[] = ['title', 'description', 'summary', 'highlightsText', 'fields', 'tech', 'link', 'groupId']
/** Tên ô mà lớp nối báo lỗi (FIELD_ALIAS) -> tên ô của form này */
const API_FIELD: Record<string, Field> = { field: 'fields', skills: 'tech' }

/** Form đăng / sửa sản phẩm (Figma: 18. Form thêm sản phẩm (SV)) - Luồng 9, 12, 13, 15 */
export default function ProductForm() {
  const session = useRequiredSession()
  const hydrated = useHydrated()
  const router = useRouter()
  const toast = useToast()
  const params = useSearchParams()
  const editId = params.get('edit')
  // U-20: mở từ trang chi tiết bài (?from=/...) thì lưu / hủy xong quay lại trang đó, không về trang quản lý
  const back = safeInternalPath(params.get('from'), '/manage/student-posts')
  const version = useDbVersion()
  const draftKey = `uit-connect:draft:product:${session.userId}`
  // Nhóm thực hiện: "Cá nhân" (mặc định, groupId rỗng: sản phẩm đứng tên riêng người đăng) hoặc một nhóm mình là
  // Trưởng nhóm (L-25: chỉ trưởng nhóm đăng sản phẩm cho nhóm).
  const leaderGroups = listMyGroupsSync(session.userId).filter((g) =>
    g.members.some((m) => m.studentId === session.userId && m.role === 'leader'),
  )
  const empty = useMemo<Values>(
    () => ({
      kind: 'project',
      attachments: [],
      title: '',
      description: '',
      summary: '',
      highlightsText: '',
      fields: [],
      tech: [],
      link: '',
      advisor: '',
      groupId: '',
      authorIds: [session.userId],
    }),
    [session.userId],
  )
  const [v, setV] = useState<Values>(empty)
  const [errors, setErrors] = useState<Errors<Field>>({})
  const [ucaiTrigger, setUcaiTrigger] = useState(0)
  const setSummary = useCallback((summary: string) => setV((x) => ({ ...x, summary })), [])
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const fetchedFor = useRef<string | null>(null)
  const [notFound, setNotFound] = useState(false)
  // giá trị lúc mở form (bài mới: form trống; sửa bài: nội dung bài) để biết người dùng đã sửa gì chưa
  const [original, setOriginal] = useState<Values>(empty)
  const [cancelOpen, setCancelOpen] = useState(false)
  // Như form bài toán (U-06): bài mới tự lưu nháp vào trình duyệt; sửa bài thì không
  const draftReady = !editId && loadedFor === `new:${version >= 1}`
  const draft = useDraftAutosave(draftKey, v, empty, draftReady)

  const save = useAction(async (values: Values) => {
    const groupId = values.groupId
    // Sản phẩm của nhóm thuộc về cả nhóm: tác giả là các thành viên hiện tại; sản phẩm cá nhân: chính người đăng
    const group = groupId ? read().groups.find((g) => g.id === groupId) : undefined
    const authorIds = editId ? values.authorIds : (group?.members.map((m) => m.studentId) ?? [session.userId])
    const input = {
      kind: values.kind,
      title: values.title,
      summary: values.summary,
      description: values.description
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean),
      field: values.fields[0],
      tech: values.tech,
      groupId,
      authorIds,
      advisor: values.advisor,
      attachments: values.attachments,
      highlightsText: values.highlightsText,
      link: values.link,
    }
    return editId ? updateProduct(editId, input, true) : createProduct(input)
  })

  useEffect(() => {
    const key = `${editId ?? 'new'}:${version >= 1}`
    if (loadedFor === key) return
    if (editId) {
      const p = read().products.find((x) => x.id === editId && x.authorIds.includes(session.userId))
      if (!p) {
        // Chế độ BACKEND: bài chưa có trong bộ nhớ đệm -> tải về (xong thì effect chạy lại)
        if (BACKEND && fetchedFor.current !== editId) {
          fetchedFor.current = editId
          getProduct(editId)
            .then((x) => !x && setNotFound(true))
            .catch(() => setNotFound(true))
        } else if (version >= 1) setNotFound(true)
        return
      }
      setNotFound(false)
      const loaded: Values = {
        kind: p.kind,
        attachments: p.attachments,
        title: p.title,
        description: p.description.join('\n'),
        summary: p.summary,
        highlightsText: p.highlights.join('\n'),
        // U-86: tên cũ ("Trí tuệ nhân tạo", "NLP") đổi sang tên trong danh mục mới
        fields: canonicalTags([p.field], FIELDS),
        tech: canonicalTags(p.tech, SKILLS),
        link: p.githubUrl ?? '',
        advisor: p.advisor ?? '',
        groupId: p.groupId,
        authorIds: p.authorIds,
      }
      setV(loaded)
      setOriginal(loaded)
    } else {
      // U-80: tệp chọn từ máy của bản nháp mở lại sau (IndexedDB)
      const restored = draft.restore((files) => setV((x) => ({ ...x, attachments: [...x.attachments, ...files] })))
      // U-86: bản nháp cũ có thể còn tên lĩnh vực / công nghệ cũ
      if (restored)
        setV({
          ...restored,
          fields: canonicalTags(restored.fields, FIELDS),
          tech: canonicalTags(restored.tech, SKILLS),
        })
      setOriginal(empty)
    }
    setLoadedFor(key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, version])

  // "Hủy": bỏ sản phẩm đang soạn (xóa bản nháp) hoặc bỏ các thay đổi chưa lưu, rồi về trang quản lý bài đăng
  const leave = () => {
    if (!editId) draft.discard()
    setCancelOpen(false)
    router.push(back)
  }
  const requestCancel = () => (sameValues(v, original) ? leave() : setCancelOpen(true))

  const set = <K extends keyof Values>(k: K, val: Values[K]) => {
    save.setError(null)
    setV((x) => ({ ...x, [k]: val }))
  }
  // U-45: lỗi từ server (trước: lưu lỗi thì nút bấm như không có tác dụng). Lỗi của một ô thì hiện dưới ô đó
  const apiError = save.error as ApiError | null
  const apiField = apiError?.field ? (API_FIELD[apiError.field] ?? apiError.field) : undefined
  const err = (f: Field) => errors[f] ?? (apiField === f ? apiError?.message : undefined)
  const apiFieldShown = !!apiField && (FORM_FIELDS as string[]).includes(apiField)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Errors<Field> = {
      title: !v.title.trim() ? 'Vui lòng nhập tiêu đề.' : undefined,
      description: !v.description.trim() ? 'Vui lòng nhập mô tả.' : undefined,
      summary: !v.summary.trim() ? 'Vui lòng nhập mô tả tóm tắt.' : undefined,
      highlightsText: !v.highlightsText.trim() ? 'Vui lòng nhập kết quả nổi bật.' : undefined,
      fields:
        v.fields.length === 0
          ? 'Vui lòng chọn lĩnh vực.'
          : !FIELDS.includes(v.fields[0])
            ? 'Hãy chọn lĩnh vực trong danh sách.' // U-84: bản nháp cũ có thể còn lĩnh vực gõ tự do
            : undefined,
      tech: v.tech.length === 0 ? 'Vui lòng thêm ít nhất một công nghệ.' : undefined,
      link: !isUrl(v.link) ? 'Liên kết không hợp lệ.' : undefined,
      // bản nháp cũ có thể còn nhóm mà mình không còn là Trưởng nhóm
      groupId:
        !editId && v.groupId && !leaderGroups.some((g) => g.id === v.groupId)
          ? 'Bạn không còn là Trưởng nhóm của nhóm này. Hãy chọn nhóm khác hoặc "Cá nhân".'
          : undefined,
    }
    setErrors(next)
    if (hasErrors(next)) {
      document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    const id = await save.run(v)
    if (id) {
      // sửa bài không đụng tới bản nháp của sản phẩm mới đang soạn dở
      if (!editId) draft.discard()
      toast.show(
        editId
          ? 'Đã lưu thay đổi. Sản phẩm chuyển về trạng thái Chờ duyệt.'
          : 'Đã đăng tải sản phẩm. Sản phẩm đang chờ giảng viên duyệt.',
      )
      router.push(back)
    }
  }

  const groupOptions = [
    { value: '', label: 'Cá nhân' },
    ...leaderGroups.map((g) => ({
      value: g.id,
      label: `${g.name} · ${g.members.length} thành viên`,
    })),
  ]
  // Sửa bài: nhóm sở hữu cố định; vẫn hiện đúng tên nhóm dù mình không còn trong danh sách nhóm làm Trưởng nhóm
  if (v.groupId && !groupOptions.some((o) => o.value === v.groupId)) {
    const g = getGroupSync(v.groupId)
    groupOptions.push({ value: v.groupId, label: g?.name ?? 'Nhóm sinh viên' })
  }

  if (!hydrated) return null
  // U-45: sửa bài không tìm thấy (đã xóa / không phải bài của mình): báo rõ thay vì form trống (trước: bấm lưu còn báo thành công)
  if (editId && notFound) {
    return (
      <PageContainer width="narrow">
        <EmptyState
          variant="card"
          title="Không tìm thấy sản phẩm"
          description="Bài đăng không tồn tại, đã bị xóa hoặc bạn không có quyền sửa."
          action={
            <LinkButton href={back} size="md">
              Về trang quản lý
            </LinkButton>
          }
        />
      </PageContainer>
    )
  }

  return (
    <PageContainer width="narrow">
      <PageSectionHeader title={editId ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'} className="mb-4" />
      <form
        onSubmit={submit}
        noValidate
        className="flex flex-col gap-8 rounded-card border border-line bg-white p-6 shadow-card sm:p-8"
      >
        <FormSection title="Loại nội dung">
          {/* U-15: tên tiếng Việt + giải thích ngắn, tên tiếng Anh để trong ngoặc */}
          <div className="grid gap-3 sm:grid-cols-3">
            {(Object.keys(PRODUCT_KIND_INFO) as ProductKind[]).map((k) => (
              <RadioCard
                key={k}
                name="kind"
                value={k}
                checked={v.kind === k}
                onChange={(x) => set('kind', x as ProductKind)}
                // U-82: bỏ chấm tròn, giữ hiệu ứng thẻ (viền / nền khi chọn, rê chuột); nội dung căn giữa
                indicator={false}
                // U-30: tên tiếng Anh luôn xuống dòng riêng và các ô cao bằng nhau, để 3 ô trông đều nhau
                // (trước: chỉ "Sản phẩm hoàn thiện (Product)" bị xuống dòng nên ô này dài hơn hai ô kia)
                className="h-full py-3.5"
                title={
                  <>
                    {PRODUCT_KIND_INFO[k].title}
                    <span className="block text-caption font-normal text-text-3">{PRODUCT_KIND_INFO[k].english}</span>
                  </>
                }
                description={PRODUCT_KIND_INFO[k].description}
              />
            ))}
          </div>
        </FormSection>

        <FormSection title="Tải tệp đính kèm">
          <FileDropzone
            value={v.attachments}
            visibility
            onChange={(a) => set('attachments', a)}
            onError={(m) => toast.show(m, 'danger')}
          />
        </FormSection>

        <FormSection
          title="Thông tin chung"
          // UCAI: chỉ Mô tả tóm tắt được viết tự động (từ mô tả hoặc tệp PDF), các ô khác người dùng tự nhập
          note="Mô tả tóm tắt do UCAI viết từ phần mô tả hoặc tệp PDF đính kèm, cần kiểm tra lại."
        >
          <FormField label="Tiêu đề" htmlFor="title" required error={err('title')}>
            <TextInput
              id="title"
              inputSize="sm"
              value={v.title}
              onChange={(e) => set('title', e.target.value)}
              invalid={!!err('title')}
            />
          </FormField>
          <FormField label="Mô tả sản phẩm" htmlFor="desc" required error={err('description')}>
            <Textarea
              id="desc"
              rows={6}
              value={v.description}
              onChange={(e) => set('description', e.target.value)}
              onBlur={() =>
                !v.summary.trim() && v.description.trim().length >= 20 && setUcaiTrigger((n) => n + 1)
              }
              invalid={!!err('description')}
            />
          </FormField>
          <UcaiSummaryField
            id="summary"
            value={v.summary}
            onChange={setSummary}
            source={v.description}
            kind="product"
            trigger={ucaiTrigger}
            attachments={v.attachments}
            error={err('summary')}
          />
          <FormField
            label="Kết quả nổi bật"
            htmlFor="highlights"
            required
            error={err('highlightsText')}
            hint="Mỗi dòng một kết quả, ví dụ: Recall@20 tăng 18% so với mô hình cơ sở."
          >
            <Textarea
              id="highlights"
              rows={3}
              value={v.highlightsText}
              onChange={(e) => set('highlightsText', e.target.value)}
              invalid={!!err('highlightsText')}
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Lĩnh vực" htmlFor="fields" required error={err('fields')}>
              <TagInput
                id="fields"
                value={v.fields}
                onChange={(x) => set('fields', x)}
                suggestions={FIELDS}
                // U-84: chỉ chọn trong danh mục (khớp bộ lọc Lĩnh vực; database chặn lĩnh vực lạ)
                strict
                placeholder="Chọn lĩnh vực…"
                invalid={!!err('fields')}
                // U-45: sản phẩm chỉ có một lĩnh vực (trước cho chọn 3, lĩnh vực thừa bị dồn sang "Công nghệ")
                max={1}
              />
            </FormField>
            <FormField label="Công nghệ sử dụng" htmlFor="tech" required error={err('tech')}>
              <TagInput
                id="tech"
                value={v.tech}
                onChange={(x) => set('tech', x)}
                suggestions={SKILLS}
                // U-86: danh sách gần 80 công nghệ: tìm trong danh sách, gõ tên chưa có thì thêm mới
                searchable
                placeholder="Chọn công nghệ…"
                searchPlaceholder="Tìm hoặc thêm công nghệ…"
                invalid={!!err('tech')}
              />
            </FormField>
            <FormField label="Link demo / GitHub / bài báo" htmlFor="link" error={err('link')}>
              <TextInput
                id="link"
                inputSize="sm"
                value={v.link}
                onChange={(e) => set('link', e.target.value)}
                placeholder="https://"
                invalid={!!err('link')}
              />
            </FormField>
            <FormField label="Giảng viên hướng dẫn (tùy chọn)" htmlFor="advisor">
              <TextInput
                id="advisor"
                inputSize="sm"
                value={v.advisor}
                onChange={(e) => set('advisor', e.target.value)}
                placeholder="TS. Lê Hoàng Nam"
              />
            </FormField>
          </div>
        </FormSection>

        <FormSection title="Nhóm thực hiện">
          <FormField
            label="Đăng sản phẩm với tư cách"
            htmlFor="group"
            labelAction={
              !editId && leaderGroups.length === 0 ? (
                <Link href="/groups" className="hover:underline">
                  Tạo nhóm
                </Link>
              ) : undefined
            }
            hint={
              editId
                ? 'Không đổi được nhóm sở hữu sau khi đăng.'
                : v.groupId
                  ? 'Sản phẩm thuộc về cả nhóm: mọi thành viên đứng tên tác giả. Chỉ hiện các nhóm bạn là Trưởng nhóm.'
                  : 'Sản phẩm đứng tên riêng bạn. Muốn đăng cho nhóm, hãy chọn một nhóm bạn là Trưởng nhóm.'
            }
            error={err('groupId')}
          >
            <Select
              id="group"
              inputSize="sm"
              options={groupOptions}
              value={v.groupId}
              onChange={(e) => set('groupId', e.target.value)}
              invalid={!!err('groupId')}
              disabled={!!editId}
            />
          </FormField>
        </FormSection>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line-2 pt-5">
          {apiError && (
            <p role="alert" className="basis-full text-right text-caption text-danger">
              {apiFieldShown ? 'Vui lòng kiểm tra lại các ô báo lỗi.' : apiError.message}
            </p>
          )}
          {!editId && (
            <p className="mr-auto text-caption text-text-3" aria-live="polite">
              {draft.note ?? 'Nội dung được tự động lưu nháp trên trình duyệt này.'}
            </p>
          )}
          <Button variant="outline" onClick={requestCancel} disabled={save.pending}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.pending}>
            {save.pending ? 'Đang đăng…' : editId ? 'Lưu & gửi duyệt' : 'Đăng tải'}
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={leave}
        title={editId ? 'Hủy chỉnh sửa?' : 'Hủy sản phẩm đang soạn?'}
        message={
          editId
            ? 'Các thay đổi chưa lưu sẽ bị bỏ.'
            : 'Nội dung đã nhập và bản nháp tự động lưu sẽ bị xóa.'
        }
        confirmLabel={editId ? 'Bỏ thay đổi' : 'Xóa nháp'}
        cancelLabel="Tiếp tục soạn"
      />
    </PageContainer>
  )
}
