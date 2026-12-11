import type { Connection, HomeData, HomePartner, HomeScale, HomeShowcase } from '@/types'
import type { HomeOverview, HomePartnerRow, HomeShowcaseRow } from '@/lib/mappers/home'
import { ACHIEVEMENTS, FACULTIES, PARTNERS, TESTIMONIALS } from '@/constants/home'
import { delay, read } from './mock/db'
import { BACKEND } from './backend/config'
import { call } from './backend/client'
import { getProblemState } from './problems'

/**
 * U-41: số dòng của bảng Post (mọi loại bài, mọi trạng thái duyệt; không tính bài đã xóa) dưới mức này thì trang chủ
 * và trang Bài toán / Sản phẩm dùng giao diện "ít dữ liệu"; chưa có bài nào là "mới lập". Chế độ Supabase đọc
 * SystemSetting.home_few_posts ở database (RPC platform_scale, home_overview); số này là giá trị dự phòng, khớp bảng.
 * (Trước 11/12/2026: dưới 10 bài đã duyệt.)
 */
export const HOME_FEW_POSTS = 20
/** Số doanh nghiệp / dự án tiêu biểu tối đa ở trang chủ (như RPC home_overview) */
const MAX_PARTNERS = 24
const MAX_SHOWCASE = 12

/** Mã khoa của sản phẩm (dữ liệu mẫu và bảng "Faculty") -> mã khoa ở mục "Năng lực theo từng khoa" (FACULTIES) */
const HOME_FACULTY: Record<string, string> = { FCE: 'CE', FIT: 'ISE' }

const WEEK_MS = 7 * 86_400_000

/** Mức dữ liệu theo số bài (số dòng bảng Post) */
export function scaleOf(posts: number): HomeScale {
  return posts === 0 ? 'empty' : posts < HOME_FEW_POSTS ? 'few' : 'many'
}

const accepted = (c: Connection) => c.status === 'in_progress' || c.status === 'completed'

/** Giá trị gặp nhiều nhất (lĩnh vực hợp tác chính của một doanh nghiệp) */
function mostCommon(values: string[]): string | undefined {
  const count = new Map<string, number>()
  values.filter(Boolean).forEach((v) => count.set(v, (count.get(v) ?? 0) + 1))
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0]
}

function mockOnly(fn: string) {
  if (BACKEND) throw new Error(`${fn} chỉ dùng ở chế độ dữ liệu mẫu (chế độ Supabase gọi bản bất đồng bộ)`)
}

/** Dữ liệu mẫu: mức dữ liệu theo mọi bài trong bộ nhớ (bài bị xóa đã rời bộ nhớ), như số dòng bảng Post */
export function getPlatformScaleSync(): HomeScale {
  mockOnly('getPlatformScaleSync')
  const db = read()
  return scaleOf(db.problems.length + db.products.length)
}

/** Dữ liệu mẫu: cùng cách tính với RPC home_overview (supabase/migrations/20261211000001_platform_scale.sql) */
function mockOverview(): HomeOverview {
  const db = read()
  const problems = db.problems.filter((p) => p.status === 'approved')
  const products = db.products.filter((p) => p.status === 'approved')

  const facultyProducts: Record<string, number> = {}
  for (const p of products) facultyProducts[p.faculty] = (facultyProducts[p.faculty] ?? 0) + 1

  const working = db.connections.filter(accepted)
  const partners: HomePartnerRow[] = db.companies
    .flatMap((c) => {
      const mine = working.filter((x) => x.companyId === c.id)
      if (!mine.length) return []
      const done = mine
        .filter((x) => x.status === 'completed')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      const fields = mine.map((x) => problems.find((p) => p.id === x.problemId)?.field ?? '')
      return [
        {
          name: c.name,
          shortName: c.shortName,
          since: c.partnerSince,
          logoUrl: c.logoUrl,
          field:
            mostCommon(fields) ??
            mostCommon(problems.filter((p) => p.companyId === c.id).map((p) => p.field)),
          connections: mine.length,
          completed: done.length,
          highlight: done.find((x) => x.completion?.result)?.completion?.result,
        },
      ]
    })
    .sort((a, b) => b.connections - a.connections || a.name.localeCompare(b.name, 'vi'))
    .slice(0, MAX_PARTNERS)

  // dự án tiêu biểu = kết nối đã hoàn thành được doanh nghiệp chấm 5 sao
  const showcase: HomeShowcaseRow[] = db.connections
    .filter((c) => c.status === 'completed' && (c.completion?.rating ?? 0) >= 5)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_SHOWCASE)
    .map((c) => {
      const company = db.companies.find((x) => x.id === c.companyId)
      const problem = db.problems.find((p) => p.id === c.problemId)
      const product = db.products.find((p) => p.id === c.productId)
      return {
        company: company?.name ?? 'Doanh nghiệp đối tác',
        companyShortName: company?.shortName ?? 'DN',
        weeks: Math.max(1, Math.round((Date.parse(c.updatedAt) - Date.parse(c.createdAt)) / WEEK_MS)),
        title: c.title,
        description:
          c.completion?.result || c.completion?.deliverable || problem?.summary || product?.summary || '',
        coverUrl: product?.coverUrl,
      }
    })

  return {
    scale: getPlatformScaleSync(),
    stats: {
      problems: problems.filter((p) => getProblemState(p) === 'open').length,
      products: products.length,
      connections: working.length,
    },
    facultyProducts,
    partners,
    showcase,
  }
}

/** Logo, chữ viết tắt, lĩnh vực, kết quả có sẵn ở src/constants/home.ts (theo tên doanh nghiệp) bù chỗ dữ liệu thiếu */
function toPartner(p: HomePartnerRow): HomePartner {
  const brand = PARTNERS.find((b) => b.name === p.name)
  return {
    name: p.name,
    initials: brand?.initials ?? p.shortName,
    since: p.since,
    logoUrl: p.logoUrl ?? brand?.logoUrl,
    field: p.field ?? brand?.field ?? 'Trí tuệ nhân tạo (AI)',
    connections: p.connections,
    completed: p.completed,
    highlight:
      p.highlight ?? brand?.highlight ?? `Đang thực hiện ${p.connections} kết nối với sinh viên UIT.`,
  }
}

function toShowcase(s: HomeShowcaseRow): HomeShowcase {
  const brand = PARTNERS.find((b) => b.name === s.company)
  return {
    company: s.company,
    companyInitials: brand?.initials ?? s.companyShortName,
    duration: `${s.weeks} tuần`,
    title: s.title,
    description: s.description,
    coverUrl: s.coverUrl,
  }
}

/**
 * Số liệu đọc được -> dữ liệu trang chủ. Cảm nhận và thành tích chưa có giao diện quản lý (nội dung nhà trường cập
 * nhật): lấy ở src/constants/home.ts theo mức dữ liệu: nhiều = tất cả; ít = cảm nhận của doanh nghiệp đã hợp tác,
 * 2 thành tích; mới lập = không có (khối bị ẩn).
 */
function toHomeData(o: HomeOverview): HomeData {
  const partners = o.partners.map(toPartner)
  const facultyProducts: Record<string, number> = Object.fromEntries(FACULTIES.map((f) => [f.code, 0]))
  for (const [code, n] of Object.entries(o.facultyProducts)) {
    const key = HOME_FACULTY[code] ?? code
    if (key in facultyProducts) facultyProducts[key] += n
  }
  return {
    scale: o.scale,
    stats: { ...o.stats, faculties: Object.values(facultyProducts).filter((n) => n > 0).length },
    partners,
    showcase: o.showcase.map(toShowcase),
    testimonials:
      o.scale === 'empty'
        ? []
        : o.scale === 'few'
          ? TESTIMONIALS.filter((t) => partners.some((p) => t.role.endsWith(p.name)))
          : TESTIMONIALS,
    achievements: o.scale === 'empty' ? [] : o.scale === 'few' ? ACHIEVEMENTS.slice(0, 2) : ACHIEVEMENTS,
    facultyProducts,
  }
}

/**
 * U-41: số liệu, doanh nghiệp đối tác, dự án tiêu biểu… của trang chủ, chỉ ở chế độ dữ liệu mẫu: tính trực tiếp từ
 * dữ liệu giả nên đổi ngay khi bài được duyệt, kết nối hoàn thành… Hàm đồng bộ để trang chủ vẽ ngay, không qua khung
 * chờ (useHomeData ở src/features/home/components). Chế độ Supabase dùng getHomeData().
 */
export function getHomeDataSync(): HomeData {
  mockOnly('getHomeDataSync')
  return toHomeData(mockOverview())
}

let homeRequest: Promise<HomeData> | null = null

/**
 * U-41: dữ liệu trang chủ ở cả hai chế độ. Chế độ Supabase đọc RPC home_overview (khách cũng đọc được); các khối của
 * trang chủ gọi cùng lúc thì dùng chung một lần đọc.
 */
export async function getHomeData(): Promise<HomeData> {
  if (!BACKEND) return delay(getHomeDataSync(), 0)
  homeRequest ??= call('homeOverview')
    .then(toHomeData)
    .finally(() => {
      homeRequest = null
    })
  return homeRequest
}

/** U-41, U-64: mức dữ liệu của nền tảng (trang Bài toán / Sản phẩm chọn có hiện khung mời hay không) */
export async function getPlatformScale(): Promise<HomeScale> {
  if (BACKEND) return call('platformScale')
  return delay(getPlatformScaleSync(), 0)
}
