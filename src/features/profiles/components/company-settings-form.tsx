'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import PageContainer from '@/components/shared/page-container/page-container'
import Button from '@/components/ui/button/button'
import FormField from '@/components/ui/formfield/formfield'
import Icon from '@/components/ui/icon/icon'
import TextInput from '@/components/ui/input/text'
import Textarea from '@/components/ui/input/textarea'
import PageSectionHeader from '@/components/ui/pagehero/section'
import ProfileSidebarCard from '@/components/ui/card/profile-sidebar'
import { useToast } from '@/components/ui/toast/toast'
import { getCompanySync, updateCompany } from '@/api/users'
import type { ApiError } from '@/api/errors'
import { useAction, useDbVersion } from '@/hooks/use-api'
import { useRequiredSession } from '@/hooks/use-session'
import { hasErrors, isEmail, isPhone, isUrl, type Errors } from '@/lib/validate'
import type { Company } from '@/types'
import { AvatarPicker, SettingsCard, SettingsLayout } from './settings-shared'
import { CapabilitiesEditor, DirectionsEditor } from './company-extra-fields'

type Field = 'name' | 'email' | 'phone' | 'website'

const inlineInput = 'w-full bg-transparent text-small text-text outline-none placeholder:text-text-3'

/** Chỉnh sửa hồ sơ doanh nghiệp (Figma: 11. Chỉnh sửa hồ sơ (DN)) */
export default function CompanySettingsForm() {
  const session = useRequiredSession()
  const router = useRouter()
  const toast = useToast()
  const version = useDbVersion()
  const [form, setForm] = useState<Company | null>(null)
  const [errors, setErrors] = useState<Errors<Field>>({})
  // U-45: chữ của ô Giới thiệu giữ nguyên như người dùng gõ (trước: mỗi phím gõ cắt mất dấu cách / xuống dòng ở cuối)
  const [aboutText, setAboutText] = useState<string | null>(null)
  // U-45: định hướng đang gõ dở (chưa bấm "Thêm") vẫn được lưu, như "Kinh nghiệm" của hồ sơ sinh viên
  const [directionDraft, setDirectionDraft] = useState({ label: '', title: '', description: '' })
  const save = useAction(updateCompany)

  useEffect(() => {
    if (!form || version <= 1) setForm(structuredClone(getCompanySync(session.userId)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.userId, version])

  if (!form) return null
  const set = <K extends keyof Company>(k: K, v: Company[K]) => {
    save.setError(null)
    setForm((f) => (f ? { ...f, [k]: v } : f))
  }
  // U-45: lỗi từ server (trước: lưu lỗi thì không báo gì)
  const apiError = save.error as ApiError | null
  const err = (f: Field) => errors[f] ?? (apiError?.field === f ? apiError.message : undefined)
  const apiFieldShown = !!apiError?.field && (['name', 'email', 'phone', 'website'] as string[]).includes(apiError.field)
  const setRep = (k: keyof Company['representative'], v: string) =>
    set('representative', { ...form.representative, [k]: v })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Errors<Field> = {
      name: !form.legalName.trim() ? 'Vui lòng nhập tên doanh nghiệp.' : undefined,
      email: form.email && !isEmail(form.email) ? 'Email không hợp lệ.' : undefined,
      phone: !isPhone(form.phone) ? 'Số điện thoại không hợp lệ.' : undefined,
      website: !isUrl(form.website) ? 'Website không hợp lệ.' : undefined,
    }
    setErrors(next)
    if (hasErrors(next)) return
    const about = (aboutText ?? form.about.join('\n\n'))
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
    const d = directionDraft
    const directions = d.title.trim()
      ? [...form.directions, { label: d.label.trim(), title: d.title.trim(), description: d.description.trim() }]
      : form.directions
    const res = await save.run(session.userId, {
      ...form,
      about,
      capabilities: form.capabilities.filter((c) => c.label.trim() || c.items.length),
      directions: directions.filter((d) => d.title.trim()),
    })
    if (res) {
      toast.show('Đã lưu thông tin doanh nghiệp.')
      router.push(`/profiles/company/${session.userId}`)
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
                initials={form.shortName}
                src={form.logoUrl}
                tone="accent"
                onChange={(url) => set('logoUrl', url)}
                onError={(m) => toast.show(m, 'danger')}
              />
              <ProfileSidebarCard title="Đại diện kết nối" className="w-full">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-ink">
                    <Icon name="user" size={16} />
                  </span>
                  <input
                    value={form.representative.name}
                    onChange={(e) => setRep('name', e.target.value)}
                    placeholder="Họ tên người đại diện"
                    aria-label="Họ tên người đại diện"
                    className="h-9 w-full rounded-control border border-line px-3 text-body font-semibold text-text-strong outline-none focus:border-brand"
                  />
                </div>
                <div className="mt-4 flex flex-col gap-2.5">
                  {(
                    [
                      ['mail', 'email', 'Nhập email tại đây'],
                      ['phone', 'phone', 'Nhập số điện thoại tại đây'],
                      ['building', 'website', 'Nhập trang web tại đây'],
                    ] as const
                  ).map(([icon, key, ph]) => (
                    <label key={key} className="flex items-center gap-2.5">
                      <Icon name={icon} size={14} className="text-text-3" />
                      <input
                        value={form.representative[key]}
                        onChange={(e) => setRep(key, e.target.value)}
                        placeholder={ph}
                        className={inlineInput}
                      />
                    </label>
                  ))}
                </div>
              </ProfileSidebarCard>
            </>
          }
        >
          <SettingsCard
            title="Thông tin doanh nghiệp"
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
            <FormField label="Tên doanh nghiệp" htmlFor="legalName" error={err('name')}>
              <TextInput
                id="legalName"
                inputSize="sm"
                value={form.legalName}
                onChange={(e) => set('legalName', e.target.value)}
                invalid={!!err('name')}
              />
            </FormField>
            <FormField label="Tên hiển thị / Mô tả ngắn" htmlFor="tagline">
              <TextInput
                id="tagline"
                inputSize="sm"
                value={form.tagline}
                onChange={(e) => set('tagline', e.target.value)}
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Email" htmlFor="email" error={err('email')}>
                <TextInput
                  id="email"
                  inputSize="sm"
                  value={form.email}
                  onChange={(e) => set('email', e.target.value)}
                  invalid={!!err('email')}
                  placeholder="Email doanh nghiệp"
                />
              </FormField>
              <FormField label="Số điện thoại" htmlFor="phone" error={err('phone')}>
                <TextInput
                  id="phone"
                  inputSize="sm"
                  value={form.phone}
                  onChange={(e) => set('phone', e.target.value)}
                  invalid={!!err('phone')}
                  placeholder="Số điện thoại"
                />
              </FormField>
            </div>
            <FormField label="Website" htmlFor="website" error={err('website')}>
              <TextInput
                id="website"
                inputSize="sm"
                value={form.website}
                onChange={(e) => set('website', e.target.value)}
                invalid={!!err('website')}
                placeholder="Website"
              />
            </FormField>
            <FormField label="Giới thiệu" htmlFor="about">
              <Textarea
                id="about"
                rows={8}
                value={aboutText ?? form.about.join('\n\n')}
                onChange={(e) => {
                  save.setError(null)
                  setAboutText(e.target.value)
                }}
              />
            </FormField>
            <CapabilitiesEditor value={form.capabilities} onChange={(v) => set('capabilities', v)} />
            <DirectionsEditor
              value={form.directions}
              onChange={(v) => set('directions', v)}
              draft={directionDraft}
              onDraftChange={setDirectionDraft}
            />
          </SettingsCard>
        </SettingsLayout>
      </form>
    </PageContainer>
  )
}
