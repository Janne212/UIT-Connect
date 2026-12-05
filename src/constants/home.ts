import type { IconName } from '@/components/ui/icon/icon'
import type { AvatarTone } from '@/components/ui/avatar/avatar'

/** Nội dung tĩnh của trang chủ (Figma: 1. Trang giới thiệu) */

export const HERO = {
  eyebrow: 'Nền tảng kết nối doanh nghiệp - sinh viên',
  lines: ['Kết nối giá trị', 'Kiến tạo tương lai', 'Đồng hành bứt phá'],
  description:
    'Cùng doanh nghiệp và cộng đồng UIT kiến tạo cơ hội hợp tác, phát triển nguồn nhân lực và lan tỏa giá trị công nghệ.',
}

export const PLATFORM_STATS = [
  { value: '128', label: 'Bài toán doanh nghiệp sẵn sàng' },
  { value: '340', label: 'Dự án hoàn thiện của sinh viên UIT' },
  { value: '96', label: 'Kết nối được khởi tạo và kết thúc thành công' },
  { value: '7', label: 'Khoa tham gia hợp tác cùng doanh nghiệp' },
]

export const PARTNERS = [
  { name: 'FPT Software', initials: 'FPT', since: '2023' },
  { name: 'VNG Corporation', initials: 'VNG', since: '2022' },
  { name: 'TMA Solutions', initials: 'TMA', since: '2024' },
  { name: 'KMS Technology', initials: 'KMS', since: '2024' },
  { name: 'MB Bank', initials: 'MB', since: '2025' },
  { name: 'Zalo Group', initials: 'Z', since: '2025' },
  { name: 'MoMo', initials: 'MoMo', since: '2024' },
  { name: 'Viettel', initials: 'VT', since: '2023' },
]

export const SHOWCASE_PROJECTS = [
  {
    company: 'TMA Solutions',
    companyInitials: 'TMA',
    duration: '10 tuần',
    title: 'Ứng dụng quản lý kho thông minh',
    description:
      'Nhóm sinh viên số hóa quy trình kiểm kê bằng mã QR, bàn giao kèm tài liệu vận hành cho đội kho.',
  },
  {
    company: 'MB Bank',
    companyInitials: 'MBB',
    duration: '12 tuần',
    title: 'Chấm điểm rủi ro giao dịch ví điện tử',
    description: 'Mô hình gắn cờ giao dịch bất thường, giảm đáng kể số cảnh báo sai cho đội vận hành rủi ro.',
  },
  {
    company: 'FPT Software',
    companyInitials: 'FPT',
    duration: '8 tuần',
    title: 'Trích xuất thông tin từ hóa đơn scan',
    description:
      'Pipeline OCR kết hợp hậu xử lý, được công ty tiếp nhận thử nghiệm trên quy trình kế toán nội bộ.',
  },
]

export const TESTIMONIALS = [
  {
    quote:
      'Nhóm sinh viên trình bày kết quả rõ ràng, có số liệu thực nghiệm đầy đủ. Chúng tôi tiếp nhận mã nguồn và chạy thử ngay trong quý sau.',
    name: 'Trần Minh Quân',
    role: 'Trưởng nhóm tuyển dụng, FPT Software',
    initials: 'TQ',
  },
  {
    quote:
      'Điều chúng tôi đánh giá cao là các bạn chủ động hỏi về quy trình thực tế thay vì chỉ làm theo đề bài trên giấy.',
    name: 'Nguyễn Thanh Lam',
    role: 'Giám đốc Công nghệ, TMA Solutions',
    initials: 'NL',
  },
  {
    quote:
      'Hồ sơ nhóm trên nền tảng giúp chúng tôi chọn đúng đội có nền tảng thống kê, tiết kiệm rất nhiều thời gian sàng lọc.',
    name: 'Phạm Hoàng',
    role: 'Quản lý Dữ liệu, MB Bank',
    initials: 'PH',
  },
]

export const ACHIEVEMENTS = [
  {
    title: 'Giải Nhì ICPC Asia Pacific vòng quốc gia',
    description:
      'Đội tuyển lập trình của trường vào vòng khu vực châu Á – Thái Bình Dương, xếp trong nhóm dẫn đầu các trường kỹ thuật phía Nam.',
    meta: 'Đội tuyển ICPC UIT · 2025',
  },
  {
    title: 'Bài báo được chấp nhận tại hội nghị quốc tế',
    description:
      'Nghiên cứu phát hiện tấn công DDoS bằng mạng nơ-ron đồ thị, thực hiện cùng giảng viên hướng dẫn tại phòng thí nghiệm của khoa.',
    meta: 'Nhóm NetGuard · 2026',
  },
  {
    title: 'Giải Nhất Sinh viên Nghiên cứu Khoa học cấp trường',
    description:
      'Hệ gợi ý lai cho sàn thương mại điện tử, sau đó được một doanh nghiệp đối tác tiếp nhận thử nghiệm.',
    meta: 'Nhóm NestTech · 2026',
  },
]

export const FACULTIES: {
  code: string
  name: string
  description: string
  productCount: number
  tone: AvatarTone
  countClass: string
}[] = [
  {
    code: 'CS',
    name: 'Khoa học Máy tính',
    description: 'Trí tuệ nhân tạo, học máy, thị giác máy tính',
    productCount: 86,
    tone: 'brand',
    countClass: 'text-brand',
  },
  {
    code: 'SE',
    name: 'Kỹ thuật Phần mềm',
    description: 'Quy trình phát triển, kiểm thử, ứng dụng web và di động',
    productCount: 74,
    tone: 'brand',
    countClass: 'text-brand',
  },
  {
    code: 'IS',
    name: 'Hệ thống Thông tin',
    description: 'Phân tích dữ liệu, hệ thống doanh nghiệp, BI',
    productCount: 52,
    tone: 'success',
    countClass: 'text-success',
  },
  {
    code: 'NC',
    name: 'Mạng máy tính & Truyền thông',
    description: 'An toàn thông tin, hạ tầng mạng, điện toán đám mây',
    productCount: 48,
    tone: 'brand',
    countClass: 'text-brand',
  },
  {
    code: 'FCE',
    name: 'Kỹ thuật Máy tính',
    description: 'Hệ nhúng, IoT, robot và cảm biến',
    productCount: 35,
    tone: 'accent',
    countClass: 'text-accent-text',
  },
  {
    code: 'FIT',
    name: 'Công nghệ Thông tin',
    description: 'Ứng dụng CNTT trong giáo dục, y tế, hành chính',
    productCount: 29,
    tone: 'brand',
    countClass: 'text-brand',
  },
  {
    code: 'TL',
    name: 'Thiết kế Vi mạch & Phần cứng',
    description: 'Thiết kế vi mạch, tối ưu công suất, kiểm chứng',
    productCount: 16,
    tone: 'neutral',
    countClass: 'text-[#7c3aed]',
  },
]

export const HOW_IT_WORKS: { title: string; description: string; icon: IconName }[] = [
  {
    title: 'Đăng ký vai trò',
    description: 'Chọn sinh viên hoặc doanh nghiệp và hoàn tất hồ sơ.',
    icon: 'user-plus',
  },
  {
    title: 'Đăng nội dung',
    description: 'Doanh nghiệp đăng bài toán, sinh viên đăng project/product/paper.',
    icon: 'file-plus',
  },
  {
    title: 'Giảng viên duyệt',
    description: 'Nội dung hợp lệ được duyệt mới hiển thị công khai.',
    icon: 'check-circle',
  },
  {
    title: 'Tạo kết nối',
    description: 'Gửi yêu cầu, theo dõi trạng thái và kết thúc có đánh giá.',
    icon: 'users',
  },
]
