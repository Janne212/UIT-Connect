import type { Role } from '@/types'

/**
 * NƠI DUY NHẤT KHAI BÁO QUYỀN THEO VAI TRÒ.
 *
 * Header, popup tài khoản, chặn route (src/proxy.ts) và các nút hành động trong trang
 * đều đọc từ file này. Muốn đổi quyền thì sửa ở đây, KHÔNG viết `if (role === ...)` rải rác.
 */

export const ROLE_LABEL: Record<Role, string> = {
  student: 'Sinh viên',
  company: 'Doanh nghiệp',
  lecturer: 'Giảng viên',
}

/** Trang đích sau khi đăng nhập */
export const ROLE_HOME: Record<Role, string> = {
  student: '/problems',
  company: '/products',
  lecturer: '/review',
}

/* ------------------------------------------------------------------ */
/* Thanh điều hướng (Figma: header guest / header_sv / header_dn / header_gv) */
/* ------------------------------------------------------------------ */

export interface NavItem {
  key: string
  label: string
  href: string
}

export const GUEST_NAV: NavItem[] = [
  { key: 'home', label: 'Giới thiệu', href: '/' },
  { key: 'problems', label: 'Bài toán doanh nghiệp', href: '/problems' },
  { key: 'products', label: 'Sản phẩm sinh viên', href: '/products' },
]

export const ROLE_NAV: Record<Role, NavItem[]> = {
  student: [
    { key: 'problems', label: 'Bài toán doanh nghiệp', href: '/problems' },
    { key: 'products', label: 'Sản phẩm sinh viên', href: '/products' },
    { key: 'connections', label: 'Tiến trình kết nối', href: '/connections' },
  ],
  company: [
    { key: 'problems', label: 'Bài toán doanh nghiệp', href: '/problems' },
    { key: 'products', label: 'Sản phẩm sinh viên', href: '/products' },
    { key: 'connections', label: 'Tiến trình kết nối', href: '/connections' },
  ],
  lecturer: [
    { key: 'problems', label: 'Bài toán doanh nghiệp', href: '/problems' },
    { key: 'products', label: 'Sản phẩm sinh viên', href: '/products' },
    { key: 'review', label: 'Duyệt bài đăng', href: '/review' },
  ],
}

/** Tìm mục điều hướng đang chọn dựa trên đường dẫn */
export function getActiveNavKey(pathname: string, items: NavItem[]): string {
  const match = [...items]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) =>
      i.href === '/' ? pathname === '/' : pathname === i.href || pathname.startsWith(i.href + '/'),
    )
  return match?.key ?? ''
}

/* ------------------------------------------------------------------ */
/* Popup tài khoản (Figma: "1. Cửa sổ tài khoản")                      */
/* ------------------------------------------------------------------ */

export type AccountMenuBadge = 'unreadNotifications' | 'myPosts' | 'myGroups' | 'pendingReviews'

export interface AccountMenuItem {
  key: string
  label: string
  href: string
  badge?: AccountMenuBadge
}

export const ACCOUNT_MENU: Record<Role, AccountMenuItem[]> = {
  student: [
    { key: 'profile', label: 'Hồ sơ', href: '/profiles/student' },
    { key: 'notifications', label: 'Thông báo', href: '/notifications', badge: 'unreadNotifications' },
    { key: 'posts', label: 'Quản lý bài đăng', href: '/manage/student-posts', badge: 'myPosts' },
    { key: 'groups', label: 'Nhóm tham gia', href: '/groups', badge: 'myGroups' },
  ],
  company: [
    { key: 'profile', label: 'Hồ sơ', href: '/profiles/company' },
    { key: 'notifications', label: 'Thông báo', href: '/notifications', badge: 'unreadNotifications' },
    { key: 'posts', label: 'Quản lý bài đăng', href: '/manage/company-posts', badge: 'myPosts' },
  ],
  // Figma chưa có popup cho GV: làm cùng kiểu, chỉ giữ các mục GV dùng được
  lecturer: [
    { key: 'notifications', label: 'Thông báo', href: '/notifications', badge: 'unreadNotifications' },
    { key: 'review', label: 'Duyệt bài đăng', href: '/review', badge: 'pendingReviews' },
  ],
}

/* ------------------------------------------------------------------ */
/* Quyền hành động trong trang                                         */
/* ------------------------------------------------------------------ */

export const PERMISSIONS = {
  /** Đăng bài toán (nút "Thêm bài toán mới") */
  createProblem: ['company'],
  /** Đăng sản phẩm (nút "Thêm sản phẩm mới") */
  createProduct: ['student'],
  /** Gửi yêu cầu kết nối tới một bài toán */
  connectToProblem: ['student'],
  /** Gửi yêu cầu kết nối tới một sản phẩm */
  connectToProduct: ['company'],
  /** Quản lý nhóm */
  manageGroups: ['student'],
  /** Duyệt bài đăng */
  reviewPosts: ['lecturer'],
} satisfies Record<string, Role[]>

export type Permission = keyof typeof PERMISSIONS

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return !!role && (PERMISSIONS[permission] as Role[]).includes(role)
}

/* ------------------------------------------------------------------ */
/* Chặn route (dùng trong src/proxy.ts)                                 */
/* ------------------------------------------------------------------ */

/** Chỉ dành cho khách: đã đăng nhập thì chuyển về trang chủ của vai trò */
export const GUEST_ONLY_ROUTES = ['/login', '/register', '/forgot-password']

/** `exact`: chỉ đúng đường dẫn đó; `childrenOnly`: chỉ các trang con (`/problems/<id>`), không gồm chính `/problems` */
interface RouteRule {
  prefix: string
  roles: Role[]
  exact?: boolean
  childrenOnly?: boolean
}

/**
 * Route cần đăng nhập và vai trò được vào.
 * Thứ tự quan trọng: route cụ thể đặt trước route chung.
 * Route không có ở đây = công khai (trang chủ, danh sách bài, hồ sơ công khai, hướng dẫn...).
 */
export const PROTECTED_ROUTES: RouteRule[] = [
  // U-42: khách phải đăng nhập mới xem được chi tiết bài toán / sản phẩm (danh sách vẫn công khai). Chỉ chặn ở giao
  // diện: database vẫn cho khách đọc bài đã duyệt (docs/TRANG-THAI.md mục 22)
  { prefix: '/problems', roles: ['student', 'company', 'lecturer'], childrenOnly: true },
  { prefix: '/products', roles: ['student', 'company', 'lecturer'], childrenOnly: true },
  { prefix: '/profiles/student', roles: ['student'], exact: true },
  { prefix: '/profiles/company', roles: ['company'], exact: true },
  { prefix: '/groups', roles: ['student'], exact: true },
  { prefix: '/groups/join', roles: ['student'], exact: true },
  { prefix: '/forms/product', roles: ['student'] },
  { prefix: '/forms/problem', roles: ['company'] },
  { prefix: '/manage/student-posts', roles: ['student'] },
  { prefix: '/manage/company-posts', roles: ['company'] },
  { prefix: '/settings/student', roles: ['student'] },
  { prefix: '/settings/company', roles: ['company'] },
  { prefix: '/connections', roles: ['student', 'company'] },
  { prefix: '/review', roles: ['lecturer'] },
  { prefix: '/notifications', roles: ['student', 'company', 'lecturer'] },
]

export function findRouteRule(pathname: string) {
  return PROTECTED_ROUTES.find((r) =>
    r.childrenOnly
      ? pathname.startsWith(r.prefix + '/')
      : r.exact
        ? pathname === r.prefix
        : pathname === r.prefix || pathname.startsWith(r.prefix + '/'),
  )
}

/**
 * U-42: đường dẫn tới trang chi tiết bài toán / sản phẩm (khách bấm thì hiện popup mời đăng nhập; trang đăng nhập,
 * đăng ký báo "để xem chi tiết bài đăng"). Nhận cả đường dẫn có `?…`, `#…`.
 */
export function isPostDetailPath(path: string | null | undefined): boolean {
  const pathname = (path ?? '').split(/[?#]/)[0]
  return /^\/(problems|products)\/[^/]+\/?$/.test(pathname)
}
