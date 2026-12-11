'use client'

import { useState } from 'react'
import Icon from '@/components/ui/icon/icon'
import { useSession } from '@/hooks/use-session'
import { useDbVersion } from '@/hooks/use-api'
import { listDemoAccounts } from '@/api/auth'
import { getUserSummarySync } from '@/api/users'
import { getDataset, resetDb, setDataset } from '@/api/mock/db'
import { MOCK_DATASET_LABEL, type MockDataset } from '@/api/mock/datasets'
import { ROLE_LABEL } from '@/constants/roles'

/**
 * THANH ĐỔI VAI TRÒ - CHỈ HIỆN KHI CHẠY `npm run dev`.
 * Bấm để đăng nhập nhanh bằng tài khoản test, hoặc khôi phục dữ liệu mẫu.
 * U-41: đổi bộ dữ liệu mẫu (Nhiều: nền tảng chạy lâu; Ít: vài bài, 1 kết nối hoàn thành; Mới lập: chỉ có tài khoản
 * test) để xem trang chủ và các danh sách khi ít hay chưa có dữ liệu. Đổi bộ thì mất các thay đổi đã lưu.
 * Không xuất hiện trong bản build production.
 */
export default function DevRoleSwitcher() {
  useDbVersion()
  const { session, signIn, signOut } = useSession()
  const [open, setOpen] = useState(false)

  if (process.env.NODE_ENV === 'production') return null

  const accounts = listDemoAccounts()
  const dataset = getDataset()

  return (
    <div className="fixed bottom-4 left-4 z-40 flex flex-col items-start font-sans">
      {open && (
        <div className="mb-2 w-[280px] animate-pop-in rounded-card border border-line bg-white p-3 shadow-modal">
          <p className="px-1 pb-2 text-caption font-semibold text-text-3 uppercase">
            Đổi vai trò (chỉ khi dev)
          </p>
          <div role="group" aria-label="Bộ dữ liệu mẫu" className="mb-2 flex items-center gap-2 px-1">
            <span className="text-caption text-text-3">Dữ liệu</span>
            <div className="ml-auto flex rounded-pill bg-surface p-0.5">
              {(Object.keys(MOCK_DATASET_LABEL) as MockDataset[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={dataset === d}
                  onClick={() => setDataset(d)}
                  className={`h-7 rounded-pill px-2.5 text-caption font-semibold transition-colors ${
                    dataset === d ? 'bg-white text-brand shadow-card' : 'text-text-2 hover:text-ink'
                  }`}
                >
                  {MOCK_DATASET_LABEL[d]}
                </button>
              ))}
            </div>
          </div>
          <ul className="flex flex-col gap-1">
            {accounts.map((a) => {
              const user = getUserSummarySync({ userId: a.id, role: a.role })
              const active = session?.userId === a.id
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => signIn({ userId: a.id, role: a.role })}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-small transition-colors ${
                      active ? 'bg-brand-soft text-brand' : 'hover:bg-surface'
                    }`}
                  >
                    <span className="truncate font-medium">{user?.name ?? a.email}</span>
                    <span className="shrink-0 text-caption text-text-3">{ROLE_LABEL[a.role]}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line-2 pt-2">
            <button
              type="button"
              onClick={signOut}
              className="rounded-lg px-2 py-1.5 text-caption font-semibold text-text-2 hover:bg-surface"
            >
              Làm khách
            </button>
            <button
              type="button"
              onClick={() => {
                resetDb()
                setOpen(false)
              }}
              className="rounded-lg px-2 py-1.5 text-caption font-semibold text-danger-strong hover:bg-danger-soft"
            >
              Khôi phục dữ liệu mẫu
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-2 rounded-pill bg-[#0b1b4d] px-3.5 text-caption font-semibold text-on-brand shadow-modal hover:bg-[#0f2972] dark:bg-brand-soft dark:hover:bg-brand-softer"
      >
        <Icon name="users" size={14} />
        {session ? ROLE_LABEL[session.role] : 'Khách'}
      </button>
    </div>
  )
}
