import type { MockDB } from './db'

/**
 * U-41: ba bộ dữ liệu mẫu để xem trang chủ (và các trang khác) ở ba giai đoạn của nền tảng. Đổi ở thanh dev
 * ("Dữ liệu: Nhiều · Ít · Mới lập"), lưu trong localStorage; chỉ có ở chế độ dữ liệu mẫu.
 * - many: toàn bộ seed.ts (nền tảng đã chạy lâu)
 * - few: mới chạy ít lâu: 3 doanh nghiệp, 5 bài toán, 4 sản phẩm, 1 kết nối đã hoàn thành
 * - empty: vừa lập: chỉ còn các tài khoản test, chưa có bài, nhóm, kết nối, thông báo nào
 */
export type MockDataset = 'many' | 'few' | 'empty'

export const MOCK_DATASET_LABEL: Record<MockDataset, string> = { many: 'Nhiều', few: 'Ít', empty: 'Mới lập' }

const FEW = {
  companies: ['c-fpt', 'c-tma', 'c-mbb'],
  problems: ['p-recsys', 'p-agile', 'p-inventory', 'p-iot-farm', 'p-fraud'],
  products: ['pr-llm-edge', 'pr-attendance', 'pr-askuit', 'pr-fraud-gnn'],
  connections: ['cn-mbb'],
}

const keep = <T extends { id: string }>(list: T[], ids: string[]) => list.filter((x) => ids.includes(x.id))

/** Cắt bản sao của seed theo bộ dữ liệu (không sửa seed gốc) */
export function trimDataset(db: MockDB, dataset: MockDataset): MockDB {
  if (dataset === 'few') {
    return {
      ...db,
      companies: keep(db.companies, FEW.companies),
      problems: keep(db.problems, FEW.problems),
      products: keep(db.products, FEW.products),
      connections: keep(db.connections, FEW.connections),
      notifications: [],
    }
  }
  if (dataset === 'empty') {
    const accounts = db.accounts.map((a) => a.id)
    return {
      accounts: db.accounts,
      students: keep(db.students, accounts),
      companies: keep(db.companies, accounts),
      lecturers: keep(db.lecturers, accounts),
      groups: [],
      problems: [],
      products: [],
      connections: [],
      notifications: [],
    }
  }
  return db
}
