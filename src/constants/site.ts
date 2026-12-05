import type { FooterColumn, FooterContactItem, FooterSocial } from '@/components/ui/footer/footer'

export const SITE = {
  name: 'UIT Connect',
  description:
    'Nền tảng kết nối trực tiếp bài toán chuyển đổi số từ Doanh nghiệp đến nguồn nhân lực trẻ xuất sắc thuộc Trường Đại học Công nghệ Thông tin – ĐHQG-HCM.',
  supportEmail: 'connect@uit.edu.vn',
  copyright: '© 2026 UIT Connect. Mọi quyền được bảo lưu.',
}

export const FOOTER_COLUMNS: FooterColumn[][] = [
  [
    {
      title: 'Về chúng tôi',
      links: [
        { label: 'Trang chủ', href: '/' },
        { label: 'Tin tức & Sự kiện', href: '/#tin-tuc' },
        { label: 'Chính sách quyền riêng tư', href: '/privacy' },
        { label: 'Điều khoản dịch vụ', href: '/terms' },
      ],
    },
  ],
  [
    {
      title: 'Truy cập nhanh',
      links: [
        { label: 'Bài toán Doanh nghiệp', href: '/problems' },
        { label: 'Sản phẩm Sinh viên', href: '/products' },
      ],
    },
    {
      title: 'Hỗ trợ',
      links: [
        { label: 'Hướng dẫn Doanh nghiệp', href: '/guides/company' },
        { label: 'Hướng dẫn Sinh viên', href: '/guides/student' },
      ],
    },
  ],
]

export const FOOTER_CONTACTS: FooterContactItem[] = [
  { icon: 'map-pin', text: 'Khu đô thị ĐHQG-HCM, Khu phố 9, Phường Linh Xuân, Thành phố Hồ Chí Minh' },
  { icon: 'phone', text: '(028) 372 52002', href: 'tel:02837252002' },
  { icon: 'printer', text: '(028) 372 52002' },
  { icon: 'mail', text: 'connect@uit.edu.vn', href: 'mailto:connect@uit.edu.vn' },
]

export const FOOTER_SOCIALS: FooterSocial[] = [
  { name: 'facebook', href: 'https://www.facebook.com/UIT.Fanpage' },
  { name: 'youtube', href: 'https://www.youtube.com/@UIT' },
  { name: 'linkedin', href: 'https://www.linkedin.com/school/uit' },
  { name: 'instagram', href: 'https://www.instagram.com' },
]
