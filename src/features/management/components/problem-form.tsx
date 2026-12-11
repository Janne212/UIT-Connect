'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { safeInternalPath } from '@/lib/utils'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
import LinkButton from '@/components/ui/button/link-button'
import EmptyState from '@/components/ui/empty-state/empty-state'
import FileDropzone from '@/components/ui/file-dropzone/file-dropzone'
import FormField from '@/components/ui/formfield/formfield'
import DateInput from '@/components/ui/input/date-input'
import Select from '@/components/ui/input/select'
import TagInput from '@/components/ui/input/tag-input'
import TextInput from '@/components/ui/input/text'
import Textarea from '@/components/ui/input/textarea'
import ConfirmDialog from '@/components/ui/modal/confirm-dialog'
import PageSectionHeader from '@/components/ui/pagehero/section'
import { useToast } from '@/components/ui/toast/toast'
import { createProblem, getProblem, updateProblem } from '@/api/problems'
import type { ApiError } from '@/api/errors'
import { BACKEND } from '@/api/backend/config'
import { todayVN } from '@/lib/time'
import { read } from '@/api/mock/db'
import { COLLABORATION_OPTIONS, FIELDS, SKILLS } from '@/constants/options'
import { useAction, useDbVersion, useHydrated } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { hasErrors, type Errors } from '@/lib/validate'
import { canonicalTags } from '@/lib/format'
import type { Attachment } from '@/types'
import { FormSection, sameValues, useDraftAutosave } from './form-shared'
import UcaiSummaryField from './ucai-summary-field'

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

const FORM_FIELDS: Field[] = [
  'title',
  'description',
  'summary',
  'fields',
  'skills',
  'deadline',
  'benefitsText',
  'expectedText',
]
/** Tên ô mà lớp nối báo lỗi (FIELD_ALIAS) -> tên ô của form này */
const API_FIELD: Record<string, Field> = { field: 'fields' }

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
  teamSize: '3 - 5 sinh viên',
}

/** Form đăng / sửa bài toán (Figma: 17. Form thêm bài toán (DN)) - Luồng 10, 12, 13, 15 */
export default function ProblemForm() {
  const session = useRequiredSession()
  const hydrated = useHydrated()
  const router = useRouter()
  const toast = useToast()
  const params = useSearchParams()
  const editId = params.get('edit')
  // U-20: mở từ trang chi tiết bài (?from=/...) thì lưu / hủy xong quay lại trang đó, không về trang quản lý
  const back = safeInternalPath(params.get('from'), '/manage/company-posts')
  const version = useDbVersion()
  const draftKey = `uit-connect:draft:problem:${session.userId}`
  const [v, setV] = useState<Values>(EMPTY)
  const [errors, setErrors] = useState<Errors<Field>>({})
  const [ucaiTrigger, setUcaiTrigger] = useState(0)
  const setSummary = useCallback((summary: string) => setV((x) => ({ ...x, summary })), [])
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const fetchedFor = useRef<string | null>(null)
  const [notFound, setNotFound] = useState(false)
  // giá trị lúc mở form (bài mới: form trống; sửa bài: nội dung bài) để biết người dùng đã sửa gì chưa
  const [original, setOriginal] = useState<Values>(EMPTY)
  const [cancelOpen, setCancelOpen] = useState(false)
  // U-06: bài mới tự lưu nháp vào trình duyệt; sửa bài thì không
  const draftReady = !editId && loadedFor === `new:${version >= 1}`
  const draft = useDraftAutosave(draftKey, v, EMPTY, draftReady)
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
    // "Lưu & gửi duyệt": bài bị từ chối được gửi duyệt lại ngay; bài đã duyệt tự mở lượt duyệt mới (L-02)
    return editId ? updateProblem(editId, input, true) : createProblem(session.userId, input)
  })

  // Nạp bài cần sửa hoặc bản nháp
  useEffect(() => {
    // nạp lại 1 lần sau khi dữ liệu đã lưu trong trình duyệt được đọc (version >= 1)
    const key = `${editId ?? 'new'}:${version >= 1}`
    if (loadedFor === key) return
    if (editId) {
      const p = read().problems.find((x) => x.id === editId && x.companyId === session.userId)
      if (!p) {
        // Chế độ BACKEND: bài chưa có trong bộ nhớ đệm -> tải về (xong thì effect chạy lại)
        if (BACKEND && fetchedFor.current !== editId) {
          fetchedFor.current = editId
          getProblem(editId)
            .then((x) => !x && setNotFound(true))
            .catch(() => setNotFound(true))
        } else if (version >= 1) setNotFound(true)
        return
      }
      setNotFound(false)
      const loaded: Values = {
        attachments: p.attachments,
        title: p.title,
        description: p.description.join('\n'),
        summary: p.summary,
        // U-86: tên cũ ("Trí tuệ nhân tạo", "NLP") đổi sang tên trong danh mục mới
        fields: canonicalTags([p.field], FIELDS),
        skills: canonicalTags(p.skills, SKILLS),
        collaboration: p.collaboration,
        deadline: p.deadline,
        benefitsText: p.benefits
          .map((b) => `• ${b.title}${b.description ? `: ${b.description}` : ''}`)
          .join('\n'),
        expectedText: p.expectedResults.map((x) => `• ${x}`).join('\n'),
        teamSize: p.teamSize,
      }
      setV(loaded)
      setOriginal(loaded)
    } else {
      // U-80: tệp chọn từ máy của bản nháp mở lại sau (IndexedDB)
      const restored = draft.restore((files) => setV((x) => ({ ...x, attachments: [...x.attachments, ...files] })))
      // U-86: bản nháp cũ có thể còn tên lĩnh vực / kỹ năng cũ
      if (restored)
        setV({
          ...restored,
          fields: canonicalTags(restored.fields, FIELDS),
          skills: canonicalTags(restored.skills, SKILLS),
        })
      setOriginal(EMPTY)
    }
    setLoadedFor(key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, version])

  // "Hủy": bỏ bài đang soạn (xóa bản nháp) hoặc bỏ các thay đổi chưa lưu, rồi về trang quản lý bài đăng (hoặc trang chi tiết đã mở form, U-20)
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
    const today = todayVN()
    const next: Errors<Field> = {
      title: !v.title.trim() ? 'Vui lòng nhập tiêu đề bài toán.' : undefined,
      description: !v.description.trim() ? 'Vui lòng mô tả yêu cầu bài toán.' : undefined,
      summary: !v.summary.trim() ? 'Vui lòng nhập mô tả tóm tắt.' : undefined,
      fields:
        v.fields.length === 0
          ? 'Vui lòng chọn lĩnh vực.'
          : !FIELDS.includes(v.fields[0])
            ? 'Hãy chọn lĩnh vực trong danh sách.' // U-84: bản nháp cũ có thể còn lĩnh vực gõ tự do
            : undefined,
      skills: v.skills.length === 0 ? 'Vui lòng chọn ít nhất một kỹ năng' : undefined,
      deadline: !v.deadline
        ? 'Vui lòng chọn thời hạn.'
        : v.deadline < today
          ? 'Thời hạn phải từ hôm nay trở đi.' // D-04: luật là từ hôm nay trở đi (form cho chọn hôm nay)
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
      // sửa bài không đụng tới bản nháp của bài mới đang soạn dở
      if (!editId) draft.discard()
      toast.show(
        editId
          ? 'Đã lưu thay đổi. Bài đăng chuyển về trạng thái Chờ duyệt.'
          : 'Đã đăng tải bài toán. Bài đăng đang chờ giảng viên duyệt.',
      )
      router.push(back)
    }
  }

  if (!hydrated) return null
  // U-45: sửa bài không tìm thấy (đã xóa / không phải bài của mình): báo rõ thay vì form trống (trước: bấm lưu còn báo thành công)
  if (editId && notFound) {
    return (
      <PageContainer width="narrow">
        <EmptyState
          variant="card"
          title="Không tìm thấy bài toán"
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
      <PageSectionHeader title={editId ? 'Chỉnh sửa bài toán' : 'Thêm bài toán mới'} className="mb-4" />
      <form
        onSubmit={submit}
        noValidate
        className="flex flex-col gap-8 rounded-card border border-line bg-white p-6 shadow-card sm:p-8"
      >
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
          <FormField label="Tiêu đề bài toán" htmlFor="title" required error={err('title')}>
            <TextInput
              id="title"
              inputSize="sm"
              value={v.title}
              onChange={(e) => set('title', e.target.value)}
              invalid={!!err('title')}
            />
          </FormField>
          <FormField label="Mô tả yêu cầu bài toán" htmlFor="desc" required error={err('description')}>
            <Textarea
              id="desc"
              rows={7}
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
            kind="problem"
            trigger={ucaiTrigger}
            attachments={v.attachments}
            error={err('summary')}
          />
        </FormSection>

        <FormSection title="Phân loại và yêu cầu">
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
                // U-45: bài toán chỉ có một lĩnh vực (trước cho chọn 3 nhưng chỉ lưu lĩnh vực đầu)
                max={1}
              />
            </FormField>
            <FormField label="Kỹ năng mong muốn" htmlFor="skills" required error={err('skills')}>
              <TagInput
                id="skills"
                value={v.skills}
                onChange={(x) => set('skills', x)}
                suggestions={SKILLS}
                // U-86: như ô Công nghệ sử dụng của sản phẩm: tìm trong danh sách, gõ tên chưa có thì thêm mới
                searchable
                placeholder="Chọn ít nhất một kỹ năng…"
                searchPlaceholder="Tìm hoặc thêm kỹ năng…"
                invalid={!!err('skills')}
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
            <FormField label="Thời hạn" htmlFor="deadline" required error={err('deadline')}>
              <DateInput
                id="deadline"
                inputSize="sm"
                value={v.deadline}
                min={todayVN()}
                onChange={(e) => set('deadline', e.target.value)}
                invalid={!!err('deadline')}
              />
            </FormField>
          </div>
          <FormField
            label="Quyền lợi khi hợp tác"
            htmlFor="benefits"
            required
            hint="Quyền lợi cơ bản khi hợp tác, chỉnh sửa nếu cần. Mỗi dòng một quyền lợi."
            error={err('benefitsText')}
          >
            <Textarea
              id="benefits"
              rows={4}
              value={v.benefitsText}
              onChange={(e) => set('benefitsText', e.target.value)}
              invalid={!!err('benefitsText')}
            />
          </FormField>
          <FormField
            label="Kết quả mong đợi"
            htmlFor="expected"
            required
            hint="Kết quả mong đợi khi bàn giao, chỉnh sửa nếu cần."
            error={err('expectedText')}
          >
            <Textarea
              id="expected"
              rows={4}
              value={v.expectedText}
              onChange={(e) => set('expectedText', e.target.value)}
              invalid={!!err('expectedText')}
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
        title={editId ? 'Hủy chỉnh sửa?' : 'Hủy bài toán đang soạn?'}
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
