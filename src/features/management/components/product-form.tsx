'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
import LinkButton from '@/components/ui/button/link-button'
import FileDropzone from '@/components/ui/file-dropzone/file-dropzone'
import FormField from '@/components/ui/formfield/formfield'
import Select from '@/components/ui/input/select'
import TagInput from '@/components/ui/input/tag-input'
import TextInput from '@/components/ui/input/text'
import Textarea from '@/components/ui/input/textarea'
import PageSectionHeader from '@/components/ui/pagehero/section'
import RadioCard from '@/components/ui/radio-card/radio-card'
import { useToast } from '@/components/ui/toast/toast'
import { listMyGroupsSync } from '@/api/groups'
import { createProduct, updateProduct } from '@/api/products'
import { read } from '@/api/mock/db'
import { FIELDS, PRODUCT_KIND_LABEL, SKILLS } from '@/constants/options'
import { useAction, useDbVersion, useHydrated } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { isUrl, hasErrors, type Errors } from '@/lib/validate'
import type { Attachment, ProductKind } from '@/types'
import { clearDraft, FormSection, loadDraft, saveDraft } from './form-shared'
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
  const version = useDbVersion()
  const draftKey = `uit-connect:draft:product:${session.userId}`
  // Chỉ đăng sản phẩm cho nhóm mình là Trưởng nhóm. Chưa có nhóm thì phải tạo ở trang Nhóm trước.
  const leaderGroups = listMyGroupsSync(session.userId).filter((g) =>
    g.members.some((m) => m.studentId === session.userId && m.role === 'leader'),
  )
  const empty: Values = {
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
    groupId: leaderGroups[0]?.id ?? '',
    authorIds: [session.userId],
  }
  const [v, setV] = useState<Values>(empty)
  const [errors, setErrors] = useState<Errors<Field>>({})
  const [ucaiTrigger, setUcaiTrigger] = useState(0)
  const setSummary = useCallback((summary: string) => setV((x) => ({ ...x, summary })), [])
  const [loadedFor, setLoadedFor] = useState<string | null>(null)

  const save = useAction(async (values: Values) => {
    const groupId = values.groupId
    // Sản phẩm thuộc về cả nhóm: tác giả là các thành viên hiện tại của nhóm
    const group = read().groups.find((g) => g.id === groupId)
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
    return editId ? updateProduct(editId, input) : createProduct(input)
  })

  useEffect(() => {
    const key = `${editId ?? 'new'}:${version >= 1}`
    if (loadedFor === key) return
    if (editId) {
      const p = read().products.find((x) => x.id === editId && x.authorIds.includes(session.userId))
      if (!p) return
      setV({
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
      })
    } else {
      const d = loadDraft<Values>(draftKey)
      if (d) setV(d)
    }
    setLoadedFor(key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, version])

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
      groupId: !v.groupId ? 'Vui lòng chọn nhóm sở hữu sản phẩm.' : undefined,
    }
    setErrors(next)
    if (hasErrors(next)) {
      document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    const id = await save.run(v)
    if (id) {
      clearDraft(draftKey)
      toast.show(
        editId
          ? 'Đã lưu thay đổi. Sản phẩm chuyển về trạng thái Chờ duyệt.'
          : 'Đã đăng tải sản phẩm. Sản phẩm đang chờ giảng viên duyệt.',
      )
      router.push('/manage/student-posts')
    }
  }

  const groupOptions = leaderGroups.map((g) => ({
    value: g.id,
    label: `${g.name} · ${g.members.length} thành viên`,
  }))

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
          <div className="grid gap-3 sm:grid-cols-3">
            {(Object.keys(PRODUCT_KIND_LABEL) as ProductKind[]).map((k) => (
              <RadioCard
                key={k}
                name="kind"
                value={k}
                checked={v.kind === k}
                onChange={(x) => set('kind', x as ProductKind)}
                title={PRODUCT_KIND_LABEL[k]}
              />
            ))}
          </div>
        </FormSection>

        <FormSection title="Tải tệp đính kèm">
          <FileDropzone
            value={v.attachments}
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
          {groupOptions.length === 0 ? (
            <div className="flex flex-col gap-3 rounded-control border border-warning/30 bg-warning-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-body text-warning">
                Bạn chưa là Trưởng nhóm của nhóm nào. Hãy tạo nhóm trước rồi quay lại đăng sản phẩm.
              </p>
              <LinkButton href="/groups" size="sm" variant="outline" className="shrink-0">
                Tạo nhóm
              </LinkButton>
            </div>
          ) : (
            <FormField
              label="Nhóm sở hữu sản phẩm"
              htmlFor="group"
              hint="Chỉ hiện các nhóm bạn là Trưởng nhóm."
              error={errors.groupId}
            >
              <Select
                id="group"
                inputSize="sm"
                options={groupOptions}
                value={v.groupId}
                onChange={(e) => set('groupId', e.target.value)}
                invalid={!!errors.groupId}
              />
            </FormField>
          )}
        </FormSection>

        <div className="flex flex-wrap justify-end gap-3 border-t border-line-2 pt-5">
          {!editId && (
            <Button
              variant="ghost"
              onClick={() => saveDraft(draftKey, v) && toast.show('Bài đăng đã được lưu vào nháp', 'info')}
            >
              Lưu nháp
            </Button>
          )}
          <Button type="submit" disabled={save.pending}>
            {save.pending ? 'Đang đăng…' : editId ? 'Lưu & gửi duyệt' : 'Đăng tải'}
          </Button>
        </div>
      </form>
    </PageContainer>
  )
}
