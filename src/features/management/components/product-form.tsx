'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { safeInternalPath } from '@/lib/utils'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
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
import { BACKEND } from '@/api/backend/config'
import { read } from '@/api/mock/db'
import { FIELDS, PRODUCT_KIND_INFO, SKILLS } from '@/constants/options'
import { useAction, useDbVersion, useHydrated } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { isUrl, hasErrors, type Errors } from '@/lib/validate'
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
      tech: [...values.tech, ...values.fields.slice(1)],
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
          void getProduct(editId)
        }
        return
      }
      const loaded: Values = {
        kind: p.kind,
        attachments: p.attachments,
        title: p.title,
        description: p.description.join('\n'),
        summary: p.summary,
        highlightsText: p.highlights.join('\n'),
        fields: [p.field],
        tech: p.tech,
        link: p.githubUrl ?? '',
        advisor: p.advisor ?? '',
        groupId: p.groupId,
        authorIds: p.authorIds,
      }
      setV(loaded)
      setOriginal(loaded)
    } else {
      const restored = draft.restore()
      if (restored) setV(restored)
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

  const set = <K extends keyof Values>(k: K, val: Values[K]) => setV((x) => ({ ...x, [k]: val }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Errors<Field> = {
      title: !v.title.trim() ? 'Vui lòng nhập tiêu đề.' : undefined,
      description: !v.description.trim() ? 'Vui lòng nhập mô tả.' : undefined,
      summary: !v.summary.trim() ? 'Vui lòng nhập mô tả tóm tắt.' : undefined,
      highlightsText: !v.highlightsText.trim() ? 'Vui lòng nhập kết quả nổi bật.' : undefined,
      fields: v.fields.length === 0 ? 'Vui lòng chọn lĩnh vực.' : undefined,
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
                // U-30: tên tiếng Anh luôn xuống dòng riêng và các ô cao bằng nhau, để 3 ô trông đều nhau
                // (trước: chỉ "Sản phẩm hoàn thiện (Product)" bị xuống dòng nên ô này dài hơn hai ô kia)
                className="h-full"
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
          note="Thông tin chung được sinh tự động từ các tệp đính kèm, cần kiểm tra lại."
        >
          <FormField label="Tiêu đề" htmlFor="title" required error={errors.title}>
            <TextInput
              id="title"
              inputSize="sm"
              value={v.title}
              onChange={(e) => set('title', e.target.value)}
              invalid={!!errors.title}
            />
          </FormField>
          <FormField label="Mô tả sản phẩm" htmlFor="desc" required error={errors.description}>
            <Textarea
              id="desc"
              rows={6}
              value={v.description}
              onChange={(e) => set('description', e.target.value)}
              onBlur={() =>
                !v.summary.trim() && v.description.trim().length >= 20 && setUcaiTrigger((n) => n + 1)
              }
              invalid={!!errors.description}
            />
          </FormField>
          <UcaiSummaryField
            id="summary"
            value={v.summary}
            onChange={setSummary}
            source={v.description}
            kind="product"
            trigger={ucaiTrigger}
            error={errors.summary}
          />
          <FormField
            label="Kết quả nổi bật"
            htmlFor="highlights"
            required
            error={errors.highlightsText}
            hint="Mỗi dòng một kết quả, ví dụ: Recall@20 tăng 18% so với mô hình cơ sở."
          >
            <Textarea
              id="highlights"
              rows={3}
              value={v.highlightsText}
              onChange={(e) => set('highlightsText', e.target.value)}
              invalid={!!errors.highlightsText}
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Lĩnh vực" htmlFor="fields" required error={errors.fields}>
              <TagInput
                id="fields"
                value={v.fields}
                onChange={(x) => set('fields', x)}
                suggestions={FIELDS}
                placeholder="Thêm lĩnh vực…"
                invalid={!!errors.fields}
                max={3}
              />
            </FormField>
            <FormField label="Công nghệ sử dụng" htmlFor="tech" required error={errors.tech}>
              <TagInput
                id="tech"
                value={v.tech}
                onChange={(x) => set('tech', x)}
                suggestions={SKILLS}
                placeholder="Thêm…"
                invalid={!!errors.tech}
              />
            </FormField>
            <FormField label="Link demo / GitHub / bài báo" htmlFor="link" error={errors.link}>
              <TextInput
                id="link"
                inputSize="sm"
                value={v.link}
                onChange={(e) => set('link', e.target.value)}
                placeholder="https://"
                invalid={!!errors.link}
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
            error={errors.groupId}
          >
            <Select
              id="group"
              inputSize="sm"
              options={groupOptions}
              value={v.groupId}
              onChange={(e) => set('groupId', e.target.value)}
              invalid={!!errors.groupId}
              disabled={!!editId}
            />
          </FormField>
        </FormSection>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line-2 pt-5">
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
