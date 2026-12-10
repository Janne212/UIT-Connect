'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import type React from 'react'
import { useRouter } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
import EditableTagList from '@/components/ui/edit-profile-panel/editable-tag-list'
import FormField from '@/components/ui/formfield/formfield'
import Icon from '@/components/ui/icon/icon'
import Select from '@/components/ui/input/select'
import TextInput from '@/components/ui/input/text'
import Textarea from '@/components/ui/input/textarea'
import PageSectionHeader from '@/components/ui/pagehero/section'
import ProfileSidebarCard, { SidebarAchievement } from '@/components/ui/card/profile-sidebar'
import { useToast } from '@/components/ui/toast/toast'
import { getStudentSync, updateStudent } from '@/api/users'
import type { ApiError } from '@/api/errors'
import { MAJOR_OPTIONS, facultyOfMajor } from '@/constants/options'
import { useAction, useDbVersion } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { hasErrors, isEmail, isPhone, type Errors } from '@/lib/validate'
import type { Achievement, Experience, Student } from '@/types'
import { AvatarPicker, SettingsCard, SettingsLayout } from './settings-shared'

type Field = 'name' | 'email' | 'phone'

/** Chỉnh sửa hồ sơ sinh viên (Figma: 13. Chỉnh sửa hồ sơ (SV)) */
export default function StudentSettingsForm() {
  const session = useRequiredSession()
  const router = useRouter()
  const toast = useToast()
  const version = useDbVersion()
  const [form, setForm] = useState<Student | null>(null)
  const [newAch, setNewAch] = useState<Achievement>({ title: '', year: '' })
  const [newExp, setNewExp] = useState<Experience>({
    period: '',
    title: '',
    organization: '',
    description: '',
  })
  // U-63: dòng nhập thành tích / hoạt động mới chỉ hiện khi bấm nút "+" ở dưới (trước: luôn có sẵn dòng nhập ở trên
  // VÀ nút "+" ở dưới, trông như lặp 2 chỗ thêm). Nhập xong (Enter / bấm ra ngoài) thì dòng nhập đóng, nút "+" hiện lại
  const [achOpen, setAchOpen] = useState(false)
  const [expOpen, setExpOpen] = useState(false)
  const cancelled = useRef(false)
  const [errors, setErrors] = useState<Errors<Field>>({})
  // U-45: chữ của ô Giới thiệu giữ nguyên như người dùng gõ (trước: mỗi phím gõ tách đoạn rồi cắt khoảng trắng ở cuối,
  // nên không gõ được dấu cách / xuống dòng: "Tôi là" thành "Tôilà"). Tách đoạn khi lưu.
  const [bioText, setBioText] = useState<string | null>(null)
  const save = useAction(updateStudent)

  // Nạp dữ liệu hiện tại (kể cả sau khi dữ liệu localStorage được nạp)
  useEffect(() => {
    if (!form || version <= 1) setForm(structuredClone(getStudentSync(session.userId)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.userId, version])

  if (!form) return null
  const set = <K extends keyof Student>(k: K, v: Student[K]) => {
    save.setError(null)
    setForm((f) => (f ? { ...f, [k]: v } : f))
  }
  // U-45: lỗi từ server (trước: lưu lỗi thì không báo gì). Lỗi của ô có trên form thì hiện dưới ô đó
  const apiError = save.error as ApiError | null
  const err = (f: Field) => errors[f] ?? (apiError?.field === f ? apiError.message : undefined)
  const apiFieldShown = !!apiError?.field && (['name', 'email', 'phone'] as string[]).includes(apiError.field)

  // Thêm vào danh sách (chưa lưu hồ sơ). Enter trong các ô này chỉ thêm, không gửi form.
  // Bỏ trống tên thì chỉ đóng dòng nhập
  const addAchievement = () => {
    if (newAch.title.trim())
      set('achievements', [...form.achievements, { title: newAch.title.trim(), year: newAch.year.trim() }])
    setNewAch({ title: '', year: '' })
    setAchOpen(false)
  }
  const addExperience = () => {
    if (newExp.title.trim()) set('experiences', [...form.experiences, newExp])
    setNewExp({ period: '', title: '', organization: '', description: '' })
    setExpOpen(false)
  }
  // Enter: thêm; Esc: bỏ dòng đang nhập
  const enterTo = (fn: () => void, cancel: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      fn()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelled.current = true
      cancel()
    }
  }
  const cancelAch = () => {
    setNewAch({ title: '', year: '' })
    setAchOpen(false)
  }
  const cancelExp = () => {
    setNewExp({ period: '', title: '', organization: '', description: '' })
    setExpOpen(false)
  }
  // Bấm ra ngoài dòng nhập (focus rời khỏi cả dòng) = nhập xong
  const commitOnLeave = (fn: () => void) => (e: React.FocusEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
    if (cancelled.current) {
      cancelled.current = false
      return
    }
    fn()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Errors<Field> = {
      name: !form.name.trim() ? 'Vui lòng nhập họ và tên.' : undefined,
      email: !isEmail(form.email) ? 'Email không hợp lệ.' : undefined,
      phone: !isPhone(form.phone) ? 'Số điện thoại không hợp lệ.' : undefined,
    }
    setErrors(next)
    if (hasErrors(next)) return
    const achievements = newAch.title.trim() ? [...form.achievements, newAch] : form.achievements
    const experiences = newExp.title.trim() ? [...form.experiences, newExp] : form.experiences
    const bio = (bioText ?? form.bio.join('\n\n'))
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
    const res = await save.run(session.userId, { ...form, bio, achievements, experiences })
    if (res) {
      toast.show('Đã lưu thông tin hồ sơ.')
      router.push(`/profiles/student/${session.userId}`)
    }
  }

  return (
    <PageContainer>
      <PageSectionHeader title="Thông tin tài khoản" className="mb-8" />
      <form onSubmit={submit} noValidate>
        <SettingsLayout
          aside={
            <>
              <AvatarPicker
                name={form.name}
                src={form.avatarUrl}
                tone="brand"
                onChange={(url) => set('avatarUrl', url)}
                onError={(m) => toast.show(m, 'danger')}
              />
              <ProfileSidebarCard title="Thành tích & Giải thưởng" className="w-full">
                <ul className="flex flex-col gap-4">
                  {form.achievements.map((a, i) => (
                    <li key={i} className="group flex items-start justify-between gap-2">
                      <SidebarAchievement {...a} />
                      <button
                        type="button"
                        aria-label={`Xóa ${a.title}`}
                        onClick={() =>
                          set(
                            'achievements',
                            form.achievements.filter((_, j) => j !== i),
                          )
                        }
                        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                      >
                        <Icon name="x" size={14} />
                      </button>
                    </li>
                  ))}
                  {achOpen && (
                    <li className="flex gap-3" onBlur={commitOnLeave(addAchievement)}>
                      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft/60 text-accent-text/60">
                        <Icon name="award" size={13} />
                      </span>
                      <span className="flex flex-1 flex-col">
                        <input
                          value={newAch.title}
                          onChange={(e) => setNewAch((a) => ({ ...a, title: e.target.value }))}
                          onKeyDown={enterTo(addAchievement, cancelAch)}
                          autoFocus
                          placeholder="Tên thành tích"
                          aria-label="Tên thành tích mới"
                          className="bg-transparent text-body text-text outline-none placeholder:text-text-3"
                        />
                        <input
                          value={newAch.year}
                          onChange={(e) => setNewAch((a) => ({ ...a, year: e.target.value }))}
                          onKeyDown={enterTo(addAchievement, cancelAch)}
                          placeholder="Năm (không bắt buộc)"
                          aria-label="Năm đạt thành tích"
                          className="bg-transparent text-caption text-text outline-none placeholder:text-muted"
                        />
                      </span>
                    </li>
                  )}
                </ul>
                {!achOpen && (
                  <button
                    type="button"
                    onClick={() => setAchOpen(true)}
                    className={`flex items-center gap-3 text-body font-medium text-text hover:text-brand ${
                      form.achievements.length ? 'mt-4' : ''
                    }`}
                  >
                    <Icon name="plus" size={16} /> Thêm thành tích
                  </button>
                )}
              </ProfileSidebarCard>
            </>
          }
        >
          <SettingsCard
            title="Thông tin sinh viên"
            footer={
              <>
                {apiError && (
                  <p role="alert" className="mr-auto self-center text-caption text-danger">
                    {apiFieldShown ? 'Vui lòng kiểm tra lại các ô báo lỗi.' : apiError.message}
                  </p>
                )}
                <Button variant="secondary" onClick={() => router.back()}>
                  Hủy
                </Button>
                <Button type="submit" disabled={save.pending}>
                  {save.pending ? 'Đang lưu…' : 'Lưu thông tin'}
                </Button>
              </>
            }
          >
            <FormField label="Họ và tên" htmlFor="name" error={err('name')}>
              <TextInput
                id="name"
                inputSize="sm"
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                invalid={!!err('name')}
              />
            </FormField>
            <FormField label="Mô tả ngắn" htmlFor="headline">
              <TextInput
                id="headline"
                inputSize="sm"
                value={form.headline}
                onChange={(e) => set('headline', e.target.value)}
              />
            </FormField>
            {/* L-09: chọn ngành, khoa tự theo ngành */}
            <FormField
              label="Ngành"
              htmlFor="major"
              hint={
                form.major && facultyOfMajor(form.major)
                  ? `Thuộc khoa ${facultyOfMajor(form.major)}.`
                  : undefined
              }
            >
              <Select
                id="major"
                inputSize="sm"
                options={MAJOR_OPTIONS}
                placeholder="Chọn ngành"
                value={form.major ?? ''}
                onChange={(e) =>
                  setForm((f) =>
                    f
                      ? { ...f, major: e.target.value, faculty: facultyOfMajor(e.target.value) || f.faculty }
                      : f,
                  )
                }
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Email" htmlFor="email" error={err('email')}>
                <TextInput
                  id="email"
                  inputSize="sm"
                  type="email"
                  value={form.email}
                  onChange={(e) => set('email', e.target.value)}
                  invalid={!!err('email')}
                  placeholder="email@gmail.com"
                />
              </FormField>
              <FormField label="Số điện thoại" htmlFor="phone" error={err('phone')}>
                <TextInput
                  id="phone"
                  inputSize="sm"
                  value={form.phone}
                  onChange={(e) => set('phone', e.target.value)}
                  invalid={!!err('phone')}
                  placeholder="+84"
                />
              </FormField>
              <FormField label="Github" htmlFor="github">
                <TextInput
                  id="github"
                  inputSize="sm"
                  value={form.github}
                  onChange={(e) => set('github', e.target.value)}
                  placeholder="Link Github (nếu có)"
                />
              </FormField>
              <FormField label="Portfolio" htmlFor="portfolio">
                <TextInput
                  id="portfolio"
                  inputSize="sm"
                  value={form.portfolio}
                  onChange={(e) => set('portfolio', e.target.value)}
                  placeholder="Link portfolio (nếu có)"
                />
              </FormField>
            </div>
            <FormField label="Giới thiệu" htmlFor="bio">
              <Textarea
                id="bio"
                rows={6}
                value={bioText ?? form.bio.join('\n\n')}
                onChange={(e) => {
                  save.setError(null)
                  setBioText(e.target.value)
                }}
                placeholder="Tóm tắt định hướng nghiên cứu và phát triển ứng dụng của bạn."
              />
            </FormField>
            <div>
              <p className="mb-3 text-caption font-semibold text-text-2">Kỹ năng</p>
              <div className="flex flex-col gap-4">
                <EditableTagList
                  label="Ngôn ngữ lập trình"
                  value={form.skills.languages}
                  onChange={(v) => set('skills', { ...form.skills, languages: v })}
                />
                <EditableTagList
                  label="Công nghệ & Kỹ thuật"
                  value={form.skills.tools}
                  onChange={(v) => set('skills', { ...form.skills, tools: v })}
                />
                <EditableTagList
                  label="Ngoại ngữ"
                  value={form.skills.foreign}
                  onChange={(v) => set('skills', { ...form.skills, foreign: v })}
                />
              </div>
            </div>
            <div>
              <p className="mb-1 text-caption font-semibold text-text-2">Kinh nghiệm & Hoạt động</p>
              {form.experiences.map((x, i) => (
                <div
                  key={i}
                  className="group grid gap-2 border-t border-line-2 py-4 sm:grid-cols-[130px_minmax(0,1fr)_auto] sm:gap-6"
                >
                  <p className="text-caption font-bold text-text-strong uppercase">{x.period}</p>
                  <div>
                    <p className="font-heading text-subtitle font-semibold text-ink">{x.title}</p>
                    <p className="text-small text-text-2">{x.organization}</p>
                    <p className="mt-2 text-small leading-6 text-text-3">{x.description}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Xóa ${x.title}`}
                    onClick={() =>
                      set(
                        'experiences',
                        form.experiences.filter((_, j) => j !== i),
                      )
                    }
                    className="inline-flex size-6 shrink-0 items-center justify-center self-start rounded-full text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                  >
                    <Icon name="x" size={14} />
                  </button>
                </div>
              ))}
              {expOpen ? (
                <div
                  className="grid gap-2 border-t border-line-2 py-4 sm:grid-cols-[130px_minmax(0,1fr)] sm:gap-6"
                  onBlur={commitOnLeave(addExperience)}
                >
                  <input
                    value={newExp.period}
                    onChange={(e) => setNewExp((x) => ({ ...x, period: e.target.value }))}
                    onKeyDown={enterTo(addExperience, cancelExp)}
                    autoFocus
                    placeholder="Thời gian"
                    aria-label="Thời gian hoạt động mới"
                    className="h-7 bg-transparent text-caption font-bold text-text outline-none placeholder:font-semibold placeholder:text-muted"
                  />
                  <div className="flex flex-col gap-1">
                    <input
                      value={newExp.title}
                      onChange={(e) => setNewExp((x) => ({ ...x, title: e.target.value }))}
                      onKeyDown={enterTo(addExperience, cancelExp)}
                      placeholder="Tên hoạt động"
                      aria-label="Tên hoạt động mới"
                      className="bg-transparent font-heading text-subtitle font-semibold text-ink outline-none placeholder:text-text-3"
                    />
                    <input
                      value={newExp.organization}
                      onChange={(e) => setNewExp((x) => ({ ...x, organization: e.target.value }))}
                      onKeyDown={enterTo(addExperience, cancelExp)}
                      placeholder="Tên đơn vị"
                      aria-label="Đơn vị"
                      className="bg-transparent text-small text-text outline-none placeholder:text-muted"
                    />
                    <input
                      value={newExp.description}
                      onChange={(e) => setNewExp((x) => ({ ...x, description: e.target.value }))}
                      onKeyDown={enterTo(addExperience, cancelExp)}
                      placeholder="Mô tả ngắn"
                      aria-label="Mô tả hoạt động"
                      className="bg-transparent text-small text-text outline-none placeholder:text-muted"
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setExpOpen(true)}
                  className={`flex items-center gap-3 text-body font-medium text-text hover:text-brand ${
                    form.experiences.length ? 'mt-3' : ''
                  }`}
                >
                  <Icon name="plus" size={16} /> Thêm hoạt động mới
                </button>
              )}
            </div>
          </SettingsCard>
        </SettingsLayout>
      </form>
    </PageContainer>
  )
}
