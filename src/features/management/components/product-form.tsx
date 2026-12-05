'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import Avatar from '@/components/ui/avatar/avatar'
import Button from '@/components/ui/button/button'
import FileDropzone from '@/components/ui/file-dropzone/file-dropzone'
import FormField from '@/components/ui/formfield/formfield'
import Select from '@/components/ui/input/select'
import TagInput from '@/components/ui/input/tag-input'
import TextInput from '@/components/ui/input/text'
import Textarea from '@/components/ui/input/textarea'
import PageSectionHeader from '@/components/ui/pagehero/section'
import RadioCard from '@/components/ui/radio-card/radio-card'
import { useToast } from '@/components/ui/toast/toast'
import { createGroup, inviteToGroup, listMyGroupsSync } from '@/api/groups'
import { createProduct, updateProduct } from '@/api/products'
import { getStudentSync } from '@/api/users'
import { read } from '@/api/mock/db'
import { FIELDS, PRODUCT_KIND_LABEL, SKILLS } from '@/constants/options'
import { useAction, useDbVersion, useHydrated } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { isUrl, hasErrors, type Errors } from '@/lib/validate'
import type { Attachment, ProductKind } from '@/types'
import { clearDraft, fakeSummarize, FormSection, loadDraft, saveDraft, UcaiHint } from './form-shared'
import ProductMembersModal from './product-members-modal'

const NEW_GROUP = '__new__'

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

type Field = 'title' | 'description' | 'summary' | 'highlightsText' | 'fields' | 'tech' | 'link'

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
  const myGroups = listMyGroupsSync(session.userId)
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
    groupId:
      myGroups.find((g) => g.members.some((m) => m.studentId === session.userId && m.role === 'leader'))
        ?.id ?? NEW_GROUP,
    authorIds: [session.userId],
  }
  const [v, setV] = useState<Values>(empty)
  const [errors, setErrors] = useState<Errors<Field>>({})
  const [membersOpen, setMembersOpen] = useState(false)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)

  const save = useAction(async (values: Values) => {
    let groupId = values.groupId
    if (groupId === NEW_GROUP) {
      groupId = await createGroup(
        session.userId,
        `Nhóm ${values.title.split(' ').slice(0, 3).join(' ')}`,
        values.summary,
      )
    }
    // Sinh viên đứng tên nhưng chưa thuộc nhóm -> gửi lời mời vào nhóm
    const group = read().groups.find((g) => g.id === groupId)
    for (const id of values.authorIds) {
      if (group && !group.members.some((m) => m.studentId === id))
        await inviteToGroup(groupId, id, session.userId)
    }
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
      authorIds: values.authorIds,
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
  const editing = editId ? read().products.find((x) => x.id === editId) : null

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

  const groupOptions = [
    ...myGroups.map((g) => ({
      value: g.id,
      label: `${g.name}${g.members.some((m) => m.studentId === session.userId && m.role === 'leader') ? ' (Trưởng nhóm)' : ''}`,
    })),
    { value: NEW_GROUP, label: '+ Tạo nhóm mới cho sản phẩm này' },
  ]

  if (!hydrated) return null

  return (
    <PageContainer width="narrow">
      <PageSectionHeader
        title={editId ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}
        description={
          <>
            Người tạo tự động được gán vai trò Trưởng nhóm. Nội dung được lưu ở trạng thái <em>Chờ duyệt</em>{' '}
            sau khi gửi.
            {editing?.status === 'approved' &&
              ' Sản phẩm đang công khai sẽ tạm ẩn cho tới khi được duyệt lại.'}
          </>
        }
        className="mb-4"
      />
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
                tone="brand"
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
              onBlur={() => !v.summary.trim() && set('summary', fakeSummarize(v.description))}
              invalid={!!errors.description}
            />
          </FormField>
          <FormField
            label="Mô tả tóm tắt"
            htmlFor="summary"
            required
            error={errors.summary}
            hint={<UcaiHint />}
          >
            <TextInput
              id="summary"
              inputSize="sm"
              leftIcon="sparkles"
              value={v.summary}
              onChange={(e) => set('summary', e.target.value)}
              placeholder="UCAI đang tóm tắt…"
              invalid={!!errors.summary}
            />
          </FormField>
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
          <FormField label="Nhóm sở hữu sản phẩm" htmlFor="group">
            <Select
              id="group"
              inputSize="sm"
              options={groupOptions}
              value={v.groupId}
              onChange={(e) => set('groupId', e.target.value)}
            />
          </FormField>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-caption font-semibold text-text-2">Đứng tên:</span>
            {v.authorIds.map((id) => (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 rounded-pill bg-surface py-0.5 pr-2.5 pl-0.5 text-caption text-text-2"
              >
                <Avatar name={getStudentSync(id)?.name} size="xs" />
                {getStudentSync(id)?.name}
              </span>
            ))}
          </div>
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
          <Button variant="secondary" onClick={() => setMembersOpen(true)} className="text-brand">
            Thêm thành viên nhóm
          </Button>
          <Button type="submit" disabled={save.pending}>
            {save.pending ? 'Đang đăng…' : editId ? 'Lưu & gửi duyệt' : 'Đăng tải'}
          </Button>
        </div>
      </form>
      <ProductMembersModal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        groupId={v.groupId === NEW_GROUP ? '' : v.groupId}
        ownerId={session.userId}
        value={v.authorIds}
        onChange={(ids) => set('authorIds', ids)}
      />
    </PageContainer>
  )
}
