import type { Connection, HomeData, HomePartner, HomeScale, HomeShowcase } from '@/types'
import {
  ACHIEVEMENTS,
  FACULTIES,
  PARTNERS,
  PLATFORM_STATS,
  SHOWCASE_PROJECTS,
  TESTIMONIALS,
} from '@/constants/home'
import { getDataset, read } from './mock/db'
import { BACKEND } from './backend/config'
import { getProblemState } from './problems'

/** U-41: dưới số bài đã duyệt (bài toán + sản phẩm) này thì trang chủ dùng bố cục "ít dữ liệu" */
export const HOME_FEW_POSTS = 10

/** Mã khoa của sản phẩm -> mã khoa ở mục "Năng lực theo từng khoa" (FACULTIES) */
const HOME_FACULTY: Record<string, string> = { FCE: 'CE', FIT: 'ISE' }

const WEEK_MS = 7 * 86_400_000

/** Chế độ BACKEND: nội dung tĩnh của src/constants/home.ts (bố cục "nhiều dữ liệu") */
const STATIC_HOME: HomeData = {
  scale: 'many',
  stats: PLATFORM_STATS,
  partners: PARTNERS,
  showcase: SHOWCASE_PROJECTS,
  testimonials: TESTIMONIALS,
  achievements: ACHIEVEMENTS,
  facultyProducts: Object.fromEntries(FACULTIES.map((f) => [f.code, f.productCount])),
}

const accepted = (c: Connection) => c.status === 'in_progress' || c.status === 'completed'

/** Giá trị gặp nhiều nhất (lĩnh vực hợp tác chính của một doanh nghiệp) */
function mostCommon(values: string[]): string | undefined {
  const count = new Map<string, number>()
  values.forEach((v) => count.set(v, (count.get(v) ?? 0) + 1))
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0]
}

/**
 * U-41: số liệu, doanh nghiệp đối tác, dự án tiêu biểu… của trang chủ.
 * - Dữ liệu mẫu: tính trực tiếp từ dữ liệu giả, nên đổi ngay khi bài được duyệt, kết nối hoàn thành… Cảm nhận và
 *   thành tích chưa có bảng dữ liệu (nội dung nhà trường cập nhật): lấy ở src/constants/home.ts theo bộ dữ liệu mẫu.
 * - Chế độ BACKEND: tạm dùng nội dung tĩnh (STATIC_HOME); phần đọc số liệu thật thuộc nhóm backend
 *   (docs/TRANG-THAI.md mục 21).
 * Hàm đồng bộ để trang chủ vẽ ngay, không qua khung chờ (useHomeData ở src/features/home/components).
 */
export function getHomeDataSync(): HomeData {
  if (BACKEND) return STATIC_HOME
  const db = read()
  const problems = db.problems.filter((p) => p.status === 'approved')
  const products = db.products.filter((p) => p.status === 'approved')
  const posts = problems.length + products.length
  const scale: HomeScale = posts === 0 ? 'empty' : posts < HOME_FEW_POSTS ? 'few' : 'many'

  const facultyProducts: Record<string, number> = Object.fromEntries(FACULTIES.map((f) => [f.code, 0]))
  for (const p of products) {
    const code = HOME_FACULTY[p.faculty] ?? p.faculty
    if (code in facultyProducts) facultyProducts[code]++
  }

  const working = db.connections.filter(accepted)
  const partners: HomePartner[] = db.companies
    .flatMap((c) => {
      const mine = working.filter((x) => x.companyId === c.id)
      if (!mine.length) return []
      const brand = PARTNERS.find((p) => p.name === c.name)
      const done = mine
        .filter((x) => x.status === 'completed')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      const fields = mine.map((x) => problems.find((p) => p.id === x.problemId)?.field ?? '').filter(Boolean)
      return [
        {
          name: c.name,
          initials: brand?.initials ?? c.shortName,
          since: c.partnerSince,
          logoUrl: c.logoUrl ?? brand?.logoUrl,
          field:
            mostCommon(fields) ??
            mostCommon(problems.filter((p) => p.companyId === c.id).map((p) => p.field)) ??
            brand?.field ??
            'Trí tuệ nhân tạo',
          connections: mine.length,
          completed: done.length,
          highlight:
            done.find((x) => x.completion?.result)?.completion?.result ??
            brand?.highlight ??
            `Đang thực hiện ${mine.length} kết nối với sinh viên UIT.`,
        },
      ]
    })
    .sort((a, b) => b.connections - a.connections || a.name.localeCompare(b.name, 'vi'))

  // dự án tiêu biểu = kết nối đã hoàn thành được doanh nghiệp chấm 5 sao (cột is_showcase của database)
  const showcase: HomeShowcase[] = db.connections
    .filter((c) => c.status === 'completed' && (c.completion?.rating ?? 0) >= 5)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((c) => {
      const company = db.companies.find((x) => x.id === c.companyId)
      const brand = PARTNERS.find((p) => p.name === company?.name)
      const problem = db.problems.find((p) => p.id === c.problemId)
      const product = db.products.find((p) => p.id === c.productId)
      const weeks = Math.max(1, Math.round((Date.parse(c.updatedAt) - Date.parse(c.createdAt)) / WEEK_MS))
      return {
        company: company?.name ?? 'Doanh nghiệp đối tác',
        companyInitials: brand?.initials ?? company?.shortName ?? 'DN',
        duration: `${weeks} tuần`,
        title: c.title,
        description:
          c.completion?.result || c.completion?.deliverable || problem?.summary || product?.summary || '',
        coverUrl: product?.coverUrl,
      }
    })

  const dataset = getDataset()
  return {
    scale,
    stats: {
      problems: problems.filter((p) => getProblemState(p) === 'open').length,
      products: products.length,
      connections: working.length,
      faculties: Object.values(facultyProducts).filter((n) => n > 0).length,
    },
    partners,
    showcase,
    // bộ "Ít": chỉ cảm nhận của doanh nghiệp đã hợp tác, 2 thành tích; bộ "Mới lập": không có (khối bị ẩn)
    testimonials:
      dataset === 'empty'
        ? []
        : dataset === 'few'
          ? TESTIMONIALS.filter((t) => partners.some((p) => t.role.endsWith(p.name)))
          : TESTIMONIALS,
    achievements: dataset === 'empty' ? [] : dataset === 'few' ? ACHIEVEMENTS.slice(0, 2) : ACHIEVEMENTS,
    facultyProducts,
  }
}
