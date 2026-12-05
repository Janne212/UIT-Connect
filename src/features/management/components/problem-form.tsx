'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
import FileDropzone from '@/components/ui/file-dropzone/file-dropzone'
import FormField from '@/components/ui/formfield/formfield'
import Select from '@/components/ui/input/select'
import TagInput from '@/components/ui/input/tag-input'
import TextInput from '@/components/ui/input/text'
import Textarea from '@/components/ui/input/textarea'
import PageSectionHeader from '@/components/ui/pagehero/section'
import { useToast } from '@/components/ui/toast/toast'
import { createProblem, updateProblem } from '@/api/problems'
import { read } from '@/api/mock/db'
import { COLLABORATION_OPTIONS, FIELDS, SKILLS } from '@/constants/options'
import { useAction, useDbVersion, useHydrated } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { hasErrors, type Errors } from '@/lib/validate'
import type { Attachment } from '@/types'
import { clearDraft, fakeSummarize, FormSection, loadDraft, saveDraft, UcaiHint } from './form-shared'

interface Values {
  attachments: Attachment[]
  title: string
  description: string
  summary: string
  fields: string[]
  skills: string[]
  collaboration: string
  deadline: string
  benefitsText: string
  expectedText: string
  teamSize: string
}

type Field =
  | 'title'
  | 'description'
  | 'summary'
  | 'fields'
  | 'skills'
  | 'collaboration'
  | 'deadline'
  | 'benefitsText'
  | 'expectedText'

const EMPTY: Values = {
  attachments: [],
  title: '',
  description: '',
  summary: '',
  fields: [],
  skills: [],
  collaboration: COLLABORATION_OPTIONS[0].value,
  deadline: '',
  benefitsText:
    '• Được hướng dẫn chuyên môn: Nhận sự hỗ trợ và định hướng từ đội ngũ chuyên môn của doanh nghiệp\n• Trải nghiệm dự án thực tế: Tham gia giải quyết bài toán thực tế\n• Chứng nhận tham gia: Nhận giấy chứng nhận sau khi hoàn thành dự án',
  expectedText:
    '• Sản phẩm hoàn chỉnh: Đáp ứng các chức năng và yêu cầu nghiệp vụ đã đề ra\n• Mã nguồn và tài liệu: Bàn giao mã nguồn, tài liệu kỹ thuật, hướng dẫn cài đặt\n• Báo cáo tổng kết: Tổng hợp kết quả thực hiện và đề xuất phát triển tiếp theo',
  teamSize: '3 – 5 sinh viên',
}

/** Form đăng / sửa bài toán (Figma: 17. Form thêm bài toán (DN)) - Luồng 10, 12, 13, 15 */
export default function ProblemForm() {
  const session = useRequiredSession()
  const hydrated = useHydrated()
  const router = useRouter()
  const toast = useToast()
  const params = useSearchParams()
  const editId = params.get('edit')
  const version = useDbVersion()
  const draftKey = `uit-connect:draft:problem:${session.userId}`
  const [v, setV] = useState<Values>(EMPTY)
  const [errors, setErrors] = useState<Errors<Field>>({})
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const save = useAction(async (values: Values) => {
    const input = {
      title: values.title,
      summary: values.summary,
      description: values.description
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean),
      field: values.fields[0],
      skills: values.skills,
      collaboration: values.collaboration,
      deadline: values.deadline,
      teamSize: values.teamSize,
      attachments: values.attachments,
      benefitsText: values.benefitsText,
      expectedText: values.expectedText,
    }
    return editId ? updateProblem(editId, input) : createProblem(session.userId, input)
  })

  // Nạp bài cần sửa hoặc bản nháp
  useEffect(() => {
    // nạp lại 1 lần sau khi dữ liệu đã lưu trong trình duyệt được đọc (version >= 1)
    const key = `${editId ?? 'new'}:${version >= 1}`
    if (loadedFor === key) return
    if (editId) {
      const p = read().problems.find((x) => x.id === editId && x.companyId === session.userId)
      if (!p) return
      setV({
        attachments: p.attachments,
        title: p.title,
        description: p.description.join('\n'),
        summary: p.summary,
        fields: [p.field],
        skills: p.skills,
        collaboration: p.collaboration,
        deadline: p.deadline,
        benefitsText: p.benefits
          .map((b) => `• ${b.title}${b.description ? `: ${b.description}` : ''}`)
          .join('\n'),
        expectedText: p.expectedResults.map((x) => `• ${x}`).join('\n'),
        teamSize: p.teamSize,
      })
    } else {
      const d = loadDraft<Values>(draftKey)
      if (d) setV(d)
    }
    setLoadedFor(key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, version])

  const set = <K extends keyof Values>(k: K, val: Values[K]) => setV((x) => ({ ...x, [k]: val }))
  const editing = editId ? read().problems.find((x) => x.id === editId) : null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const today = new Date().toISOString().slice(0, 10)
    const next: Errors<Field> = {
      title: !v.title.trim() ? 'Vui lòng nhập tiêu đề bài toán.' : undefined,
      description: !v.description.trim() ? 'Vui lòng mô tả yêu cầu bài toán.' : undefined,
      summary: !v.summary.trim() ? 'Vui lòng nhập mô tả tóm tắt.' : undefined,
      fields: v.fields.length === 0 ? 'Vui lòng chọn lĩnh vực.' : undefined,
      skills: v.skills.length === 0 ? 'Vui lòng chọn ít nhất một kỹ năng' : undefined,
      deadline: !v.deadline
        ? 'Vui lòng chọn thời hạn.'
        : v.deadline < today
          ? 'Thời hạn phải sau hôm nay.'
          : undefined,
      benefitsText: !v.benefitsText.trim() ? 'Vui lòng nhập quyền lợi.' : undefined,
      expectedText: !v.expectedText.trim() ? 'Vui lòng nhập kết quả mong đợi.' : undefined,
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
          ? 'Đã lưu thay đổi. Bài đăng chuyển về trạng thái Chờ duyệt.'
          : 'Đã đăng tải bài toán. Bài đăng đang chờ giảng viên duyệt.',
      )
      router.push('/manage/company-posts')
    }
  }

  if (!hydrated) return null

  return (
    <PageContainer width="narrow">
      <PageSectionHeader
        title={editId ? 'Chỉnh sửa bài toán' : 'Thêm bài toán mới'}
        description={
          <>
            Bài toán sau khi đăng tải sẽ ở trạng thái <em>Chờ duyệt</em> và chỉ hiển thị công khai khi được
            giảng viên duyệt.
            {editing &&
              editing.status === 'approved' &&
              ' Bài đang công khai sẽ tạm ẩn cho tới khi được duyệt lại.'}
          </>
        }
        className="mb-4"
      />
      <form
        onSubmit={submit}
        noValidate
        className="flex flex-col gap-8 rounded-card border border-line bg-white p-6 shadow-card sm:p-8"
      >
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
          <FormField label="Tiêu đề bài toán" htmlFor="title" required error={errors.title}>
            <TextInput
              id="title"
              inputSize="sm"
              value={v.title}
              onChange={(e) => set('title', e.target.value)}
              invalid={!!errors.title}
            />
          </FormField>
          <FormField label="Mô tả yêu cầu bài toán" htmlFor="desc" required error={errors.description}>
            <Textarea
              id="desc"
              rows={7}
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
        </FormSection>

        <FormSection title="Phân loại và yêu cầu">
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
            <FormField label="Kỹ năng mong muốn" htmlFor="skills" required error={errors.skills}>
              <TagInput
                id="skills"
                value={v.skills}
                onChange={(x) => set('skills', x)}
                suggestions={SKILLS}
                placeholder="Chọn ít nhất một kỹ năng…"
                invalid={!!errors.skills}
              />
            </FormField>
            <FormField label="Hình thức hợp tác" htmlFor="collab" required>
              <Select
                id="collab"
                inputSize="sm"
                options={COLLABORATION_OPTIONS}
                value={v.collaboration}
                onChange={(e) => set('collaboration', e.target.value)}
              />
            </FormField>
            <FormField label="Thời hạn" htmlFor="deadline" required error={errors.deadline}>
              <TextInput
                id="deadline"
                type="date"
                inputSize="sm"
                value={v.deadline}
                onChange={(e) => set('deadline', e.target.value)}
                invalid={!!errors.deadline}
              />
            </FormField>
          </div>
          <FormField
            label="Quyền lợi khi hợp tác"
            htmlFor="benefits"
            required
            hint="Quyền lợi cơ bản khi hợp tác, chỉnh sửa nếu cần. Mỗi dòng một quyền lợi."
            error={errors.benefitsText}
          >
            <Textarea
              id="benefits"
              rows={4}
              value={v.benefitsText}
              onChange={(e) => set('benefitsText', e.target.value)}
              invalid={!!errors.benefitsText}
            />
          </FormField>
          <FormField
            label="Kết quả mong đợi"
            htmlFor="expected"
            required
            hint="Kết quả mong đợi khi bàn giao, chỉnh sửa nếu cần."
            error={errors.expectedText}
          >
            <Textarea
              id="expected"
              rows={4}
              value={v.expectedText}
              onChange={(e) => set('expectedText', e.target.value)}
              invalid={!!errors.expectedText}
            />
          </FormField>
          <FormField label="Quy mô nhóm mong muốn" htmlFor="team">
            <TextInput
              id="team"
              inputSize="sm"
              value={v.teamSize}
              onChange={(e) => set('teamSize', e.target.value)}
            />
          </FormField>
        </FormSection>

        <div className="flex flex-wrap justify-end gap-3 border-t border-line-2 pt-5">
          {!editId && (
            <Button
              variant="outline"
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
