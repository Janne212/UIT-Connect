'use client'

import { usePathname } from 'next/navigation'
import LinkButton from '@/components/ui/button/link-button'
import Icon, { type IconName } from '@/components/ui/icon/icon'
import { can } from '@/constants/roles'
import type { HomeScale, Role } from '@/types'

type Kind = 'problems' | 'products'

/**
 * Có hiện khung mời không: chỉ khi không lọc gì (sắp xếp không tính) và nền tảng mới lập / còn ít dữ liệu theo cùng
 * mức với trang chủ (`scale` của usePlatformScale: bảng Post dưới HOME_FEW_POSTS = 20 dòng), hoặc danh sách đang trống.
 * (Trước 11/12/2026: dưới 10 bài của riêng trang đang xem.)
 */
export function isFewPosts(scale: HomeScale | undefined, total: number | undefined, filtered: boolean) {
  return total !== undefined && !filtered && (scale === 'few' || scale === 'empty' || total === 0)
}

/** Vai trò có khung mời (giảng viên / quản trị không đăng bài) */
export function hasMarketplaceCta(role: Role | undefined) {
  return !role || can(role, 'createProblem') || can(role, 'createProduct')
}

interface Cta {
  icon: IconName
  title: string
  description: string
  action: [href: string, label: string]
  login?: boolean
}

/** Nội dung khung theo vai trò và trang đang xem; giảng viên / quản trị không đăng bài nên không có khung */
function ctaFor(kind: Kind, role: Role | undefined, total: number): Cta | null {
  const none = total === 0
  if (can(role, 'createProblem'))
    return {
      icon: 'file-plus',
      title: none
        ? 'Chưa có bài toán nào: hãy là doanh nghiệp đầu tiên'
        : 'Đăng bài toán của doanh nghiệp bạn',
      description:
        kind === 'problems'
          ? 'Đăng bài toán thực tế, nhận đề xuất từ các nhóm sinh viên UIT và theo dõi tiến độ theo từng mốc. Giảng viên duyệt bài trước khi công khai.'
          : 'Chưa thấy sản phẩm phù hợp? Đăng bài toán để các nhóm sinh viên UIT chủ động gửi đề xuất giải pháp cho doanh nghiệp.',
      action: ['/forms/problem', 'Đăng bài toán'],
    }
  if (can(role, 'createProduct'))
    return {
      icon: 'sparkles',
      title:
        none && kind === 'products'
          ? 'Chưa có sản phẩm nào: hãy là người đầu tiên'
          : 'Giới thiệu sản phẩm của bạn',
      description:
        kind === 'products'
          ? 'Đăng project, product hay paper của bạn hoặc nhóm để doanh nghiệp tìm thấy và mời hợp tác.'
          : 'Trong lúc chờ thêm bài toán mới, hãy đăng sản phẩm của bạn hoặc nhóm để doanh nghiệp tìm thấy và mời hợp tác.',
      action: ['/forms/product', 'Đăng sản phẩm'],
    }
  if (!role)
    return kind === 'problems'
      ? {
          icon: 'building',
          title: 'Doanh nghiệp có bài toán cần giải?',
          description:
            'Đăng ký tài khoản doanh nghiệp để đăng bài toán và nhận đề xuất từ sinh viên UIT. Sinh viên đăng nhập để theo dõi bài toán mới.',
          action: ['/register/company', 'Đăng ký doanh nghiệp'],
          login: true,
        }
      : {
          icon: 'sparkles',
          title: 'Bạn là sinh viên UIT?',
          description:
            'Đăng ký tài khoản sinh viên để giới thiệu sản phẩm, tham gia nhóm và kết nối với doanh nghiệp.',
          action: ['/register/student', 'Đăng ký sinh viên'],
          login: true,
        }
  return null
}

/**
 * U-64: trang Bài toán / Sản phẩm khi nền tảng mới lập / ít bài (không lọc, xem isFewPosts): khung mời như ở
 * trang chủ: doanh nghiệp đăng bài toán, sinh viên đăng sản phẩm, khách đăng ký / đăng nhập. Nút mời dùng màu cam
 * (variant accent) như các nút kêu gọi khác.
 */
export default function MarketplaceCta({ kind, role, total }: { kind: Kind; role?: Role; total: number }) {
  const pathname = usePathname()
  const cta = ctaFor(kind, role, total)
  if (!cta) return null
  return (
    <section className="flex animate-rise-in flex-col items-center rounded-card border border-dashed border-brand/40 bg-white/70 px-6 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-brand-softer text-brand">
        <Icon name={cta.icon} size={26} strokeWidth={1.6} />
      </span>
      <h2 className="mt-4 text-heading">{cta.title}</h2>
      <p className="mt-1.5 max-w-lg text-body text-text-2">{cta.description}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <LinkButton href={cta.action[0]} variant="accent" size="md">
          {cta.action[1]}
        </LinkButton>
        {cta.login && (
          <LinkButton href={`/login?next=${encodeURIComponent(pathname)}`} variant="outline" size="md">
            Đăng nhập
          </LinkButton>
        )}
      </div>
    </section>
  )
}
