import type { FooterColumn, FooterContactItem, FooterSocial } from '@/components/ui/footer/footer'

export const SITE = {
  name: 'UIT Connect',
  description:
    'Nền tảng kết nối trực tiếp bài toán chuyển đổi số từ doanh nghiệp đến nguồn nhân lực trẻ xuất sắc thuộc Trường Đại học Công nghệ Thông tin - ĐHQG-HCM.',
  supportEmail: 'connect@uit.edu.vn',
  copyright: '© 2026 UIT Connect. Mọi quyền được bảo lưu.',
}

export const FOOTER_COLUMNS: FooterColumn[][] = [
  [
    {
      title: 'Về chúng tôi',
      links: [
        { label: 'Trang chủ', href: '/' },
        // trước là "Tin tức & Sự kiện" trỏ tới khối đối tác (trang không có mục tin tức)
        { label: 'Cách hoạt động', href: '/#cach-hoat-dong' },
        { label: 'Chính sách quyền riêng tư', href: '/privacy' },
        { label: 'Điều khoản dịch vụ', href: '/terms' },
      ],
    },
  ],
  [
    {
      title: 'Truy cập nhanh',
      links: [
        { label: 'Bài toán doanh nghiệp', href: '/problems' },
        { label: 'Sản phẩm sinh viên', href: '/products' },
      ],
    },
    {
      title: 'Hỗ trợ',
      links: [
        { label: 'Hướng dẫn doanh nghiệp', href: '/guides/company' },
        { label: 'Hướng dẫn sinh viên', href: '/guides/student' },
      ],
    },
  ],
]

export const FOOTER_CONTACTS: FooterContactItem[] = [
  { icon: 'map-pin', text: 'Khu đô thị ĐHQG-HCM, Khu phố 9, Phường Linh Xuân, Thành phố Hồ Chí Minh' },
  { icon: 'phone', text: '(028) 372 52002', href: 'tel:02837252002' },
  // số fax theo trang Liên hệ của trường (trước ghi trùng số điện thoại)
  { icon: 'printer', text: '(028) 372 52148' },
  { icon: 'mail', text: 'connect@uit.edu.vn', href: 'mailto:connect@uit.edu.vn' },
]

/**
 * U-31: chỉ các kênh chính thức của trường, link chép đúng từ footer của https://www.uit.edu.vn (đối chiếu 08/12/2026).
 * Trước đây YouTube, LinkedIn sai địa chỉ và Instagram chỉ dẫn tới trang chủ instagram.com.
 * U-32: bỏ TikTok, Instagram theo góp ý (chỉ giữ website, Facebook, YouTube, LinkedIn). Locket: trường không công bố
 * tài khoản chính thức nên không đưa vào.
 */
export const FOOTER_SOCIALS: FooterSocial[] = [
  { name: 'globe', label: 'Website Trường ĐH Công nghệ Thông tin', href: 'https://www.uit.edu.vn' },
  { name: 'facebook', label: 'Facebook của UIT', href: 'https://www.facebook.com/UIT.Fanpage' },
  { name: 'youtube', label: 'YouTube của UIT', href: 'https://www.youtube.com/@uitchannel' },
  { name: 'linkedin', label: 'LinkedIn của UIT', href: 'https://www.linkedin.com/school/university-of-information-technology' },
]
