// Kết quả RPC home_overview / platform_scale (U-41) -> số liệu trang chủ. Hàm thuần.
import type { HomeScale } from '@/types'
import type { Json } from '@/types/database'
import { initials } from './people'

/** Doanh nghiệp đã hợp tác; logo, chữ viết tắt, lĩnh vực có sẵn ở src/constants/home.ts do src/api/home.ts ghép thêm */
export interface HomePartnerRow {
  name: string
  shortName: string
  logoUrl?: string
  /** Năm bắt đầu đồng hành */
  since: string
  /** Lĩnh vực hợp tác chính; không có = chưa xác định */
  field?: string
  connections: number
  completed: number
  /** Kết quả của kết nối hoàn thành gần nhất */
  highlight?: string
}

/** Dự án tiêu biểu (kết nối hoàn thành được chấm 5 sao) */
export interface HomeShowcaseRow {
  company: string
  companyShortName: string
  title: string
  description: string
  /** Số tuần thực hiện (ít nhất 1) */
  weeks: number
  coverUrl?: string
}

/** Số liệu trang chủ đọc từ database, chưa ghép nội dung tĩnh (cảm nhận, thành tích, logo có sẵn) */
export interface HomeOverview {
  scale: HomeScale
  stats: { problems: number; products: number; connections: number }
  /** Số sản phẩm công khai theo mã khoa (mã của bảng "Faculty" hoặc của dữ liệu mẫu, chưa đổi sang mã ở FACULTIES) */
  facultyProducts: Record<string, number>
  partners: HomePartnerRow[]
  showcase: HomeShowcaseRow[]
}

const SCALES: readonly HomeScale[] = ['many', 'few', 'empty']

export function toScale(v: unknown): HomeScale {
  if (!SCALES.includes(v as HomeScale)) throw new Error(`Mức dữ liệu không hợp lệ: ${String(v)}`)
  return v as HomeScale
}

type Obj = Record<string, Json | undefined>
const obj = (v: Json | undefined): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? v : {})
const list = (v: Json | undefined): Obj[] => (Array.isArray(v) ? v.map(obj) : [])
const num = (v: Json | undefined) => (typeof v === 'number' ? v : Number(v ?? 0) || 0)
const text = (v: Json | undefined) => (typeof v === 'string' && v.trim() ? v : undefined)
const short = (name: string, shortName: Json | undefined) => text(shortName) ?? initials(name).slice(0, 3)

export function toHomeOverview(raw: Json): HomeOverview {
  const o = obj(raw)
  return {
    scale: toScale(o.scale),
    stats: { problems: num(o.problems), products: num(o.products), connections: num(o.connections) },
    facultyProducts: Object.fromEntries(
      Object.entries(obj(o.faculty_products)).map(([code, n]) => [code, num(n)]),
    ),
    partners: list(o.partners).map((p) => {
      const name = String(p.name ?? '')
      return {
        name,
        shortName: short(name, p.short_name),
        logoUrl: text(p.logo_url),
        since: String(p.since ?? ''),
        field: text(p.field),
        connections: num(p.connections),
        completed: num(p.completed),
        highlight: text(p.highlight),
      }
    }),
    showcase: list(o.showcase).map((s) => {
      const company = String(s.company ?? 'Doanh nghiệp đối tác')
      return {
        company,
        companyShortName: short(company, s.short_name),
        title: String(s.title ?? 'Kết nối'),
        description: String(s.description ?? ''),
        weeks: Math.max(1, num(s.weeks)),
        coverUrl: text(s.cover_url),
      }
    }),
  }
}
