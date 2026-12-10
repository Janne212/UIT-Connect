import type { IconName } from '@/components/ui/icon/icon'

/** Nội dung tĩnh của trang chủ (Figma: 1. Trang giới thiệu) */

export const HERO = {
  eyebrow: 'Nền tảng kết nối doanh nghiệp - sinh viên',
  lines: ['Kết nối giá trị', 'Kiến tạo tương lai', 'Đồng hành bứt phá'],
  description:
    'Cùng doanh nghiệp và cộng đồng UIT kiến tạo cơ hội hợp tác, phát triển nguồn nhân lực và lan tỏa giá trị công nghệ.',
}

/**
 * 4 con số ở phần đầu trang. U-41: chế độ dữ liệu mẫu tính trực tiếp từ dữ liệu (src/api/home.ts); các số dưới đây
 * chỉ dùng ở chế độ BACKEND cho tới khi có phần đọc số liệu thật (docs/TRANG-THAI.md mục 21).
 */
export const PLATFORM_STATS = { problems: 128, products: 340, connections: 96, faculties: 6 }

/** U-41: nhãn của 4 con số, theo thứ tự hiển thị; nhãn dài gần bằng nhau để các cột xuống dòng như nhau */
export const PLATFORM_STAT_LABELS: { key: keyof typeof PLATFORM_STATS; label: string }[] = [
  { key: 'problems', label: 'Bài toán doanh nghiệp đang mở' },
  { key: 'products', label: 'Sản phẩm sinh viên đã được duyệt' },
  { key: 'connections', label: 'Kết nối đã và đang thực hiện' },
  // U-28: 6 khoa của trường (khớp mục "Năng lực theo từng khoa")
  { key: 'faculties', label: 'Khoa có sản phẩm trên nền tảng' },
]

/** U-41: nền tảng còn ít dữ liệu (dưới 10 bài đã duyệt) thì phần đầu trang nêu cam kết thay cho 4 con số */
export const PLATFORM_PROMISES: { icon: IconName; title: string; description: string }[] = [
  {
    icon: 'graduation-cap',
    title: 'Miễn phí cho sinh viên',
    description: 'Đăng sản phẩm, gửi kết nối không mất phí',
  },
  {
    icon: 'verified',
    title: 'Giảng viên duyệt từng bài',
    description: 'Bài đăng được kiểm tra trước khi công khai',
  },
  {
    icon: 'check-circle',
    title: 'Theo dõi tiến độ theo mốc',
    description: 'Mỗi kết nối báo tiến độ 25, 50, 75, 100%',
  },
]

/**
 * Doanh nghiệp đối tác (dải logo tự chạy).
 * Logo đặt ở public/images/partners/ đúng tên file trong logoUrl (xuất từ Figma, PNG/SVG nền trong suốt).
 * Chưa có file thì tự hiện chữ viết tắt.
 * U-26: rê chuột (hoặc Tab tới) một logo thì dải dừng lại và hiện khung thông tin: lĩnh vực hợp tác chính (chọn ảnh
 * minh họa), số kết nối, số dự án hoàn thành, một thành tựu tiêu biểu. Số liệu là nội dung mẫu của trang giới thiệu.
 * U-41: chế độ dữ liệu mẫu lấy danh sách doanh nghiệp và số liệu từ dữ liệu (src/api/home.ts), chỉ dùng logo, chữ viết
 * tắt, thành tựu ở đây theo tên doanh nghiệp; danh sách dưới đây chỉ hiện nguyên ở chế độ BACKEND.
 */
export const PARTNERS = [
  {
    name: 'FPT Software',
    initials: 'FPT',
    since: '2023',
    logoUrl: '/images/partners/fpt.png',
    field: 'Trí tuệ nhân tạo',
    connections: 18,
    completed: 11,
    highlight: 'Tiếp nhận pipeline OCR trích xuất hóa đơn của nhóm sinh viên vào quy trình kế toán nội bộ.',
  },
  {
    name: 'VNG Corporation',
    initials: 'VNG',
    since: '2022',
    logoUrl: '/images/partners/vng.png',
    field: 'Dữ liệu & Phân tích',
    connections: 14,
    completed: 9,
    highlight: 'Dùng mô hình dự báo tải máy chủ game theo giờ để chủ động tăng giảm tài nguyên.',
  },
  {
    name: 'TMA Solutions',
    initials: 'TMA',
    since: '2024',
    logoUrl: '/images/partners/tma.png',
    field: 'Hệ nhúng & IoT',
    connections: 12,
    completed: 7,
    highlight: 'Đưa ứng dụng quản lý kho bằng mã QR vào vận hành sau 10 tuần hợp tác.',
  },
  {
    name: 'KMS Technology',
    initials: 'KMS',
    since: '2024',
    logoUrl: '/images/partners/kms.png',
    field: 'Web / Mobile',
    connections: 9,
    completed: 5,
    highlight: 'Công cụ sinh kịch bản kiểm thử từ user story rút ngắn thời gian chuẩn bị kiểm thử hồi quy.',
  },
  {
    name: 'MB Bank',
    initials: 'MB',
    since: '2025',
    logoUrl: '/images/partners/mbbank.png',
    field: 'An toàn thông tin',
    connections: 7,
    completed: 4,
    highlight: 'Mô hình chấm điểm rủi ro giao dịch giảm đáng kể số cảnh báo sai cho đội vận hành.',
  },
  {
    name: 'Zalo Group',
    initials: 'Z',
    since: '2025',
    logoUrl: '/images/partners/zalo.png',
    field: 'Trí tuệ nhân tạo',
    connections: 6,
    completed: 3,
    highlight: 'Thử nghiệm trợ lý trả lời tiếng Việt cho trung tâm hỗ trợ khách hàng.',
  },
  {
    name: 'MoMo',
    initials: 'MoMo',
    since: '2024',
    logoUrl: '/images/partners/momo.png',
    field: 'Dữ liệu & Phân tích',
    connections: 10,
    completed: 6,
    highlight: 'Phân nhóm khách hàng theo hành vi thanh toán cho chiến dịch ưu đãi thử nghiệm.',
  },
  {
    name: 'Viettel',
    initials: 'VT',
    since: '2023',
    logoUrl: '/images/partners/viettel.png',
    field: 'Hệ nhúng & IoT',
    connections: 15,
    completed: 8,
    highlight: 'Dashboard phát hiện sớm trạm phát sóng suy giảm chất lượng cho đội kỹ thuật khu vực.',
  },
]

/** Ảnh trong khung trình chiếu ở hero (ảnh tạm, thay bằng ảnh thật cùng tên file). U-25: 5 ảnh */
export const HERO_SLIDES = [
  { src: '/images/hero/slide-1.svg', alt: 'Kết nối giữa doanh nghiệp và nhóm sinh viên' },
  { src: '/images/hero/slide-2.svg', alt: 'Buổi bàn giao sản phẩm' },
  { src: '/images/hero/slide-3.svg', alt: 'Thành tích của sinh viên UIT' },
  { src: '/images/hero/slide-4.svg', alt: 'Giảng viên duyệt bài đăng trước khi công khai' },
  { src: '/images/hero/slide-5.svg', alt: 'Theo dõi tiến độ dự án theo từng mốc' },
]

/** U-41: chỉ dùng ở chế độ BACKEND; chế độ dữ liệu mẫu lấy từ các kết nối đã hoàn thành được chấm 5 sao */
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
  {
    company: 'VNG Corporation',
    companyInitials: 'VNG',
    duration: '9 tuần',
    title: 'Dự báo tải máy chủ game theo giờ',
    description:
      'Mô hình chuỗi thời gian giúp đội vận hành chủ động tăng giảm tài nguyên trước giờ cao điểm.',
  },
  {
    company: 'KMS Technology',
    companyInitials: 'KMS',
    duration: '6 tuần',
    title: 'Sinh kịch bản kiểm thử tự động từ yêu cầu',
    description: 'Công cụ đọc user story và đề xuất test case, rút ngắn thời gian chuẩn bị kiểm thử hồi quy.',
  },
  {
    company: 'MoMo',
    companyInitials: 'MoMo',
    duration: '11 tuần',
    title: 'Phân nhóm khách hàng theo hành vi thanh toán',
    description:
      'Phân tích hành vi giao dịch để gợi ý ưu đãi đúng nhóm, được đội marketing dùng cho chiến dịch thử.',
  },
  {
    company: 'Viettel',
    companyInitials: 'VT',
    duration: '10 tuần',
    title: 'Giám sát chất lượng mạng bằng dữ liệu trạm',
    description:
      'Dashboard phát hiện trạm phát sóng suy giảm chất lượng sớm, cảnh báo cho đội kỹ thuật khu vực.',
  },
]

/**
 * U-41: cảm nhận và thành tích chưa có bảng dữ liệu (nội dung nhà trường cập nhật). Chế độ dữ liệu mẫu chọn theo bộ dữ
 * liệu (src/api/home.ts): Nhiều = tất cả, Ít = một vài, Mới lập = không có (khối bị ẩn).
 */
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
  // U-27: thêm nhận xét (tên tự đặt), xem qua lại bằng nút mũi tên như "Dự án hợp tác đã hoàn thành"
  {
    quote:
      'Các bạn viết kiểm thử tự động rất kỹ, tài liệu bàn giao rõ tới mức đội chúng tôi vận hành được ngay mà không cần hỏi lại.',
    name: 'Lê Gia Bảo',
    role: 'Kỹ sư trưởng, KMS Technology',
    initials: 'LB',
  },
  {
    quote:
      'Nhóm đặt câu hỏi đúng trọng tâm về người dùng và đề xuất nhiều ý tưởng mà đội sản phẩm của chúng tôi chưa nghĩ tới.',
    name: 'Võ Thu Hà',
    role: 'Trưởng phòng Sản phẩm, MoMo',
    initials: 'VH',
  },
  {
    quote:
      'Tiến độ được cập nhật đều đặn theo từng mốc trên nền tảng, nên chúng tôi luôn biết nhóm đang ở đâu và cần hỗ trợ gì.',
    name: 'Đặng Quốc Việt',
    role: 'Chuyên gia Hạ tầng, Viettel',
    initials: 'ĐV',
  },
  {
    quote:
      'Mô hình dự báo của nhóm chạy ổn định trên dữ liệu thật. Hai thành viên sau đó đã nhận lời mời thực tập tại công ty.',
    name: 'Huỳnh Mai Anh',
    role: 'Quản lý Kỹ thuật, VNG Corporation',
    initials: 'HA',
  },
  {
    quote:
      'Sinh viên UIT có nền tảng toán và thuật toán chắc, làm quen công cụ mới nhanh và không ngại thử nhiều hướng giải.',
    name: 'Bùi Thanh Tùng',
    role: 'Trưởng nhóm AI, Zalo Group',
    initials: 'BT',
  },
  {
    quote:
      'UIT Connect giúp chúng tôi gặp đúng những nhóm có năng lực từ sớm, trước cả mùa tuyển dụng chính thức.',
    name: 'Phan Ngọc Trâm',
    role: 'Giám đốc Nhân sự, TMA Solutions',
    initials: 'PT',
  },
]

export const ACHIEVEMENTS = [
  {
    title: 'Giải Nhì ICPC Asia Pacific vòng quốc gia',
    description:
      'Đội tuyển lập trình của trường vào vòng khu vực châu Á - Thái Bình Dương, xếp trong nhóm dẫn đầu các trường kỹ thuật phía Nam.',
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
  {
    title: 'Top 10 Hackathon Chuyển đổi số TP.HCM',
    description:
      'Ứng dụng đặt lịch khám và nhắc tái khám cho phòng khám nhỏ, hoàn thiện bản chạy thử trong 36 giờ.',
    meta: 'Nhóm Hackathon 2026 · 2026',
  },
  {
    title: 'Giải Ba Olympic Tin học Sinh viên toàn quốc',
    description:
      'Thành viên câu lạc bộ thuật toán đạt giải ở khối chuyên tin, tiếp tục góp mặt trong đội tuyển ICPC.',
    meta: 'CLB Thuật toán UIT · 2025',
  },
  {
    title: 'Vô địch cuộc thi An toàn thông tin sinh viên',
    description:
      'Đội Capture The Flag giành hạng nhất vòng chung kết, giải nhiều thử thách khai thác web và mật mã.',
    meta: 'Đội CTF UIT · 2025',
  },
  {
    title: 'Huy chương Vàng Kaggle cuộc thi dữ liệu y tế',
    description:
      'Nhóm xếp trong top 1% bảng xếp hạng với mô hình dự đoán tái nhập viện từ hồ sơ bệnh án ẩn danh.',
    meta: 'Data Science Club UIT · 2026',
  },
  {
    title: 'Sản phẩm IoT được ươm tạo tại vườn ươm ĐHQG',
    description:
      'Hệ thống giám sát nông trại bằng cảm biến năng lượng thấp được chọn vào chương trình ươm tạo khởi nghiệp.',
    meta: 'Nhóm AgriSense · 2026',
  },
]

/**
 * U-28: 6 khoa của trường, logo và website chính thức (đối chiếu ngày 08/12/2026: ce.uit.edu.vn chuyển sang
 * fce.uit.edu.vn, fit.uit.edu.vn chuyển sang ise.uit.edu.vn). Logo tải từ website của từng khoa, lưu ở
 * public/images/faculties/. Tổng số sản phẩm = 340 (ô "340+").
 * U-53: chỉ giữ logo của khoa, mọi logo trên nền trắng như nhau: NC, ISE bỏ phần logo trường dính kèm (NC: logo trường
 * bên trái; ISE: chữ "20" kỷ niệm có logo trường), IS đổi logo trắng sang xanh đậm (trước đặt riêng trên nền xanh).
 * U-59: SE, CE chỉ giữ biểu tượng (bỏ tên khoa dài kèm theo): SE dùng Logo_CNPM.png 500×500 của se.uit.edu.vn thu nhỏ,
 * CE cắt phần biểu tượng chữ E bên trái của logo FCE.
 * U-41: productCount chỉ dùng ở chế độ BACKEND; chế độ dữ liệu mẫu đếm sản phẩm đã duyệt theo khoa.
 */
export const FACULTIES: {
  code: string
  name: string
  description: string
  productCount: number
  logo: string
  website: string
}[] = [
  {
    code: 'CS',
    name: 'Khoa học Máy tính',
    description: 'Trí tuệ nhân tạo, học máy, thị giác máy tính',
    productCount: 86,
    logo: '/images/faculties/cs.png',
    website: 'https://cs.uit.edu.vn',
  },
  {
    code: 'SE',
    name: 'Công nghệ Phần mềm',
    description: 'Quy trình phát triển, kiểm thử, ứng dụng web và di động',
    productCount: 74,
    logo: '/images/faculties/se.png',
    website: 'https://se.uit.edu.vn',
  },
  {
    code: 'IS',
    name: 'Hệ thống Thông tin',
    description: 'Phân tích dữ liệu, hệ thống doanh nghiệp, thương mại điện tử',
    productCount: 56,
    logo: '/images/faculties/is.png',
    website: 'https://httt.uit.edu.vn',
  },
  {
    code: 'NC',
    name: 'Mạng máy tính & Truyền thông',
    description: 'An toàn thông tin, hạ tầng mạng, điện toán đám mây',
    productCount: 52,
    logo: '/images/faculties/nc.png',
    website: 'https://nc.uit.edu.vn',
  },
  {
    code: 'CE',
    name: 'Kỹ thuật Máy tính',
    description: 'Hệ nhúng, IoT, vi mạch và robot',
    productCount: 41,
    logo: '/images/faculties/ce.png',
    website: 'https://fce.uit.edu.vn',
  },
  {
    code: 'ISE',
    name: 'Khoa học và Kỹ thuật Thông tin',
    description: 'Khoa học dữ liệu, công nghệ thông tin, ứng dụng liên ngành',
    productCount: 31,
    logo: '/images/faculties/ise.png',
    website: 'https://ise.uit.edu.vn',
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
    description: 'Doanh nghiệp đăng bài toán, sinh viên đăng dự án, sản phẩm hoặc bài báo khoa học.',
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

/**
 * U-43: ba khối giới thiệu (ảnh một bên, nội dung một bên, đổi bên xen kẽ) cho trang chủ khi nền tảng còn ít dữ liệu
 * hoặc mới lập (xem HomeSections). Ảnh minh họa ở public/images/home/ (SVG, thay bằng ảnh thật thì giữ tỉ lệ 16:11).
 * Nội dung bám theo chức năng có thật và câu hỏi thường gặp về sở hữu trí tuệ (constants/legal.ts).
 */
export const INTRO_SECTIONS: {
  eyebrow: string
  title: string
  description: string
  points: string[]
  image: string
  imageAlt: string
}[] = [
  {
    eyebrow: 'Dành cho sinh viên',
    title: 'Chuyển hóa năng lực học thuật thành giá trị kinh tế',
    description:
      'Đồ án, nghiên cứu và bài báo khoa học không dừng lại ở điểm số. Đăng lên UIT Connect để doanh nghiệp tìm thấy, mời nhóm phát triển tiếp hoặc giải bài toán thực tế của họ.',
    points: [
      'Đăng dự án, sản phẩm hoặc bài báo với tư cách cá nhân hay cả nhóm',
      'Hồ sơ lưu lại sản phẩm, thành tích và các kết nối đã hoàn thành',
      'Doanh nghiệp chủ động gửi đề nghị hợp tác tới sản phẩm phù hợp',
    ],
    image: '/images/home/academic-value.svg',
    imageAlt: 'Đồ án của nhóm sinh viên trở thành ứng dụng cho doanh nghiệp',
  },
  {
    eyebrow: 'Dành cho doanh nghiệp',
    title: 'Rút ngắn khoảng cách từ giảng đường đến doanh nghiệp',
    description:
      'Doanh nghiệp đăng bài toán đang gặp, sinh viên từ 6 khoa của trường gửi đề xuất giải quyết. Hai bên trao đổi và theo dõi kết nối ngay trên nền tảng.',
    points: [
      'Tìm sản phẩm, nhóm sinh viên theo lĩnh vực, kỹ năng hoặc tên',
      'Nhận đề xuất kết nối từ cá nhân hoặc nhóm sinh viên',
      'Chọn hình thức: hợp tác nghiên cứu (có hoặc không kinh phí), thực tập có hướng dẫn',
    ],
    image: '/images/home/campus-to-business.svg',
    imageAlt: 'Nhóm sinh viên và doanh nghiệp được nối với nhau qua một yêu cầu kết nối',
  },
  {
    eyebrow: 'Minh bạch và an toàn',
    title: 'Quy trình ngắn gọn, minh bạch và bảo hộ quyền sở hữu trí tuệ',
    description:
      'Mỗi kết nối đi qua ba giai đoạn rõ ràng: đề xuất, thực hiện, kết thúc. Hai bên cùng thấy trạng thái, tiến độ và tài liệu của kết nối.',
    points: [
      'Giảng viên duyệt từng bài đăng trước khi công khai',
      'Tiến độ báo theo bốn mốc 25, 50, 75, 100%; kết thúc có đánh giá',
      'Bản quyền giải pháp ban đầu thuộc nhóm tác giả; phạm vi sở hữu trí tuệ được thống nhất trước khi triển khai',
    ],
    image: '/images/home/transparent-process.svg',
    imageAlt: 'Tiến trình kết nối ba giai đoạn, giảng viên duyệt bài và thỏa thuận sở hữu trí tuệ',
  },
]
