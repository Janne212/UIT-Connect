import type {
  Account,
  AppNotification,
  Company,
  Connection,
  Group,
  Lecturer,
  Problem,
  Product,
  Student,
} from '@/types'

/**
 * DỮ LIỆU GIẢ (mock) để chạy giao diện khi chưa có backend.
 * Nội dung lấy từ Figma. Mật khẩu chung cho mọi tài khoản: 12345678
 *
 * Tài khoản test nhanh:
 *   Sinh viên    24521981@gm.uit.edu.vn   (Nghiêm Thúy Hoài)
 *   Doanh nghiệp quan.tran@fsoft.com.vn   (FPT Software)
 *   Giảng viên   hoangltb@uit.edu.vn      (TS. Lê Thiên Bảo Hoàng)
 */

export const DEMO_PASSWORD = '12345678'

/* ------------------------------------------------------------------ */
/* Sinh viên                                                           */
/* ------------------------------------------------------------------ */

const baseSkills = {
  languages: ['Python', 'C++', 'JavaScript', 'SQL'],
  tools: ['PyTorch', 'Pandas', 'FastAPI', 'Docker', 'Git'],
  foreign: ['Tiếng Anh - IELTS 7.0'],
}

const baseExperiences = [
  {
    period: '06/2026 - 09/2026',
    title: 'Thực tập sinh Dữ liệu',
    organization: 'Viettel',
    description:
      'Xây dựng pipeline làm sạch dữ liệu giao dịch và dashboard theo dõi chất lượng dữ liệu hằng ngày.',
  },
  {
    period: '09/2025 - NAY',
    title: 'Thành viên CLB Nghiên cứu Khoa học',
    organization: 'Trường Đại học Công nghệ Thông tin',
    description: 'Tổ chức seminar hằng tháng về học máy, hướng dẫn sinh viên năm nhất làm đồ án đầu tiên.',
  },
  {
    period: '03/2025 - 11/2025',
    title: 'Thành viên đội tuyển ICPC',
    organization: 'Đội tuyển lập trình UIT',
    description: 'Tham gia vòng quốc gia, luyện tập thuật toán và cấu trúc dữ liệu nâng cao.',
  },
]

const baseAchievements = [
  { title: 'Giải Nhất Sinh viên NCKH cấp trường', year: '2026' },
  { title: 'Giải Nhì ICPC vòng quốc gia (đồng đội)', year: '2025' },
  { title: 'Top 10 Hackathon chuyển đổi số TP.HCM', year: '2025' },
  { title: 'Học bổng khuyến khích học tập loại Giỏi', year: '2025' },
]

function student(id: string, name: string, extra: Partial<Student> = {}): Student {
  return {
    id,
    name,
    faculty: 'Khoa học Máy tính',
    cohort: 'K2024',
    headline: 'Sinh viên KHMT',
    email: `${id}@gm.uit.edu.vn`,
    phone: '+84 90 000 0000',
    portfolio: '',
    github: '',
    bio: [
      'Sinh viên quan tâm tới trí tuệ nhân tạo ứng dụng và xử lý dữ liệu quy mô lớn, mong muốn tham gia các bài toán thực tế của doanh nghiệp.',
    ],
    skills: { languages: ['Python', 'SQL'], tools: ['Git'], foreign: ['Tiếng Anh'] },
    experiences: [],
    achievements: [],
    ...extra,
  }
}

export const students: Student[] = [
  student('s-hoai', 'Nghiêm Thúy Hoài', {
    email: '24521981@gm.uit.edu.vn',
    phone: '(+84) 91 823 4567',
    // trước là lebaoc.dev, github.com/lebaoc-uit: không khớp tên sinh viên (sót từ bản cũ)
    portfolio: 'thuyhoai.dev',
    github: 'github.com/thuyhoai-uit',
    bio: [
      'Mình là sinh viên năm 3 ngành Khoa học Máy tính, định hướng nghiên cứu hệ gợi ý và mô hình ngôn ngữ chạy trên thiết bị biên.',
      'Mình mong muốn tham gia các bài toán thực tế của doanh nghiệp để áp dụng kiến thức học máy vào sản phẩm có người dùng thật.',
    ],
    skills: baseSkills,
    experiences: baseExperiences,
    achievements: baseAchievements,
  }),
  student('s-van', 'Nguyễn Thị Vân', {
    faculty: 'Công nghệ Phần mềm',
    cohort: 'K2023',
    achievements: baseAchievements.slice(0, 2),
  }),
  student('s-huy', 'Trần Gia Huy', { faculty: 'Hệ thống Thông tin', cohort: 'K2024' }),
  student('s-minhanh', 'Lê Minh Anh', { faculty: 'Khoa học Máy tính', cohort: 'K2024' }),
  student('s-duy', 'Phạm Đức Duy', { faculty: 'An toàn Thông tin', cohort: 'K2023' }),
  student('s-an', 'Nguyễn Văn An', { faculty: 'Khoa học Máy tính', cohort: 'K2022' }),
  student('s-binh', 'Lê Thị Bình', { faculty: 'Khoa học Máy tính', cohort: 'K2023' }),
  student('s-minhc', 'Trần Minh C', { faculty: 'Khoa học Máy tính', cohort: 'K2023' }),
  student('s-mai', 'Đặng Thị Mai', { faculty: 'Công nghệ Phần mềm', cohort: 'K2024' }),
  student('s-tunganh', 'Cao Trần Tùng Anh', { faculty: 'Khoa học Máy tính', cohort: 'K2022' }),
  student('s-tung', 'Võ Thanh Tùng', { faculty: 'Mạng máy tính & Truyền thông', cohort: 'K2023' }),
]

/* ------------------------------------------------------------------ */
/* Doanh nghiệp                                                        */
/* ------------------------------------------------------------------ */

function company(id: string, name: string, shortName: string, extra: Partial<Company> = {}): Company {
  return {
    id,
    name,
    shortName,
    legalName: name,
    tagline: 'Đơn vị công nghệ thông tin · Hợp tác cùng UIT từ 2024',
    email: `contact@${id.replace('c-', '')}.vn`,
    phone: '(+84) 28 0000 0000',
    website: `${id.replace('c-', '')}.vn`,
    about: [`${name} là doanh nghiệp công nghệ đồng hành cùng UIT Connect trong các bài toán chuyển đổi số.`],
    capabilities: [{ label: 'Công nghệ chính', items: ['AI', 'Cloud'] }],
    directions: [],
    representative: { name: 'Đại diện doanh nghiệp', email: '', phone: '', website: '' },
    partnerSince: '2024',
    ...extra,
  }
}

export const companies: Company[] = [
  company('c-fpt', 'FPT Software', 'FPT', {
    legalName: 'Công ty TNHH FPT Software',
    tagline: 'Đơn vị công nghệ thông tin · Hợp tác cùng UIT từ 2023',
    email: 'fsoft.contact@fsoft.com.vn',
    phone: '(+84) 247 307 9999',
    website: 'fptsoftware.com',
    partnerSince: '2023',
    about: [
      'FPT Software là công ty công nghệ và dịch vụ CNTT thuộc Tập đoàn FPT, thành lập năm 1999. Chúng tôi cung cấp các dịch vụ chuyển đổi số toàn diện, hỗ trợ doanh nghiệp hiện đại hóa quy trình, tận dụng AI, dữ liệu và công nghệ số để tăng tốc kinh doanh.',
      'Tại UIT Connect, FPT Software mong muốn kết nối bài toán thực tiễn, hợp tác nghiên cứu ứng dụng AI, dữ liệu và phát triển nhân lực công nghệ nhằm tạo cầu nối giữa doanh nghiệp và nguồn nhân lực trẻ xuất sắc.',
    ],
    capabilities: [
      { label: 'Công nghệ chính', items: ['AI', 'Cloud', 'Analytics', 'IoT'] },
      {
        label: 'Giải pháp chuyển đổi số',
        items: ['Hyperautomation', 'Digital Platforms', 'Automotive', 'Data Analytics'],
      },
      { label: 'Lĩnh vực dịch vụ', items: ['Dịch vụ CNTT'] },
    ],
    directions: [
      {
        label: 'Bài toán',
        title: 'Kết nối bài toán thực tiễn',
        description:
          'Kết nối bài toán chuyển đổi số thực tiễn từ doanh nghiệp với sinh viên để cùng giải quyết các thách thức công nghệ.',
      },
      {
        label: 'Nghiên cứu',
        title: 'Nghiên cứu ứng dụng AI & Dữ liệu',
        description:
          'Hợp tác nghiên cứu ứng dụng AI, dữ liệu và các công nghệ mới để giải quyết bài toán thực tiễn của doanh nghiệp.',
      },
      {
        label: 'Nhân lực',
        title: 'Phát triển nhân lực công nghệ',
        description:
          'Định hướng kết nối cơ hội thực tập, dự án và trải nghiệm thực tế cho sinh viên công nghệ.',
      },
    ],
    representative: {
      name: 'ThS. Nguyễn Hoàng Long',
      email: 'longnh25@fpt.com',
      phone: '(+84) 28 7300 1866 (Ext: 402)',
      website: 'fptsoftware.com', // trước là www.fpt.edu.com (tên miền không tồn tại)
    },
  }),
  company('c-tma', 'TMA Solutions', 'TMA', { partnerSince: '2024' }),
  company('c-mbb', 'MB Bank', 'MBB', { partnerSince: '2025' }),
  company('c-kms', 'KMS Technology', 'KMS', { partnerSince: '2024' }),
  company('c-zalo', 'Zalo Group', 'ZLO', { partnerSince: '2025' }),
  company('c-technova', 'TechNova AI Lab', 'TN', { partnerSince: '2025' }),
  company('c-vng', 'VNG Corporation', 'VNG', { partnerSince: '2022' }),
]

/* ------------------------------------------------------------------ */
/* Giảng viên                                                          */
/* ------------------------------------------------------------------ */

export const lecturers: Lecturer[] = [
  {
    id: 'l-hoang',
    name: 'TS. Lê Thiên Bảo Hoàng',
    initials: 'LH',
    faculty: 'Khoa học Máy tính',
    email: 'hoangltb@uit.edu.vn',
  },
]

/* ------------------------------------------------------------------ */
/* Tài khoản đăng nhập                                                 */
/* ------------------------------------------------------------------ */

export const accounts: Account[] = [
  { id: 's-hoai', role: 'student', email: '24521981@gm.uit.edu.vn', password: DEMO_PASSWORD },
  { id: 's-van', role: 'student', email: 's-van@gm.uit.edu.vn', password: DEMO_PASSWORD },
  { id: 's-huy', role: 'student', email: 's-huy@gm.uit.edu.vn', password: DEMO_PASSWORD },
  { id: 'c-fpt', role: 'company', email: 'quan.tran@fsoft.com.vn', password: DEMO_PASSWORD },
  { id: 'c-tma', role: 'company', email: 'contact@tma.vn', password: DEMO_PASSWORD },
  { id: 'l-hoang', role: 'lecturer', email: 'hoangltb@uit.edu.vn', password: DEMO_PASSWORD },
  // L-13: quản trị viên (chỉ có ở chế độ dữ liệu mẫu; bộ demo của Supabase tạo admin bằng SQL, xem docs/MOI-TRUONG.md)
  { id: 'a-admin', role: 'admin', email: 'admin@uit.edu.vn', password: DEMO_PASSWORD },
]

/* ------------------------------------------------------------------ */
/* Nhóm                                                                */
/* ------------------------------------------------------------------ */

export const groups: Group[] = [
  {
    id: 'g-nesttech',
    name: 'Nhóm NestTech',
    description: 'Nhóm nghiên cứu hệ gợi ý và tối ưu mô hình học máy cho thương mại điện tử.',
    type: 'Nhóm nghiên cứu học thuật',
    members: [
      { studentId: 's-hoai', role: 'leader', joinedAt: '2026-09-01' },
      { studentId: 's-huy', role: 'member', joinedAt: '2026-09-03' },
      { studentId: 's-minhanh', role: 'member', joinedAt: '2026-09-05' },
      { studentId: 's-duy', role: 'member', joinedAt: '2026-09-10' },
    ],
    invites: [{ studentId: 's-an', invitedBy: 's-hoai', sentAt: '2026-12-02' }],
    inviteCode: 'UIT-NESTTECH-41K7',
    createdAt: '2026-09-01',
  },
  {
    id: 'g-edubot',
    name: 'EduBot Core Team',
    description: 'Nhóm nghiên cứu phát triển mô hình RAG & Đồ thị tri thức cho giáo dục phổ thông.',
    type: 'Nhóm nghiên cứu học thuật',
    members: [
      { studentId: 's-hoai', role: 'leader', joinedAt: '2026-11-20' },
      { studentId: 's-van', role: 'member', joinedAt: '2026-11-22' },
      { studentId: 's-binh', role: 'member', joinedAt: '2026-11-25' },
      { studentId: 's-minhc', role: 'member', joinedAt: '2026-11-28' },
    ],
    invites: [
      { studentId: 's-an', invitedBy: 's-hoai', sentAt: '2026-12-02' },
      { studentId: 's-mai', invitedBy: 's-hoai', sentAt: '2026-12-03' },
    ],
    inviteCode: 'UIT-EDUBOT-98X2',
    createdAt: '2026-11-20',
  },
  {
    id: 'g-fintech',
    name: 'UIT AI Lab FinTech',
    description:
      'Nghiên cứu ứng dụng Graph Neural Networks trong phát hiện gian lận tài chính thời gian thực.',
    type: 'Nhóm nghiên cứu học thuật',
    members: [
      { studentId: 's-van', role: 'leader', joinedAt: '2026-08-15' },
      { studentId: 's-hoai', role: 'member', joinedAt: '2026-08-20' },
      { studentId: 's-tung', role: 'member', joinedAt: '2026-08-21' },
    ],
    invites: [],
    inviteCode: 'UIT-FINTECH-22Q1',
    createdAt: '2026-08-15',
  },
  {
    id: 'g-pioneers',
    name: 'Tech Pioneers',
    description: 'Nhóm phát triển ứng dụng web/mobile phục vụ cộng đồng sinh viên UIT.',
    type: 'Nhóm dự án',
    members: [
      { studentId: 's-huy', role: 'leader', joinedAt: '2026-10-01' },
      { studentId: 's-mai', role: 'member', joinedAt: '2026-10-02' },
    ],
    invites: [{ studentId: 's-hoai', invitedBy: 's-huy', sentAt: '2026-12-01' }],
    inviteCode: 'UIT-PIONEER-77B3',
    createdAt: '2026-10-01',
  },
  {
    id: 'g-askuit',
    name: 'Nhóm AskUIT',
    description: 'Nhóm xây dựng trợ lý tra cứu quy chế đào tạo dựa trên văn bản chính thức của trường.',
    type: 'Nhóm dự án',
    members: [
      { studentId: 's-binh', role: 'leader', joinedAt: '2026-07-01' },
      { studentId: 's-minhc', role: 'member', joinedAt: '2026-07-02' },
    ],
    invites: [{ studentId: 's-hoai', invitedBy: 's-binh', sentAt: '2026-11-30' }],
    inviteCode: 'UIT-ASKUIT-10P9',
    createdAt: '2026-07-01',
  },
  {
    id: 'g-horizon',
    name: 'Nhóm Horizon',
    description: 'Nhóm thị giác máy tính, tập trung vào nhận diện khuôn mặt và điểm danh tự động.',
    type: 'Nhóm dự án',
    members: [
      { studentId: 's-tunganh', role: 'leader', joinedAt: '2026-06-01' },
      { studentId: 's-tung', role: 'member', joinedAt: '2026-06-03' },
    ],
    invites: [],
    inviteCode: 'UIT-HORIZON-55T2',
    createdAt: '2026-06-01',
  },
  {
    id: 'g-k16',
    name: 'Nhóm NCKH K16 ATTT',
    // trước chép nhầm mô tả của nhóm EduBot (RAG & đồ thị tri thức cho giáo dục phổ thông)
    description:
      'Nhóm nghiên cứu khoa học ngành An toàn thông tin: phát hiện xâm nhập và giám sát giao dịch bất thường.',
    type: 'Nhóm nghiên cứu học thuật',
    members: [
      { studentId: 's-duy', role: 'leader', joinedAt: '2026-05-01' },
      { studentId: 's-an', role: 'member', joinedAt: '2026-05-02' },
    ],
    invites: [],
    inviteCode: 'UIT-K16ATTT-31M8',
    createdAt: '2026-05-01',
  },
]

/* ------------------------------------------------------------------ */
/* Bài toán doanh nghiệp                                               */
/* ------------------------------------------------------------------ */

const approved = (submittedAt: string) => ({
  submitCount: 1,
  submittedAt,
  reviewedAt: submittedAt,
  reviewerId: 'l-hoang',
})

const defaultBenefits = [
  { title: 'Tuyển thẳng R&D Team', description: 'Ưu tiên tuyển dụng AI Engineer tại doanh nghiệp.' },
  { title: 'Đồng tác giả bài báo khoa học quốc tế', description: 'Scopus/IEEE cùng đội ngũ chuyên gia.' },
  { title: 'Chứng nhận nghiên cứu', description: 'Từ Ban Giám đốc doanh nghiệp.' },
  { title: 'Tài trợ kinh phí nghiên cứu & thử nghiệm', description: '50.000.000 đ' },
  { title: 'Cấp tài khoản Cloud Compute & cụm GPU', description: 'Cao cấp trong suốt dự án.' },
]

/** Mô tả và yêu cầu riêng của bài toán hệ gợi ý (p-recsys) */
const recsysProblem: Partial<Problem> = {
  description: [
    'Hệ thống gợi ý hiện tại của chúng tôi dựa hoàn toàn trên lịch sử mua hàng, dẫn đến hiện tượng gợi ý lặp lại và không xử lý tốt người dùng mới. Tỷ lệ nhấp vào khối gợi ý đang thấp hơn mức kỳ vọng của đội sản phẩm.',
    'Chúng tôi mong muốn một nhóm sinh viên nghiên cứu, đề xuất và thử nghiệm hướng tiếp cận lai kết hợp lọc cộng tác và đặc trưng nội dung, sau đó đánh giá trên tập dữ liệu ẩn danh mà công ty cung cấp.',
  ],
  requirements: [
    'Nắm vững Python và một thư viện học máy (PyTorch hoặc TensorFlow)',
    'Hiểu các độ đo đánh giá hệ gợi ý: Recall@K, NDCG, Coverage',
    'Biết xử lý dữ liệu lớn với SQL hoặc Spark là một lợi thế',
    'Nhóm từ 3 đến 5 thành viên, cam kết 10 tuần',
  ],
  tags: ['Machine Learning', 'Python', 'RecSys', 'PyTorch'],
}

function problem(id: string, companyId: string, title: string, extra: Partial<Problem> = {}): Problem {
  const summary = extra.summary ?? 'Nghiên cứu và thử nghiệm giải pháp cho bài toán thực tế của doanh nghiệp.'
  const skills = extra.skills ?? ['Machine Learning', 'Python']
  return {
    id,
    companyId,
    title,
    summary,
    // Mô tả, yêu cầu mặc định viết theo chính bài toán. Trước đây mọi bài không tự ghi đều dùng đoạn về hệ gợi ý nên
    // trang chi tiết lệch nội dung (vd bài "quản lý dự án Agile" mô tả hệ gợi ý sản phẩm)
    description: [
      summary,
      `Doanh nghiệp mong muốn một nhóm sinh viên tìm hiểu hiện trạng, đề xuất giải pháp cho bài toán “${title}” và thử nghiệm trên dữ liệu đã ẩn danh do doanh nghiệp cung cấp.`,
    ],
    requirements: [
      `Có kiến thức về ${skills.join(', ')}`,
      'Biết làm việc nhóm và báo cáo tiến độ theo từng mốc',
      'Nhóm từ 3 đến 5 thành viên, cam kết 10 tuần',
    ],
    expectedResults: [
      'Báo cáo so sánh các hướng tiếp cận kèm số liệu thực nghiệm',
      'Mã nguồn tái lập được và tài liệu hướng dẫn chạy',
      'Buổi trình bày kết quả với đội sản phẩm',
    ],
    benefits: defaultBenefits,
    field: 'Trí tuệ nhân tạo (AI)',
    skills,
    tags: skills,
    collaboration: 'Hợp tác nghiên cứu, có hỗ trợ kinh phí',
    deadline: '2027-01-19',
    teamSize: '3 - 5 sinh viên',
    postedAt: '2026-11-12',
    views: 1240,
    status: 'approved',
    review: approved('2026-11-12'),
    attachments: [],
    ...extra,
  }
}

export const problems: Problem[] = [
  problem('p-recsys', 'c-fpt', 'Tối ưu hệ thống gợi ý sản phẩm', {
    summary: 'Nghiên cứu và thử nghiệm mô hình gợi ý lai cho sàn thương mại điện tử nội địa.',
    ...recsysProblem,
  }),
  problem('p-llm-mobile', 'c-technova', 'Tối ưu hóa mô hình LLM chạy trên thiết bị di động', {
    summary: 'Lượng tử hóa và chưng cất mô hình ngôn ngữ để chạy suy luận ngay trên điện thoại.',
    tags: ['LLM', 'EdgeAI', 'Quantization', 'MobileAI', 'ONNX'],
    skills: ['Machine Learning', 'Python', 'Mobile'],
    postedAt: '2026-10-05',
    deadline: '2026-12-22',
    collaboration: 'Hợp tác nghiên cứu, có hỗ trợ kinh phí',
    review: approved('2026-10-05'),
  }),
  problem('p-inventory', 'c-tma', 'Ứng dụng quản lý kho thông minh', {
    summary: 'Số hóa quy trình kiểm kê bằng mã QR và báo cáo tồn kho tự động.',
    field: 'Hệ nhúng & IoT',
    skills: ['Mobile', 'IoT'],
    tags: ['Mobile', 'IoT', 'QR', 'Flutter', 'Firebase'],
    postedAt: '2026-10-05',
    deadline: '2027-02-10',
    review: approved('2026-10-05'),
  }),
  problem('p-fraud', 'c-mbb', 'Chấm điểm rủi ro giao dịch ví điện tử', {
    summary: 'Mô hình gắn cờ giao dịch bất thường, ưu tiên giảm tỷ lệ cảnh báo sai.',
    field: 'An toàn thông tin',
    skills: ['Machine Learning', 'Security'],
    tags: ['Machine Learning', 'Security', 'Graph', 'Fraud'],
    postedAt: '2026-09-25',
    deadline: '2026-12-30',
    review: approved('2026-09-25'),
  }),
  problem('p-chatbot-internal', 'c-kms', 'Chatbot hỗ trợ quy trình nội bộ', {
    summary: 'Trợ lý trả lời câu hỏi quy trình dựa trên kho tài liệu của công ty.',
    skills: ['NLP', 'Web'],
    tags: ['NLP', 'Web', 'RAG', 'LangChain'],
    postedAt: '2026-10-02',
    deadline: '2027-01-19',
    review: approved('2026-10-02'),
  }),
  problem('p-compress', 'c-zalo', 'Nén ảnh thời gian thực trên thiết bị yếu', {
    summary: 'Giảm dung lượng ảnh tải lên mà vẫn giữ chất lượng hiển thị.',
    field: 'Thị giác máy tính',
    skills: ['Computer Vision'],
    tags: ['Computer Vision', 'Mobile', 'Codec'],
    postedAt: '2026-08-18',
    deadline: '2026-10-30',
    review: approved('2026-08-18'),
  }),
  problem('p-agile', 'c-fpt', 'Phát triển nền tảng quản lý dự án Agile', {
    summary: 'Cần tích hợp Jira, Asana và Slack để theo dõi tiến độ dự án một cách tập trung.',
    field: 'Web / Mobile',
    skills: ['Web'],
    tags: ['Frontend', 'Backend', 'Jira API', 'Slack API'],
    postedAt: '2026-11-01',
    deadline: '2027-01-31',
    review: approved('2026-11-01'),
  }),
  problem('p-cs-chatbot', 'c-fpt', 'Xây dựng hệ thống chatbot hỗ trợ khách hàng', {
    summary: 'Cần xử lý tự nhiên ngôn ngữ (NLP) để trả lời nhanh các câu hỏi thường gặp.',
    skills: ['NLP'],
    tags: ['NLP', 'Dialogflow', 'RAG', 'Vector DB'],
    postedAt: '2026-10-20',
    deadline: '2027-01-15',
    review: approved('2026-10-20'),
  }),
  problem('p-rpa', 'c-fpt', 'Tự động hóa quy trình phê duyệt nội bộ', {
    summary: 'Cần tích hợp RPA để giảm thời gian xử lý các tác vụ lặp đi lặp lại.',
    field: 'Dữ liệu & Phân tích',
    skills: ['Data'],
    tags: ['RPA', 'Workflow', 'UiPath', 'BPMN'],
    postedAt: '2026-10-15',
    deadline: '2027-02-01',
    review: approved('2026-10-15'),
  }),
  problem('p-lms', 'c-fpt', 'Phát triển nền tảng học trực tuyến cho nhân viên', {
    summary: 'Cần xây dựng lộ trình học tập cá nhân hóa và theo dõi tiến độ đào tạo.',
    field: 'Web / Mobile',
    skills: ['Web', 'Data'],
    tags: ['LMS', 'Analytics', 'React', 'Recommendation'],
    postedAt: '2026-10-10',
    deadline: '2027-02-15',
    review: approved('2026-10-10'),
  }),
  problem('p-siem', 'c-fpt', 'Xây dựng hệ thống giám sát an toàn mạng thời gian thực', {
    summary: 'Cần phát hiện nhanh các dấu hiệu bất thường và cảnh báo cho đội ngũ vận hành.',
    field: 'An toàn thông tin',
    skills: ['Security'],
    tags: ['SIEM', 'AI', 'Kafka', 'ELK'],
    postedAt: '2026-10-08',
    deadline: '2027-02-20',
    review: approved('2026-10-08'),
  }),
  // ---- Bài của FPT ở các trạng thái khác (trang Quản lý bài đăng & Duyệt bài) ----
  problem('p-logistics', 'c-fpt', 'Tối ưu hóa lộ trình giao hàng cho hệ thống logistics', {
    summary: 'Bài toán định tuyến nhiều xe với khung giờ giao hàng và tải trọng khác nhau.',
    field: 'Dữ liệu & Phân tích',
    skills: ['Data', 'Python'],
    tags: ['VRP', 'Optimization', 'OR-Tools'],
    postedAt: '2026-12-01',
    deadline: '2027-03-03',
    status: 'pending',
    review: { submitCount: 1, submittedAt: '2026-12-01' },
  }),
  problem('p-defect', 'c-fpt', 'Ứng dụng thị giác máy tính kiểm tra lỗi sản phẩm tại nhà máy', {
    summary: 'Phát hiện lỗi bề mặt sản phẩm trên dây chuyền bằng camera công nghiệp.',
    field: 'Thị giác máy tính',
    skills: ['Computer Vision'],
    tags: ['Computer Vision', 'YOLO', 'Edge'],
    postedAt: '2026-09-12',
    deadline: '2027-01-25',
    status: 'hidden',
    review: approved('2026-09-12'),
  }),
  problem('p-energy', 'c-fpt', 'Xây dựng nền tảng quản lý năng lượng thông minh cho tòa nhà', {
    summary: 'Thu thập dữ liệu cảm biến và tối ưu tiêu thụ điện cho tòa nhà văn phòng.',
    field: 'Hệ nhúng & IoT',
    skills: ['IoT', 'Data'],
    tags: ['IoT', 'Energy', 'Dashboard'],
    postedAt: '2026-11-20',
    deadline: '2027-02-28',
    status: 'rejected',
    review: {
      submitCount: 1,
      submittedAt: '2026-11-20',
      reviewedAt: '2026-11-22',
      reviewerId: 'l-hoang',
      rejectReason: 'Định dạng hồ sơ chưa đúng quy chuẩn',
      rejectNote: 'Vui lòng bổ sung mô tả dữ liệu đầu vào và tiêu chí nghiệm thu cụ thể.',
      allowResubmit: true,
    },
  }),
  problem('p-cskh-ai', 'c-tma', 'Xây dựng trợ lý AI hỗ trợ chăm sóc khách hàng đa kênh', {
    summary: 'Trợ lý AI trả lời khách hàng trên website, Zalo và Facebook Messenger.',
    skills: ['NLP', 'Web'],
    tags: ['NLP', 'Chatbot', 'Omnichannel'],
    postedAt: '2026-12-02',
    deadline: '2027-03-10',
    status: 'pending',
    review: { submitCount: 1, submittedAt: '2026-12-02' },
  }),
]

/* ------------------------------------------------------------------ */
/* Sản phẩm sinh viên                                                  */
/* ------------------------------------------------------------------ */

/** Mô tả, kết quả và số liệu riêng của sản phẩm hệ gợi ý (pr-recsys) */
const recsysProduct: Partial<Product> = {
  description: [
    'Hệ gợi ý lai kết hợp lọc cộng tác dựa trên ma trận tương tác và đặc trưng nội dung của sản phẩm, nhằm xử lý tốt hơn trường hợp người dùng mới và sản phẩm mới.',
    'Nhóm đã thử nghiệm trên tập dữ liệu một triệu lượt mua ẩn danh, so sánh với ba mô hình cơ sở theo Recall@20, NDCG@20 cùng độ phủ danh mục.',
  ],
  highlights: [
    'Recall@20 tăng 18% so với lọc cộng tác thuần',
    'Độ phủ danh mục tăng từ 41% lên 63%',
    'Thời gian suy luận trung bình dưới 40ms mỗi yêu cầu',
  ],
  metrics: [
    { value: '+18%', label: 'Recall@20 so với mô hình cơ sở' },
    { value: '63%', label: 'Độ phủ danh mục, trước đó 41%' },
    { value: '40ms', label: 'Thời gian suy luận mỗi yêu cầu' },
  ],
}

function product(id: string, groupId: string, title: string, extra: Partial<Product> = {}): Product {
  const summary = extra.summary ?? 'Sản phẩm của sinh viên UIT, đã qua vòng duyệt của giảng viên.'
  const tech = extra.tech ?? ['NLP', 'Web', 'RAG', 'LangChain']
  return {
    id,
    kind: 'project',
    faculty: 'ISE',
    title,
    summary,
    // Mô tả, kết quả mặc định viết theo chính sản phẩm. Trước đây mọi sản phẩm không tự ghi đều dùng đoạn về hệ gợi ý
    // kèm số liệu Recall@20, nên trang chi tiết lệch nội dung
    description: [
      summary,
      `Nhóm xây dựng sản phẩm với ${tech.slice(0, 3).join(', ')}, chạy thử với người dùng thật và ghi lại kết quả để tiếp tục cải tiến.`,
    ],
    highlights: [
      'Có bản chạy thử và tài liệu hướng dẫn cài đặt',
      'Mã nguồn quản lý trên GitHub',
      'Được giảng viên hướng dẫn góp ý qua từng giai đoạn',
    ],
    metrics: [],
    field: 'Trí tuệ nhân tạo (AI)',
    tech,
    groupId,
    authorIds: [],
    githubUrl: 'https://github.com/uit-connect/demo',
    demoUrl: 'https://youtube.com',
    collaboration: 'Project tốt nghiệp',
    timeline: 'Tháng 3 - tháng 9/2026',
    teamSize: '3 - 5 sinh viên',
    postedAt: '2026-09-27',
    views: 860,
    status: 'approved',
    review: approved('2026-09-27'),
    attachments: [],
    ...extra,
  }
}

export const products: Product[] = [
  product('pr-llm-edge', 'g-nesttech', 'Tối ưu hóa mô hình LLM chạy trên thiết bị di động', {
    kind: 'project',
    faculty: 'CS',
    summary: 'Lượng tử hóa và chưng cất mô hình để chạy suy luận ngay trên điện thoại.',
    tech: ['LLM', 'EdgeAI', 'Quantization', 'MobileAI', 'ONNX'],
    authorIds: ['s-an', 's-binh', 's-minhc'],
    postedAt: '2026-10-05',
    views: 1240,
  }),
  product('pr-attendance', 'g-horizon', 'UIT Smart Attendance', {
    kind: 'product',
    faculty: 'SE',
    summary: 'Điểm danh bằng nhận diện khuôn mặt, đồng bộ trực tiếp với hệ thống lớp học.',
    field: 'Thị giác máy tính',
    tech: ['Computer Vision', 'Mobile', 'FaceNet', 'Flutter'],
    authorIds: ['s-tunganh', 's-tung'],
    postedAt: '2026-10-10',
  }),
  product('pr-askuit', 'g-askuit', 'Trợ lý tra cứu quy chế đào tạo', {
    summary: 'Chatbot trả lời câu hỏi về quy chế dựa trên văn bản chính thức của trường.',
    kind: 'project',
    faculty: 'ISE',
    authorIds: ['s-binh', 's-minhc'],
    postedAt: '2026-09-27',
  }),
  product('pr-recsys', 'g-nesttech', 'Hệ gợi ý lai cho sàn thương mại điện tử', {
    kind: 'paper',
    faculty: 'CS',
    summary: 'Kết hợp lọc cộng tác và đặc trưng nội dung, được doanh nghiệp tiếp nhận thử nghiệm.',
    ...recsysProduct,
    tech: ['RecSys', 'PyTorch', 'Python'],
    authorIds: ['s-hoai', 's-huy', 's-minhanh'],
    postedAt: '2026-11-02',
  }),
  product('pr-chatbot', 'g-nesttech', 'Chatbot hỗ trợ quy trình nội bộ', {
    kind: 'product',
    faculty: 'CS',
    summary: 'Trợ lý trả lời câu hỏi quy trình dựa trên kho tài liệu của công ty.',
    tech: ['NLP', 'Web', 'RAG'],
    authorIds: ['s-hoai', 's-duy'],
    postedAt: '2026-10-21',
  }),
  product('pr-health', 'g-pioneers', 'Hệ thống theo dõi sức khỏe sinh viên', {
    kind: 'project',
    faculty: 'CS',
    summary: 'Ứng dụng theo dõi sức khỏe và nhắc nhở lịch tiêm chủng cho sinh viên.',
    field: 'Web / Mobile',
    tech: ['IoT', 'App', 'Flutter'],
    authorIds: ['s-huy', 's-mai'],
    postedAt: '2026-09-27',
  }),
  product('pr-pm', 'g-pioneers', 'Hệ thống quản lý dự án phần mềm', {
    kind: 'project',
    faculty: 'SE',
    summary: 'Công cụ theo dõi tiến độ, phân công task và báo cáo cho nhóm phát triển.',
    field: 'Web / Mobile',
    tech: ['Agile', 'Scrum', 'React'],
    authorIds: ['s-huy'],
    postedAt: '2026-09-27',
  }),
  product('pr-grade', 'g-edubot', 'Dự đoán kết quả học tập bằng học máy', {
    kind: 'paper',
    faculty: 'IS',
    summary: 'Áp dụng mô hình học máy để phân tích hành vi học tập và dự đoán kết quả.',
    field: 'Dữ liệu & Phân tích',
    tech: ['ML', 'Data', 'XGBoost'],
    authorIds: ['s-van', 's-binh'],
    postedAt: '2026-09-27',
  }),
  product('pr-fraud-gnn', 'g-fintech', 'Phát hiện gian lận giao dịch bằng GNN', {
    kind: 'paper',
    faculty: 'CS',
    summary: 'Mô hình đồ thị thời gian phát hiện vòng lặp giao dịch rửa tiền vi mô.',
    field: 'An toàn thông tin',
    tech: ['GNN', 'PyTorch Geometric', 'Graph'],
    authorIds: ['s-van', 's-hoai', 's-tung'],
    postedAt: '2026-11-15',
  }),
  // ---- Sản phẩm của Hoài ở các trạng thái khác ----
  product('pr-course-rec', 'g-edubot', 'Xây dựng hệ thống gợi ý môn học tự chọn cá nhân hóa cho sinh viên', {
    kind: 'paper',
    faculty: 'CS',
    summary: 'Gợi ý môn tự chọn dựa trên kết quả học tập, sở thích và định hướng nghề nghiệp.',
    tech: ['PyTorch', 'DGL'],
    authorIds: ['s-hoai', 's-van'],
    advisor: 'TS. Lê Hoàng Nam',
    postedAt: '2026-12-03',
    status: 'pending',
    review: { submitCount: 1, submittedAt: '2026-12-03' },
  }),
  product('pr-edubot', 'g-edubot', 'EduBot - Trợ lý ảo AI gia sư cá nhân hóa tích hợp Graph RAG', {
    kind: 'paper',
    faculty: 'CS',
    summary: 'Trợ lý ảo gia sư cho học sinh THPT dựa trên mô hình RAG & Đồ thị tri thức.',
    tech: ['RAG', 'Knowledge Graph', 'LLM'],
    authorIds: ['s-hoai', 's-van', 's-binh'],
    postedAt: '2026-11-25',
    status: 'rejected',
    review: {
      submitCount: 1,
      submittedAt: '2026-11-25',
      reviewedAt: '2026-11-27',
      reviewerId: 'l-hoang',
      rejectReason: 'Chưa đủ minh chứng thực nghiệm/thiếu số liệu',
      rejectNote: 'Bổ sung bảng so sánh với ít nhất 2 mô hình cơ sở và mô tả tập dữ liệu thử nghiệm.',
      allowResubmit: true,
    },
  }),
  product('pr-fraud-alert', 'g-k16', 'Hệ thống giám sát và cảnh báo giao dịch bất thường', {
    kind: 'project',
    faculty: 'CS',
    summary: 'Giám sát luồng giao dịch theo thời gian thực và cảnh báo sớm hành vi bất thường.',
    field: 'An toàn thông tin',
    tech: ['Kafka', 'Spark', 'Anomaly Detection'],
    authorIds: ['s-duy', 's-an'],
    postedAt: '2026-12-02',
    status: 'pending',
    review: { submitCount: 1, submittedAt: '2026-12-02' },
  }),
]

/* ------------------------------------------------------------------ */
/* Kết nối                                                             */
/* ------------------------------------------------------------------ */

/**
 * Tên kết nối được đặt lại theo bài toán / sản phẩm mà kết nối trỏ tới ở cuối file (như lớp nối ở chế độ Supabase).
 * Bối cảnh, đề xuất mặc định viết chung chung; trước đây mọi kết nối dùng chung một đoạn về phát hiện gian lận bằng GNN
 * nên lệch nội dung với bài của kết nối.
 */
function connection(id: string, extra: Partial<Connection> & Pick<Connection, 'title'>): Connection {
  return {
    id,
    target: 'problem',
    companyId: 'c-fpt',
    student: { groupId: 'g-nesttech' },
    initiator: 'student',
    createdBy: 's-hoai',
    context:
      'Nhóm đề xuất thực hiện bài toán theo hướng đã trao đổi với doanh nghiệp, bám sát yêu cầu và kết quả bàn giao mong đợi.',
    proposal:
      'Giai đoạn 1 khảo sát và thống nhất yêu cầu; giai đoạn 2 phát triển và thử nghiệm; giai đoạn 3 bàn giao kèm tài liệu hướng dẫn.',
    resources: [
      'Cấp tài khoản Cloud cụm **02 GPU NVIDIA A100 (80GB VRAM)**.',
      'Kinh phí tài trợ nghiên cứu: **50.000.000 VNĐ** (Giải ngân theo 3 mốc).',
    ],
    attachment: { name: 'De_xuat_ky_thuat.pdf', size: '1.6 MB' },
    status: 'pending',
    stage: 1,
    progress: 0,
    createdAt: '2026-10-29',
    updatedAt: '2026-10-29',
    ...extra,
  }
}

export const connections: Connection[] = [
  connection('cn-fhir', {
    title: 'Phát triển nền tảng quản lý dự án Agile',
    problemId: 'p-agile',
    context:
      'FPT Software cần theo dõi tiến độ dự án tập trung thay vì cập nhật tay trên Jira, Asana và Slack. Nhóm K16 đề xuất bảng Kanban dùng chung, tự đồng bộ trạng thái công việc qua API của từng công cụ.',
    proposal:
      'Giai đoạn 1 khảo sát quy trình và chuẩn hóa trạng thái công việc; giai đoạn 2 xây dựng bộ đồng bộ qua API Jira, Asana, Slack; giai đoạn 3 thử nghiệm với hai đội dự án và bàn giao.',
    attachment: { name: 'De_xuat_Kanban_Agile.pdf', size: '2.1 MB' },
    student: { groupId: 'g-k16' },
    createdBy: 's-duy',
    status: 'completed',
    stage: 3,
    progress: 100,
    createdAt: '2026-06-10',
    updatedAt: '2026-10-12',
    completion: {
      rating: 5,
      deliverable: 'Bảng Kanban đồng bộ Jira, Asana, Slack phiên bản 1.0',
      result: 'Đồng bộ trạng thái công việc giữa 3 công cụ, bàn giao mã nguồn và tài liệu triển khai.',
      comment: 'Nhóm làm việc chủ động, báo cáo tiến độ đều đặn.',
    },
  }),
  connection('cn-gnn-poc', {
    title: 'Tối ưu hệ thống gợi ý sản phẩm',
    problemId: 'p-recsys',
    context:
      'FPT Software muốn cải thiện độ chính xác của khối gợi ý sản phẩm cho người dùng mới. Nhóm NestTech đề xuất mô hình lai giữa lọc cộng tác và đặc trưng nội dung, đánh giá trên dữ liệu ẩn danh của doanh nghiệp.',
    proposal:
      'Giai đoạn 1 tái lập mô hình hiện tại làm mốc so sánh; giai đoạn 2 thử nghiệm mô hình lai và đo Recall@20; giai đoạn 3 đóng gói API gợi ý và bàn giao tài liệu.',
    attachment: { name: 'De_xuat_He_goi_y_NestTech.pdf', size: '2.4 MB' },
    student: { groupId: 'g-nesttech' },
    status: 'in_progress',
    stage: 2,
    progress: 50,
    createdAt: '2026-09-15',
    updatedAt: '2026-11-20',
  }),
  connection('cn-gnn-wallet', {
    title: 'Xây dựng hệ thống chatbot hỗ trợ khách hàng',
    problemId: 'p-cs-chatbot',
    context:
      'FPT Software cần chatbot trả lời câu hỏi thường gặp của khách hàng và chuyển cho nhân viên khi câu hỏi phức tạp. Nhóm FinTech đề xuất chatbot tra cứu kho tài liệu sản phẩm, ghi lại các câu chưa trả lời được.',
    proposal:
      'Giai đoạn 1 gom và làm sạch kho câu hỏi thường gặp; giai đoạn 2 xây dựng chatbot tra cứu tài liệu và kịch bản chuyển nhân viên; giai đoạn 3 thử nghiệm với bộ phận chăm sóc khách hàng.',
    attachment: { name: 'De_xuat_Chatbot_CSKH.pdf', size: '1.9 MB' },
    student: { groupId: 'g-fintech' },
    createdBy: 's-van',
    status: 'in_progress',
    stage: 1,
    progress: 0,
    createdAt: '2026-10-29',
    updatedAt: '2026-10-29',
  }),
  connection('cn-edge-llm', {
    title: 'Tối ưu hóa mô hình LLM chạy trên thiết bị di động',
    context:
      'FPT Software muốn đưa trợ lý ngôn ngữ chạy ngay trên điện thoại của nhân viên hiện trường, không cần kết nối mạng. Sản phẩm lượng tử hóa và chưng cất mô hình của nhóm NestTech phù hợp với nhu cầu này.',
    proposal:
      'Doanh nghiệp cung cấp bộ câu hỏi nghiệp vụ và thiết bị thử nghiệm; nhóm tinh chỉnh mô hình, đo độ trễ và mức tiêu thụ pin trên ba dòng máy phổ biến, rồi bàn giao mô hình đã nén.',
    attachment: { name: 'Mo_ta_nhu_cau_FPT_EdgeLLM.pdf', size: '1.2 MB' },
    target: 'product',
    productId: 'pr-llm-edge',
    student: { groupId: 'g-nesttech' },
    initiator: 'company',
    createdBy: 'c-fpt',
    status: 'pending',
    createdAt: '2026-12-03',
    updatedAt: '2026-12-03',
  }),
  connection('cn-edubot', {
    title: 'Phát triển nền tảng học trực tuyến cho nhân viên',
    problemId: 'p-lms',
    context:
      'Mình đề xuất nền tảng học trực tuyến có lộ trình theo vị trí công việc và trợ lý hỏi đáp trên tài liệu đào tạo nội bộ, kế thừa kinh nghiệm từ dự án trợ lý học tập EduBot.',
    proposal:
      'Giai đoạn 1 xây dựng khóa học mẫu và theo dõi tiến độ học; giai đoạn 2 tích hợp trợ lý hỏi đáp trên tài liệu nội bộ; giai đoạn 3 thử nghiệm với một phòng ban và bàn giao.',
    attachment: { name: 'De_xuat_LMS_noi_bo.pdf', size: '1.4 MB' },
    student: { studentId: 's-tunganh' },
    createdBy: 's-tunganh',
    status: 'pending',
    createdAt: '2026-11-20',
    updatedAt: '2026-11-20',
  }),
  connection('cn-chip', {
    title: 'Tự động hóa quy trình phê duyệt nội bộ',
    problemId: 'p-rpa',
    context:
      'Nhóm K16 đề xuất số hóa quy trình phê duyệt nội bộ của FPT Software: biểu mẫu điện tử, luồng duyệt nhiều cấp và nhắc việc tự động qua email.',
    proposal:
      'Giai đoạn 1 mô hình hóa các luồng phê duyệt hiện có; giai đoạn 2 xây dựng biểu mẫu và bộ máy luồng duyệt; giai đoạn 3 chạy thử song song với quy trình giấy trong một tháng.',
    attachment: { name: 'De_xuat_RPA_phe_duyet.pdf', size: '1.7 MB' },
    student: { groupId: 'g-k16' },
    createdBy: 's-duy',
    status: 'pending',
    createdAt: '2026-11-25',
    updatedAt: '2026-11-25',
  }),
  connection('cn-recsys-hoai', {
    title: 'Tối ưu hệ thống gợi ý sản phẩm',
    problemId: 'p-recsys',
    student: { studentId: 's-hoai' },
    createdBy: 's-hoai',
    status: 'pending',
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
    context:
      'Mình đề xuất hướng tiếp cận lai giữa lọc cộng tác và đặc trưng nội dung, đã có kết quả thử nghiệm trên tập dữ liệu công khai (Recall@20 tăng 18%).',
    proposal:
      'Giai đoạn 1 tái lập mô hình cơ sở trên dữ liệu ẩn danh của doanh nghiệp; giai đoạn 2 thử nghiệm mô hình lai; giai đoạn 3 đóng gói API suy luận và bàn giao.',
  }),
  connection('cn-mbb', {
    title: 'Chấm điểm rủi ro giao dịch ví điện tử',
    problemId: 'p-fraud',
    context:
      'MB Bank cần chấm điểm rủi ro cho từng giao dịch ví điện tử để giảm cảnh báo sai. Nhóm FinTech đề xuất mô hình đồ thị giao dịch kết hợp đặc trưng hành vi người dùng.',
    proposal:
      'Giai đoạn 1 xây dựng đồ thị giao dịch từ dữ liệu ẩn danh; giai đoạn 2 huấn luyện mô hình chấm điểm và hiệu chỉnh ngưỡng; giai đoạn 3 chạy thử song song với hệ thống hiện tại.',
    attachment: { name: 'De_cuong_GNN_FinFraud_v2.pdf', size: '3.8 MB' },
    companyId: 'c-mbb',
    student: { groupId: 'g-fintech' },
    createdBy: 's-van',
    status: 'completed',
    stage: 3,
    progress: 100,
    createdAt: '2026-07-01',
    updatedAt: '2026-10-12',
    completion: {
      rating: 5,
      deliverable: 'Mô hình chấm điểm rủi ro v1.0',
      result: 'Giảm 32% cảnh báo sai.',
      comment: 'Rất tốt.',
    },
  }),
]

/* ------------------------------------------------------------------ */
/* Thông báo                                                           */
/* ------------------------------------------------------------------ */

export const notifications: AppNotification[] = [
  {
    id: 'n1',
    userId: 's-hoai',
    category: 'review',
    badge: 'OK',
    tone: 'success',
    title: 'Bài đăng đã được duyệt',
    body: '“Hệ gợi ý lai cho sàn thương mại điện tử” đã được giảng viên duyệt và hiển thị công khai.',
    createdAt: '2026-12-04T10:42:00',
    read: false,
    href: '/products/pr-recsys',
  },
  {
    id: 'n2',
    userId: 's-hoai',
    category: 'connection',
    badge: 'KN',
    tone: 'info',
    title: 'Doanh nghiệp tạo kết nối với sản phẩm của nhóm',
    body: 'FPT Software vừa gửi yêu cầu kết nối tới nhóm NestTech.',
    createdAt: '2026-12-04T09:15:00',
    read: false,
    href: '/connections?open=cn-edge-llm',
  },
  {
    id: 'n3',
    userId: 's-hoai',
    category: 'group',
    badge: 'NH',
    tone: 'info',
    title: 'Lời mời vào nhóm',
    body: 'Trần Gia Huy mời bạn tham gia nhóm Tech Pioneers.',
    createdAt: '2026-12-04T08:30:00',
    read: false,
    href: '/groups?tab=invites',
  },
  {
    id: 'n4',
    userId: 's-hoai',
    category: 'review',
    badge: 'TC',
    tone: 'danger',
    title: 'Bài đăng bị từ chối',
    body: 'Lý do: mô tả chưa đủ chi tiết, thiếu phương pháp thực nghiệm.',
    createdAt: '2026-11-27T14:00:00',
    read: false,
    href: '/products/pr-edubot',
  },
  {
    id: 'n5',
    userId: 's-hoai',
    category: 'connection',
    badge: 'HT',
    tone: 'success',
    title: 'Kết nối đã hoàn thành',
    body: 'MB Bank xác nhận hoàn thành hợp tác và để lại đánh giá 5/5.',
    createdAt: '2026-11-26T09:00:00',
    read: true,
    href: '/connections?open=cn-mbb',
  },
  {
    id: 'n6',
    userId: 's-hoai',
    category: 'system',
    badge: 'CD',
    tone: 'warning',
    title: 'Bài toán sắp hết hạn',
    body: '“Chấm điểm rủi ro giao dịch ví điện tử” còn 7 ngày nhận kết nối.',
    createdAt: '2026-11-25T09:00:00',
    read: true,
    href: '/problems/p-fraud',
  },
  {
    id: 'n7',
    userId: 's-hoai',
    category: 'system',
    badge: 'HT',
    tone: 'neutral',
    // trước báo "đăng xuất tự động sau 30 phút không thao tác": nền tảng không có chức năng này
    title: 'Cập nhật điều khoản dịch vụ',
    body: 'Điều khoản dịch vụ và Chính sách quyền riêng tư phiên bản 1.0 đã có hiệu lực.',
    createdAt: '2026-11-24T09:00:00',
    read: true,
  },
  // Doanh nghiệp
  {
    id: 'n10',
    userId: 'c-fpt',
    category: 'connection',
    badge: 'KN',
    tone: 'info',
    title: 'Yêu cầu kết nối mới',
    body: 'Nghiêm Thúy Hoài gửi đề xuất cho bài toán “Tối ưu hệ thống gợi ý sản phẩm”.',
    createdAt: '2026-12-01T10:00:00',
    read: false,
    href: '/connections?open=cn-recsys-hoai',
  },
  {
    id: 'n11',
    userId: 'c-fpt',
    category: 'review',
    badge: 'TC',
    tone: 'danger',
    title: 'Bài đăng bị từ chối',
    body: '“Xây dựng nền tảng quản lý năng lượng thông minh cho tòa nhà” cần bổ sung tiêu chí nghiệm thu.',
    createdAt: '2026-11-22T15:00:00',
    read: false,
    href: '/problems/p-energy',
  },
  {
    id: 'n12',
    userId: 'c-fpt',
    category: 'review',
    badge: 'OK',
    tone: 'success',
    title: 'Bài đăng đã được duyệt',
    body: '“Phát triển nền tảng quản lý dự án Agile” đã hiển thị công khai.',
    createdAt: '2026-11-01T09:00:00',
    read: true,
    href: '/problems/p-agile',
  },
  // Giảng viên
  {
    id: 'n20',
    userId: 'l-hoang',
    category: 'review',
    badge: 'CD',
    tone: 'warning',
    title: 'Có bài đăng mới chờ duyệt',
    body: 'Nhóm EduBot Core Team gửi “Xây dựng hệ thống gợi ý môn học tự chọn cá nhân hóa”.',
    createdAt: '2026-12-03T16:00:00',
    read: false,
    href: '/review',
  },
  {
    id: 'n21',
    userId: 'l-hoang',
    category: 'system',
    badge: 'HT',
    tone: 'neutral',
    title: 'Nhắc lịch duyệt bài',
    body: 'Có 3 bài đăng đã chờ quá 48 giờ.',
    createdAt: '2026-12-02T08:00:00',
    read: true,
  },
]

/* ------------------------------------------------------------------ */
/* Dữ liệu bổ sung (để các danh sách có nhiều trang)                    */
/* ------------------------------------------------------------------ */

const extraProblems: [string, string, string, string, string[], string][] = [
  [
    'p-ocr',
    'c-vng',
    'Trích xuất thông tin từ hóa đơn scan',
    'Dữ liệu & Phân tích',
    ['OCR', 'Python', 'Data'],
    'Pipeline OCR kết hợp hậu xử lý để giảm thời gian nhập liệu kế toán.',
  ],
  [
    'p-voice',
    'c-zalo',
    'Nhận dạng giọng nói tiếng Việt cho tổng đài',
    'Trí tuệ nhân tạo (AI)',
    ['NLP', 'Speech', 'PyTorch'],
    'Chuyển giọng nói cuộc gọi thành văn bản, hỗ trợ phương ngữ ba miền.',
  ],
  [
    'p-churn',
    'c-mbb',
    'Dự đoán khách hàng rời bỏ dịch vụ',
    'Dữ liệu & Phân tích',
    ['Machine Learning', 'Data'],
    'Mô hình cảnh báo sớm khách hàng có nguy cơ ngừng sử dụng ứng dụng ngân hàng.',
  ],
  [
    'p-iot-farm',
    'c-tma',
    'Giám sát nông trại thông minh bằng IoT',
    'Hệ nhúng & IoT',
    ['IoT', 'Mobile'],
    'Cảm biến độ ẩm, nhiệt độ gửi dữ liệu về ứng dụng di động theo thời gian thực.',
  ],
  [
    'p-pentest',
    'c-kms',
    'Tự động hóa kiểm thử bảo mật ứng dụng web',
    'An toàn thông tin',
    ['Security', 'Web'],
    'Công cụ quét lỗ hổng phổ biến và xuất báo cáo theo chuẩn OWASP.',
  ],
  [
    'p-face',
    'c-technova',
    'Xác thực khuôn mặt chống giả mạo',
    'Thị giác máy tính',
    ['Computer Vision', 'Mobile'],
    'Phát hiện ảnh chụp lại, video phát lại khi xác thực eKYC.',
  ],
  [
    'p-dashboard',
    'c-vng',
    'Dashboard theo dõi chỉ số người dùng game',
    'Web / Mobile',
    ['React', 'Data', 'Web'],
    'Trang quản trị hiển thị chỉ số DAU, MAU và tỷ lệ giữ chân theo thời gian thực.',
  ],
  [
    'p-route',
    'c-tma',
    'Tối ưu lịch trình xe đưa đón nhân viên',
    'Dữ liệu & Phân tích',
    ['Python', 'Data'],
    'Sắp xếp tuyến xe theo địa chỉ nhân viên để giảm quãng đường và chi phí.',
  ],
  [
    'p-chatbot-hr',
    'c-mbb',
    'Trợ lý nhân sự trả lời câu hỏi nội bộ',
    'Trí tuệ nhân tạo (AI)',
    ['NLP', 'Web'],
    'Chatbot trả lời quy định nghỉ phép, phúc lợi dựa trên sổ tay nhân viên.',
  ],
]

extraProblems.forEach(([id, companyId, title, field, tags, summary], i) =>
  problems.push(
    problem(id, companyId, title, {
      field,
      tags,
      skills: tags.slice(0, 2),
      summary,
      postedAt: `2026-${String(8 + (i % 4)).padStart(2, '0')}-${String(10 + i).padStart(2, '0')}`,
      deadline: `2027-0${1 + (i % 5)}-${String(12 + i).padStart(2, '0')}`,
      views: 300 + i * 47,
      review: approved('2026-09-01'),
    }),
  ),
)

const extraProducts: [string, string, string, Product['kind'], string, string[], string, string[]][] = [
  [
    'pr-parking',
    'g-pioneers',
    'Ứng dụng tìm chỗ gửi xe quanh trường',
    'product',
    'SE',
    ['Mobile', 'Flutter', 'Maps'],
    'Bản đồ chỗ gửi xe còn trống, đặt chỗ trước và thanh toán trong ứng dụng.',
    ['s-huy', 's-mai'],
  ],
  [
    'pr-plag',
    'g-askuit',
    'Phát hiện đạo văn trong báo cáo tiếng Việt',
    'paper',
    'CS',
    ['NLP', 'Transformer'],
    'So khớp ngữ nghĩa giữa các đoạn văn, phát hiện diễn đạt lại.',
    ['s-binh', 's-minhc'],
  ],
  [
    'pr-lab',
    'g-k16',
    'Hệ thống đặt lịch phòng thí nghiệm',
    'project',
    'IS',
    ['Web', 'React', 'Node.js'],
    'Sinh viên đặt lịch dùng phòng lab, giảng viên duyệt và thống kê tần suất.',
    ['s-duy', 's-an'],
  ],
  [
    'pr-traffic',
    'g-horizon',
    'Đếm lưu lượng xe từ camera giao thông',
    'project',
    'CS',
    ['Computer Vision', 'YOLO'],
    'Nhận diện và đếm xe theo làn từ video camera, xuất báo cáo theo giờ.',
    ['s-tunganh', 's-tung'],
  ],
  [
    'pr-ids',
    'g-fintech',
    'Phát hiện xâm nhập mạng bằng học sâu',
    'paper',
    'NC',
    ['Security', 'Deep Learning'],
    'Mô hình phát hiện tấn công trên tập dữ liệu CIC-IDS với độ chính xác cao.',
    ['s-van', 's-tung'],
  ],
  [
    'pr-cv-review',
    'g-edubot',
    'Chấm điểm CV tự động cho sinh viên',
    'product',
    'IS',
    ['NLP', 'Web'],
    'Phân tích CV, gợi ý cải thiện theo vị trí ứng tuyển.',
    ['s-van', 's-binh'],
  ],
  [
    'pr-iot-room',
    'g-pioneers',
    'Điều khiển thiết bị phòng học qua IoT',
    'project',
    'CE',
    ['IoT', 'ESP32', 'MQTT'],
    'Bật tắt đèn, quạt và đo nhiệt độ phòng học từ xa.',
    ['s-huy'],
  ],
]

extraProducts.forEach(([id, groupId, title, kind, faculty, tech, summary, authorIds], i) =>
  products.push(
    product(id, groupId, title, {
      kind,
      faculty,
      tech,
      summary,
      authorIds,
      postedAt: `2026-${String(8 + (i % 4)).padStart(2, '0')}-${String(5 + i * 2).padStart(2, '0')}`,
      views: 200 + i * 61,
    }),
  ),
)

// U-16: đợt bổ sung thứ hai để trang danh sách (12 bài mỗi trang) có nhiều trang và bộ lọc nhiều lựa chọn có dữ liệu
// [id, doanh nghiệp, tiêu đề, lĩnh vực, kỹ năng (khớp SKILLS), thẻ thêm, tóm tắt]
// D-18: id không được trùng bài ở trên (đã có `p-defect`, `p-energy` của c-fpt); `npm run seed:gen` báo lỗi nếu trùng
const moreProblems: [string, string, string, string, string[], string[], string][] = [
  ['p-defect-line', 'c-technova', 'Phát hiện lỗi bề mặt sản phẩm trên dây chuyền', 'Thị giác máy tính', ['Computer Vision', 'PyTorch'], ['YOLO', 'Edge'], 'Nhận diện vết xước, móp méo trên ảnh chụp băng chuyền để loại sản phẩm lỗi tự động.'],
  ['p-legal-qa', 'c-technova', 'Hỏi đáp văn bản pháp luật bằng mô hình ngôn ngữ', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Python'], ['RAG', 'LLM'], 'Trả lời câu hỏi về luật lao động, trích dẫn đúng điều khoản trong văn bản gốc.'],
  ['p-energy-forecast', 'c-tma', 'Dự báo điện năng tiêu thụ của tòa nhà văn phòng', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning'], ['TimeSeries'], 'Dự báo tải điện theo giờ để điều chỉnh điều hòa, giảm chi phí vận hành.'],
  ['p-phishing', 'c-mbb', 'Phát hiện email lừa đảo nhắm vào nhân viên', 'An toàn thông tin', ['Security', 'NLP'], ['Phishing'], 'Phân loại email nghi lừa đảo, giải thích dấu hiệu để nhân viên tự nhận biết.'],
  ['p-booking', 'c-kms', 'Ứng dụng đặt phòng họp và chỗ ngồi linh hoạt', 'Web / Mobile', ['Web', 'Mobile', 'React'], ['Flutter'], 'Đặt phòng họp, chỗ ngồi theo ngày, check-in bằng mã QR và thống kê mức sử dụng.'],
  ['p-cold-chain', 'c-tma', 'Giám sát nhiệt độ chuỗi cung ứng lạnh', 'Hệ nhúng & IoT', ['IoT', 'Cloud'], ['LoRa', 'MQTT'], 'Thiết bị đo nhiệt độ thùng hàng, cảnh báo khi vượt ngưỡng trong lúc vận chuyển.'],
  ['p-sign', 'c-zalo', 'Nhận dạng ngôn ngữ ký hiệu tiếng Việt', 'Thị giác máy tính', ['Computer Vision', 'Machine Learning'], ['Pose'], 'Chuyển cử chỉ tay trong video thành văn bản để hỗ trợ người khiếm thính.'],
  ['p-review-sentiment', 'c-vng', 'Phân tích cảm xúc đánh giá ứng dụng', 'Dữ liệu & Phân tích', ['NLP', 'Data'], ['Sentiment'], 'Gom nhóm phản hồi người chơi theo chủ đề và mức độ hài lòng để ưu tiên sửa lỗi.'],
  ['p-api-gateway', 'c-kms', 'Giám sát và giới hạn truy cập API nội bộ', 'An toàn thông tin', ['Security', 'Cloud'], ['RateLimit'], 'Cổng API ghi nhật ký, phát hiện truy cập bất thường và giới hạn theo người dùng.'],
  ['p-ocr-id', 'c-mbb', 'Đọc thông tin căn cước công dân từ ảnh chụp', 'Thị giác máy tính', ['Computer Vision', 'Python'], ['OCR', 'eKYC'], 'Trích xuất họ tên, số định danh từ ảnh chụp giấy tờ, kiểm tra ảnh bị chỉnh sửa.'],
  ['p-tutor', 'c-technova', 'Trợ lý học lập trình cho sinh viên năm nhất', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Web'], ['LLM', 'Education'], 'Gợi ý từng bước khi sinh viên bí bài tập, không đưa thẳng lời giải.'],
  ['p-warehouse-robot', 'c-tma', 'Điều phối robot vận chuyển trong kho', 'Hệ nhúng & IoT', ['IoT', 'Python'], ['ROS', 'PathPlanning'], 'Lập lộ trình cho nhiều robot cùng lúc, tránh va chạm và tắc nghẽn lối đi.'],
  ['p-loyalty', 'c-vng', 'Hệ thống tích điểm khách hàng thân thiết đa kênh', 'Web / Mobile', ['Web', 'Cloud', 'React'], ['Microservices'], 'Tích và đổi điểm thống nhất giữa ứng dụng, website và cửa hàng.'],
  ['p-log-anomaly', 'c-kms', 'Phát hiện bất thường trong nhật ký hệ thống', 'Dữ liệu & Phân tích', ['Machine Learning', 'Data', 'Cloud'], ['AIOps'], 'Học mẫu nhật ký bình thường để báo sớm sự cố trước khi người dùng phát hiện.'],
  ['p-medical-img', 'c-technova', 'Phân vùng tổn thương trên ảnh X-quang phổi', 'Thị giác máy tính', ['Computer Vision', 'PyTorch', 'Machine Learning'], ['Segmentation', 'Medical'], 'Khoanh vùng tổn thương trên ảnh X-quang, hỗ trợ bác sĩ sàng lọc nhanh.'],
]

moreProblems.forEach(([id, companyId, title, field, skills, extraTags, summary], i) =>
  problems.push(
    problem(id, companyId, title, {
      field,
      skills,
      tags: [...skills, ...extraTags],
      summary,
      postedAt: `2026-${String(6 + (i % 6)).padStart(2, '0')}-${String(1 + ((i * 5) % 27)).padStart(2, '0')}`,
      deadline: `2027-${String(1 + (i % 6)).padStart(2, '0')}-${String(3 + ((i * 3) % 25)).padStart(2, '0')}`,
      views: 180 + ((i * 137) % 1400),
      review: approved('2026-09-15'),
    }),
  ),
)

// [id, nhóm, tiêu đề, loại, khoa, lĩnh vực, công nghệ (có từ khớp SKILLS), tóm tắt, sinh viên đứng tên (thành viên nhóm)]
const moreProducts: [string, string, string, Product['kind'], string, string, string[], string, string[]][] = [
  ['pr-canteen', 'g-nesttech', 'Đặt món căng tin trước giờ nghỉ', 'product', 'SE', 'Web / Mobile', ['Mobile', 'React', 'Cloud'], 'Đặt và thanh toán món ăn trước, nhận tại quầy không phải xếp hàng.', ['s-hoai', 's-huy']],
  ['pr-timetable', 'g-nesttech', 'Xếp thời khóa biểu tự động cho sinh viên', 'project', 'CS', 'Dữ liệu & Phân tích', ['Python', 'Data'], 'Gợi ý lịch học không trùng giờ, ưu tiên lớp gần nhau và khung giờ yêu thích.', ['s-hoai', 's-minhanh']],
  ['pr-ocr-note', 'g-edubot', 'Số hóa vở ghi chép viết tay', 'project', 'CS', 'Thị giác máy tính', ['Computer Vision', 'PyTorch'], 'Nhận dạng chữ viết tay tiếng Việt, chuyển vở ghi thành tài liệu tìm kiếm được.', ['s-hoai', 's-binh']],
  ['pr-quiz-gen', 'g-edubot', 'Sinh câu hỏi trắc nghiệm từ giáo trình', 'paper', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Tạo câu hỏi và phương án nhiễu từ tài liệu học, đánh giá độ khó tự động.', ['s-van', 's-minhc']],
  ['pr-credit', 'g-fintech', 'Chấm điểm tín dụng cho người chưa có lịch sử vay', 'paper', 'IS', 'Dữ liệu & Phân tích', ['Machine Learning', 'Data'], 'Dùng dữ liệu thay thế để ước lượng rủi ro, so sánh với mô hình chấm điểm truyền thống.', ['s-van', 's-tung']],
  ['pr-wallet-sec', 'g-fintech', 'Kiểm thử bảo mật ví điện tử mã nguồn mở', 'project', 'NC', 'An toàn thông tin', ['Security', 'Mobile'], 'Rà soát lỗ hổng xác thực và lưu trữ khóa trên ứng dụng ví, đề xuất bản vá.', ['s-van', 's-hoai']],
  ['pr-club', 'g-pioneers', 'Cổng quản lý câu lạc bộ sinh viên', 'product', 'IS', 'Web / Mobile', ['Web', 'React'], 'Quản lý thành viên, sự kiện, điểm rèn luyện và thông báo cho các câu lạc bộ.', ['s-huy', 's-mai']],
  ['pr-air', 'g-pioneers', 'Trạm đo chất lượng không khí giá rẻ', 'project', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Cloud'], 'Đo bụi mịn, CO2 bằng cảm biến giá rẻ, hiển thị bản đồ chất lượng không khí khuôn viên.', ['s-huy']],
  ['pr-summarize', 'g-askuit', 'Tóm tắt bài giảng từ video lớp học', 'project', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Python'], 'Chuyển giọng giảng viên thành văn bản và tóm tắt ý chính theo từng chương.', ['s-binh', 's-minhc']],
  ['pr-faq-bot', 'g-askuit', 'Chatbot hỏi đáp thủ tục phòng đào tạo', 'product', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Web'], 'Trả lời câu hỏi về đăng ký học phần, học phí, kèm đường dẫn biểu mẫu chính thức.', ['s-binh']],
  ['pr-helmet', 'g-horizon', 'Phát hiện người không đội mũ bảo hiểm', 'project', 'CS', 'Thị giác máy tính', ['Computer Vision', 'Machine Learning'], 'Nhận diện xe máy và mũ bảo hiểm từ camera cổng trường, thống kê theo khung giờ.', ['s-tunganh', 's-tung']],
  ['pr-crowd', 'g-horizon', 'Ước lượng mật độ người trong hội trường', 'paper', 'CS', 'Thị giác máy tính', ['Computer Vision', 'PyTorch'], 'Mô hình đếm người từ ảnh đông đúc, so sánh các kiến trúc trên tập dữ liệu tự thu thập.', ['s-tunganh']],
  ['pr-honeypot', 'g-k16', 'Mạng bẫy thu thập hành vi tấn công', 'paper', 'NC', 'An toàn thông tin', ['Security', 'Data'], 'Triển khai honeypot, phân tích kỹ thuật tấn công phổ biến vào hệ thống của trường.', ['s-duy', 's-an']],
  ['pr-password', 'g-k16', 'Công cụ kiểm tra độ mạnh mật khẩu tiếng Việt', 'product', 'NC', 'An toàn thông tin', ['Security', 'Web'], 'Phát hiện mật khẩu dễ đoán dựa trên tên, ngày sinh và cụm từ tiếng Việt phổ biến.', ['s-duy']],
  ['pr-kaggle', 'g-data', 'Bảng xếp hạng cuộc thi dữ liệu nội bộ', 'product', 'IS', 'Dữ liệu & Phân tích', ['Data', 'Web', 'Python'], 'Nộp bài, chấm điểm tự động và bảng xếp hạng công khai cho cuộc thi của câu lạc bộ.', ['s-van', 's-minhanh']],
  ['pr-dropout', 'g-data', 'Dự báo sinh viên có nguy cơ bỏ học', 'paper', 'IS', 'Dữ liệu & Phân tích', ['Machine Learning', 'Data'], 'Phân tích điểm số và chuyên cần để cảnh báo sớm, giải thích yếu tố ảnh hưởng.', ['s-van', 's-hoai']],
  ['pr-volunteer', 'g-hack', 'Nền tảng kết nối tình nguyện viên', 'product', 'SE', 'Web / Mobile', ['Web', 'Mobile', 'Cloud'], 'Đăng hoạt động tình nguyện, đăng ký tham gia và cấp chứng nhận điện tử.', ['s-hoai', 's-van']],
  ['pr-xray', 'g-research', 'Phát hiện gãy xương trên ảnh X-quang', 'paper', 'CS', 'Thị giác máy tính', ['Computer Vision', 'PyTorch', 'Machine Learning'], 'Mô hình phát hiện vùng gãy xương, đánh giá cùng bác sĩ chẩn đoán hình ảnh.', ['s-van', 's-minhanh']],
  ['pr-bus', 'g-mobile', 'Theo dõi xe buýt nội khu theo thời gian thực', 'product', 'SE', 'Web / Mobile', ['Mobile', 'IoT'], 'Hiển thị vị trí xe buýt trên bản đồ, báo giờ đến trạm cho sinh viên ký túc xá.', ['s-hoai', 's-minhanh']],
  ['pr-garden', 'g-mobile', 'Tưới cây tự động cho vườn ký túc xá', 'project', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Mobile'], 'Đo độ ẩm đất, tự bật bơm và điều khiển qua ứng dụng điện thoại.', ['s-hoai']],
]

moreProducts.forEach(([id, groupId, title, kind, faculty, field, tech, summary, authorIds], i) =>
  products.push(
    product(id, groupId, title, {
      kind,
      faculty,
      field,
      tech,
      summary,
      authorIds,
      postedAt: `2026-${String(5 + (i % 7)).padStart(2, '0')}-${String(2 + ((i * 7) % 26)).padStart(2, '0')}`,
      views: 120 + ((i * 89) % 1100),
      review: approved('2026-09-20'),
    }),
  ),
)

// Thêm bài toán của FPT cho trang Quản lý bài đăng
;[
  ['p-fpt-hr', 'Xây dựng hệ thống chấm công bằng nhận diện khuôn mặt', 'Thị giác máy tính'],
  ['p-fpt-doc', 'Tóm tắt tài liệu kỹ thuật bằng mô hình ngôn ngữ', 'Trí tuệ nhân tạo (AI)'],
  ['p-fpt-test', 'Sinh dữ liệu kiểm thử tự động cho ứng dụng di động', 'Web / Mobile'],
].forEach(([id, title, field], i) =>
  problems.push(
    problem(id, 'c-fpt', title, {
      field,
      summary: 'Bài toán nội bộ cần nhóm sinh viên nghiên cứu và làm bản thử nghiệm.',
      postedAt: `2026-11-${String(2 + i).padStart(2, '0')}`,
      deadline: `2027-03-${String(10 + i).padStart(2, '0')}`,
      review: approved('2026-11-05'),
    }),
  ),
)

// Thêm nhóm cho sinh viên Hoài
;[
  ['g-data', 'Data Science Club UIT', 'CLB khoa học dữ liệu, tổ chức cuộc thi Kaggle nội bộ.'],
  ['g-hack', 'Hackathon 2026 Team', 'Đội thi Hackathon chuyển đổi số TP.HCM 2026.'],
  ['g-research', 'Nhóm nghiên cứu Thị giác máy tính', 'Nghiên cứu phát hiện đối tượng trong ảnh y tế.'],
  ['g-mobile', 'Mobile Dev Squad', 'Phát triển ứng dụng di động phục vụ sinh viên.'],
].forEach(([id, name, description], i) =>
  groups.push({
    id,
    name,
    description,
    type: 'Nhóm dự án',
    members: [
      { studentId: i % 2 ? 's-hoai' : 's-van', role: 'leader', joinedAt: '2026-10-01' },
      { studentId: i % 2 ? 's-van' : 's-hoai', role: 'member', joinedAt: '2026-10-03' },
      { studentId: 's-minhanh', role: 'member', joinedAt: '2026-10-05' },
    ],
    invites: [],
    inviteCode: `UIT-${id.toUpperCase()}-${10 + i}`,
    createdAt: '2026-10-01',
  }),
)

// Thêm kết nối cho FPT và Hoài
;[
  ['cn-x1', 'Dashboard theo dõi chỉ số người dùng game', 'p-agile', 'g-pioneers', 'in_progress', 2, 75],
  ['cn-x2', 'Trích xuất thông tin từ hóa đơn scan', 'p-siem', 'g-k16', 'rejected', 1, 0],
  ['cn-x3', 'Hệ thống chấm công bằng nhận diện khuôn mặt', 'p-fpt-hr', 'g-horizon', 'pending', 1, 0],
  [
    'cn-x4',
    'Tóm tắt tài liệu kỹ thuật bằng mô hình ngôn ngữ',
    'p-fpt-doc',
    'g-nesttech',
    'completed',
    3,
    100,
  ],
].forEach(([id, title, problemId, groupId, status, stage, progress]) =>
  connections.push(
    connection(id as string, {
      title: title as string,
      problemId: problemId as string,
      student: { groupId: groupId as string },
      status: status as Connection['status'],
      stage: stage as Connection['stage'],
      progress: progress as number,
      createdAt: '2026-11-10',
      updatedAt: '2026-11-18',
      rejectReason: status === 'rejected' ? 'Nguồn lực / thời gian hiện tại chưa phù hợp' : undefined,
      completion:
        status === 'completed'
          ? { rating: 4, deliverable: 'Bản thử nghiệm v1', result: '', comment: '' }
          : undefined,
    }),
  ),
)

// Thêm thông báo cũ cho Hoài
for (let i = 0; i < 8; i++) {
  notifications.push({
    id: `n-old-${i}`,
    userId: 's-hoai',
    category: (['review', 'connection', 'group', 'system'] as const)[i % 4],
    badge: ['OK', 'KN', 'NH', 'HT'][i % 4],
    tone: (['success', 'info', 'info', 'neutral'] as const)[i % 4],
    title: ['Bài đăng đã được duyệt', 'Cập nhật tiến độ kết nối', 'Thành viên mới', 'Bảo trì hệ thống'][
      i % 4
    ],
    body: [
      'Sản phẩm của nhóm đã hiển thị công khai.',
      'Kết nối đã đạt 50% tiến độ.',
      'Lê Minh Anh đã tham gia nhóm NestTech.',
      'Hệ thống bảo trì từ 22:00 đến 23:00 thứ Bảy.',
    ][i % 4],
    createdAt: `2026-11-${String(10 + i).padStart(2, '0')}T09:00:00`,
    read: true,
    // U-01, U-02: thông báo duyệt bài -> trang chi tiết bài; thông báo kết nối -> mở popup kết nối
    href: [
      '/products/pr-recsys',
      '/connections?open=cn-gnn-poc&tab=progress',
      undefined,
      undefined,
    ][i % 4],
  })
}

/* ------------------------------------------------------------------ */
/* U-40: dữ liệu của một nền tảng đã chạy lâu                          */
/* ------------------------------------------------------------------ */
// 80 bài toán + 80 sản phẩm đăng từ 10/2024 đến 07/2026, trước các bài ở trên (đầu danh sách và trang chủ vẫn là bài
// theo Figma), để trang danh sách có khoảng 10 trang và thấy ô "…" ở cả hai phía của thanh chọn trang. Bài cũ đã qua
// hạn thì hiện "Đã hết hạn". Phần lớn sản phẩm mới thuộc 4 nhóm mới (8 sinh viên, tên tự đặt) để trang Quản lý bài đăng
// của tài khoản test không bị dồn vài chục bài. Thêm 5 kết nối đã hoàn thành để trang chủ có đủ doanh nghiệp đối tác.

/** Ngày 'YYYY-MM-DD' sau ngày gốc n ngày */
const dayAfter = (base: string, n: number) =>
  new Date(Date.parse(`${base}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

;[
  ['s-khoa', 'Hồ Đăng Khoa', 'Kỹ thuật Máy tính', 'K2022'],
  ['s-long', 'Kiều Thành Long', 'Kỹ thuật Máy tính', 'K2023'],
  ['s-linh', 'Trịnh Mỹ Linh', 'Hệ thống Thông tin', 'K2023'],
  ['s-ngan', 'Lâm Bảo Ngân', 'Công nghệ Phần mềm', 'K2023'],
  ['s-phuc', 'Đoàn Hữu Phúc', 'Khoa học và Kỹ thuật Thông tin', 'K2022'],
  ['s-trang', 'Tôn Nữ Thu Trang', 'Khoa học và Kỹ thuật Thông tin', 'K2024'],
  ['s-thinh', 'Mạc Quốc Thịnh', 'Mạng máy tính & Truyền thông', 'K2022'],
  ['s-yen', 'Châu Hải Yến', 'An toàn Thông tin', 'K2023'],
].forEach(([id, name, faculty, cohort]) =>
  students.push(student(id, name, { faculty, cohort, headline: `Sinh viên ${faculty}` })),
)

// [id, tên, mô tả, trưởng nhóm, thành viên]
// prettier-ignore
const oldGroups: [string, string, string, string, string[]][] = [
  ['g-embedded', 'Nhóm Hệ nhúng FCE', 'Thiết kế thiết bị IoT, robot và hệ nhúng phục vụ khuôn viên trường.', 's-khoa', ['s-long']],
  ['g-infosys', 'Nhóm Hệ thống Doanh nghiệp', 'Xây dựng phần mềm quản lý cho cửa hàng, trung tâm và doanh nghiệp nhỏ.', 's-linh', ['s-ngan']],
  ['g-datalab', 'ISE Data Lab', 'Phân tích dữ liệu mở và dữ liệu giáo dục, trực quan hóa cho cộng đồng.', 's-phuc', ['s-trang', 's-yen']],
  ['g-netguard', 'Nhóm NetGuard', 'Nghiên cứu an ninh mạng: phát hiện tấn công, kiểm thử bảo mật.', 's-thinh', ['s-yen']],
]

oldGroups.forEach(([id, name, description, leader, others], i) =>
  groups.push({
    id,
    name,
    description,
    type: i % 2 ? 'Nhóm dự án' : 'Nhóm nghiên cứu học thuật',
    members: [
      { studentId: leader, role: 'leader', joinedAt: '2024-09-02' },
      ...others.map((studentId) => ({ studentId, role: 'member' as const, joinedAt: '2024-09-09' })),
    ],
    invites: [],
    inviteCode: `UIT-${id.slice(2).toUpperCase()}-${24 + i}K${i + 3}`,
    createdAt: '2024-09-02',
  }),
)

const OLD_COLLABS = ['Hợp tác nghiên cứu, có hỗ trợ kinh phí', 'Hợp tác nghiên cứu, không kinh phí', 'Thực tập có hướng dẫn']
const OLD_TEAM_SIZES = ['2 - 4 sinh viên', '3 - 5 sinh viên', '4 - 6 sinh viên']
const unfundedBenefits = defaultBenefits.filter((b) => !b.title.startsWith('Tài trợ'))

// [doanh nghiệp, tiêu đề, lĩnh vực, kỹ năng (khớp SKILLS), tóm tắt]
// prettier-ignore
const oldProblems: [string, string, string, string[], string][] = [
  ['c-tma', 'Theo dõi vị trí xe nâng trong nhà máy', 'Hệ nhúng & IoT', ['IoT', 'Mobile'], 'Gắn thẻ định vị trong nhà cho xe nâng, cảnh báo khi xe đi vào vùng nguy hiểm.'],
  ['c-tma', 'Ứng dụng phân công bảo trì cho kỹ thuật viên', 'Web / Mobile', ['Mobile', 'Cloud'], 'Lên lịch bảo trì thiết bị, chụp ảnh nghiệm thu và ký xác nhận ngay trên điện thoại.'],
  ['c-tma', 'Dự báo ngày bàn giao dự án phần mềm', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning'], 'Ước lượng ngày bàn giao từ lịch sử công việc, cảnh báo sớm khi dự án có nguy cơ trễ.'],
  ['c-tma', 'Tự động phân loại phiếu hỗ trợ khách hàng', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Python'], 'Đọc nội dung phiếu, gán nhóm xử lý và mức ưu tiên để rút ngắn thời gian phản hồi.'],
  ['c-tma', 'Đồng hồ nước thông minh truyền dữ liệu qua NB-IoT', 'Hệ nhúng & IoT', ['IoT', 'Data'], 'Đọc chỉ số từ xa, phát hiện rò rỉ dựa trên lưu lượng bất thường vào ban đêm.'],
  ['c-tma', 'Kiểm tra lắp ráp bo mạch bằng camera', 'Thị giác máy tính', ['Computer Vision', 'Python'], 'So sánh ảnh bo mạch với mẫu chuẩn để phát hiện linh kiện thiếu hoặc lắp ngược.'],
  ['c-tma', 'Cổng thông tin bệnh nhân cho phòng khám tư', 'Web / Mobile', ['Web', 'React'], 'Đặt lịch khám, xem kết quả xét nghiệm và nhận nhắc tái khám trên điện thoại.'],
  ['c-tma', 'Quét cấu hình sai trên hạ tầng đám mây', 'An toàn thông tin', ['Security', 'Cloud'], 'Kiểm tra quyền truy cập, cổng mở và khóa bị lộ trên tài khoản cloud theo bộ quy tắc.'],
  ['c-tma', 'Phát hiện hỏng hóc máy bơm từ tín hiệu rung', 'Dữ liệu & Phân tích', ['Data', 'IoT'], 'Nhận biết dấu hiệu hỏng ổ bi từ cảm biến rung để bảo trì trước khi máy dừng.'],
  ['c-tma', 'Chiếu sáng thông minh cho bãi đỗ xe', 'Hệ nhúng & IoT', ['IoT', 'Cloud'], 'Đèn tự điều chỉnh độ sáng theo chuyển động, báo cáo điện năng tiết kiệm hằng tháng.'],
  ['c-tma', 'Sinh ghi chú phát hành từ lịch sử commit', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Tóm tắt thay đổi mã nguồn thành ghi chú phát hành dễ đọc cho khách hàng.'],
  ['c-tma', 'Chấm công theo vị trí cho nhân viên hiện trường', 'Web / Mobile', ['Mobile', 'Data'], 'Chấm công bằng GPS và ảnh chụp, tự đồng bộ dữ liệu khi có mạng trở lại.'],
  ['c-mbb', 'Phân khúc khách hàng theo hành vi chi tiêu thẻ', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning'], 'Gom nhóm chủ thẻ theo thói quen chi tiêu để thiết kế ưu đãi phù hợp từng nhóm.'],
  ['c-mbb', 'Phát hiện đăng nhập bất thường trên ứng dụng ngân hàng', 'An toàn thông tin', ['Security', 'Machine Learning'], 'Chấm điểm rủi ro mỗi lần đăng nhập theo thiết bị, vị trí và thời điểm truy cập.'],
  ['c-mbb', 'Trợ lý ảo hướng dẫn mở tài khoản trực tuyến', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Web'], 'Trả lời câu hỏi thường gặp, dẫn khách hàng qua từng bước định danh điện tử.'],
  ['c-mbb', 'Dự báo nhu cầu rút tiền tại máy ATM', 'Dữ liệu & Phân tích', ['Data', 'Python'], 'Dự báo lượng tiền cần nạp cho từng máy theo ngày để giảm số lần tiếp quỹ.'],
  ['c-mbb', 'Đối chiếu chữ ký trên chứng từ giấy', 'Thị giác máy tính', ['Computer Vision', 'PyTorch'], 'So khớp chữ ký trên chứng từ với mẫu đã đăng ký, gắn cờ trường hợp nghi giả mạo.'],
  ['c-mbb', 'Quản lý chi tiêu cá nhân gắn với tài khoản', 'Web / Mobile', ['Mobile', 'Data'], 'Tự phân loại giao dịch, đặt hạn mức chi tiêu và nhắc khi sắp vượt ngân sách.'],
  ['c-mbb', 'Phát hiện ứng dụng giả mạo ngân hàng', 'An toàn thông tin', ['Security', 'Mobile'], 'Quét kho ứng dụng, so sánh biểu tượng và tên để phát hiện ứng dụng mạo danh.'],
  ['c-mbb', 'Gợi ý kỳ hạn tiết kiệm theo dòng tiền', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning'], 'Phân tích thu chi hằng tháng để gợi ý số tiền và kỳ hạn gửi tiết kiệm hợp lý.'],
  ['c-mbb', 'Tóm tắt cuộc gọi tổng đài chăm sóc khách hàng', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Python'], 'Chuyển cuộc gọi thành văn bản, tóm tắt yêu cầu và gợi ý bước xử lý tiếp theo.'],
  ['c-mbb', 'Giám sát truy cập dữ liệu khách hàng nội bộ', 'An toàn thông tin', ['Security', 'Data'], 'Phát hiện nhân viên tra cứu thông tin khách hàng bất thường so với vai trò công việc.'],
  ['c-mbb', 'Cảnh báo sớm khoản vay có nguy cơ quá hạn', 'Dữ liệu & Phân tích', ['Machine Learning', 'Data'], 'Theo dõi dấu hiệu dòng tiền suy giảm để nhân viên tín dụng liên hệ kịp thời.'],
  ['c-mbb', 'Đặt lịch hẹn giao dịch tại quầy', 'Web / Mobile', ['Web', 'Mobile'], 'Khách hàng chọn chi nhánh, khung giờ và loại giao dịch trước để giảm thời gian chờ.'],
  ['c-kms', 'Ghi lại thao tác người dùng để tái hiện lỗi', 'Web / Mobile', ['Web', 'React'], 'Ghi phiên làm việc trên web, giúp lập trình viên tái hiện đúng lỗi khách hàng báo.'],
  ['c-kms', 'Gợi ý người duyệt mã nguồn cho pull request', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning'], 'Dựa trên lịch sử chỉnh sửa tệp để đề xuất người duyệt am hiểu phần mã bị thay đổi.'],
  ['c-kms', 'Tìm nguyên nhân kiểm thử lúc đạt lúc trượt', 'Dữ liệu & Phân tích', ['Data', 'Python'], 'Thống kê các ca kiểm thử chập chờn, tìm yếu tố môi trường gây ra kết quả khác nhau.'],
  ['c-kms', 'Kiểm thử giao diện trên nhiều thiết bị di động', 'Web / Mobile', ['Mobile', 'Cloud'], 'Chạy song song kịch bản kiểm thử trên nhiều kích thước màn hình, so sánh ảnh chụp.'],
  ['c-kms', 'Cảnh báo thư viện mã nguồn mở có lỗ hổng', 'An toàn thông tin', ['Security', 'Web'], 'Quét phụ thuộc của dự án, cảnh báo phiên bản có lỗ hổng đã công bố và gợi ý nâng cấp.'],
  ['c-kms', 'Gộp báo cáo lỗi trùng lặp', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Tìm báo cáo lỗi có nội dung tương tự để gộp, giảm việc phân loại thủ công.'],
  ['c-kms', 'Khảo sát mức hài lòng của nhân viên', 'Web / Mobile', ['Web', 'React'], 'Tạo khảo sát ẩn danh định kỳ, tổng hợp kết quả theo phòng ban trên dashboard.'],
  ['c-kms', 'Đo hiệu quả quy trình phát triển từ dữ liệu Git', 'Dữ liệu & Phân tích', ['Data', 'Cloud'], 'Tổng hợp thời gian duyệt mã, tần suất phát hành theo nhóm mà không xếp hạng cá nhân.'],
  ['c-kms', 'Phát hiện khóa bí mật bị lộ trong kho mã nguồn', 'An toàn thông tin', ['Security', 'Python'], 'Quét lịch sử commit tìm mật khẩu, khóa API vô tình bị đưa lên kho mã.'],
  ['c-kms', 'Quản lý tài sản thiết bị của công ty', 'Web / Mobile', ['Web', 'Cloud'], 'Theo dõi máy tính, màn hình cấp cho nhân viên, lịch bảo hành và thu hồi khi nghỉ việc.'],
  ['c-kms', 'Sinh khung mã giao diện từ bản phác thảo', 'Trí tuệ nhân tạo (AI)', ['Machine Learning', 'React'], 'Sinh mã React từ ảnh phác thảo hoặc mô tả chữ, lập trình viên chỉnh sửa tiếp.'],
  ['c-kms', 'Dự báo chi phí hạ tầng đám mây hằng tháng', 'Dữ liệu & Phân tích', ['Cloud', 'Data'], 'Dự báo hóa đơn từ mức sử dụng tài nguyên và gợi ý cắt giảm phần lãng phí.'],
  ['c-zalo', 'Gợi ý trả lời nhanh trong khung chat', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Đề xuất câu trả lời ngắn phù hợp ngữ cảnh hội thoại tiếng Việt.'],
  ['c-zalo', 'Cảnh báo ảnh nhạy cảm trước khi gửi', 'Thị giác máy tính', ['Computer Vision', 'Mobile'], 'Nhận diện ảnh có nội dung nhạy cảm ngay trên điện thoại, nhắc người dùng trước khi gửi.'],
  ['c-zalo', 'Đọc văn bản bằng giọng nói tự nhiên', 'Trí tuệ nhân tạo (AI)', ['NLP', 'PyTorch'], 'Tổng hợp giọng đọc tiếng Việt tự nhiên cho tin tức và sách nói.'],
  ['c-zalo', 'Phân tích mức tương tác của tài khoản doanh nghiệp', 'Dữ liệu & Phân tích', ['Data', 'Web'], 'Thống kê tỷ lệ mở tin, nhấp liên kết để doanh nghiệp tối ưu nội dung gửi đi.'],
  ['c-zalo', 'Phát hiện tin nhắn lừa đảo chuyển tiền', 'An toàn thông tin', ['Security', 'NLP'], 'Nhận diện tin nhắn giả danh người thân, cảnh báo trước khi người dùng chuyển khoản.'],
  ['c-zalo', 'Ứng dụng nhỏ đặt lịch cho cửa hàng', 'Web / Mobile', ['Mobile', 'Web'], 'Giúp tiệm tóc, spa nhận lịch hẹn và nhắc khách qua tin nhắn.'],
  ['c-zalo', 'Dịch tin nhắn Việt - Anh trong nhóm chat', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Python'], 'Dịch theo ngữ cảnh hội thoại, giữ nguyên tên riêng và biểu tượng cảm xúc.'],
  ['c-zalo', 'Tự động cắt ảnh đại diện theo khuôn mặt', 'Thị giác máy tính', ['Computer Vision', 'Python'], 'Xác định khuôn mặt và bố cục để ảnh đại diện đẹp ở mọi kích thước hiển thị.'],
  ['c-zalo', 'Dự báo lưu lượng cuộc gọi video theo giờ', 'Dữ liệu & Phân tích', ['Data', 'Cloud'], 'Dự báo tải để điều phối máy chủ trung chuyển, giảm gián đoạn giờ cao điểm.'],
  ['c-zalo', 'Tóm tắt tin nhắn chưa đọc trong nhóm đông thành viên', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Tóm tắt ý chính của hàng trăm tin nhắn để người dùng nắm nhanh nội dung.'],
  ['c-zalo', 'Chia sẻ vị trí thời gian thực tiết kiệm pin', 'Web / Mobile', ['Mobile', 'Cloud'], 'Điều chỉnh tần suất cập nhật vị trí theo tốc độ di chuyển để giảm hao pin.'],
  ['c-technova', 'Chấm điểm câu trả lời của chatbot tiếng Việt', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Xây bộ tiêu chí và dữ liệu chấm điểm câu trả lời theo độ đúng, độ đầy đủ.'],
  ['c-technova', 'Đếm và ước lượng kích thước cá trong ao nuôi', 'Thị giác máy tính', ['Computer Vision', 'PyTorch'], 'Ước lượng số lượng, kích thước cá qua camera để tính lượng thức ăn phù hợp.'],
  ['c-technova', 'Rút gọn mô hình nhận dạng tiếng nói cho thiết bị nhúng', 'Trí tuệ nhân tạo (AI)', ['Machine Learning', 'IoT'], 'Chưng cất mô hình lớn thành mô hình nhỏ chạy được trên vi điều khiển.'],
  ['c-technova', 'Nhận diện bệnh trên lá lúa từ ảnh điện thoại', 'Thị giác máy tính', ['Computer Vision', 'Mobile'], 'Nông dân chụp lá lúa, ứng dụng gợi ý bệnh có thể mắc và cách xử lý.'],
  ['c-technova', 'Chọn mẫu gán nhãn để giảm chi phí dữ liệu', 'Dữ liệu & Phân tích', ['Machine Learning', 'Data'], 'Ưu tiên mẫu khó cho người gán nhãn, đạt độ chính xác mục tiêu với ít dữ liệu hơn.'],
  ['c-technova', 'Trích xuất thông tin từ ghi chú bệnh án tiếng Việt', 'Trí tuệ nhân tạo (AI)', ['NLP', 'PyTorch'], 'Nhận diện tên thuốc, liều dùng, triệu chứng trong ghi chú của bác sĩ.'],
  ['c-technova', 'Đo chiều cao cây trồng bằng ảnh drone', 'Thị giác máy tính', ['Computer Vision', 'Data'], 'Dựng mô hình ba chiều từ ảnh drone để theo dõi tốc độ sinh trưởng của cây.'],
  ['c-technova', 'Camera phát hiện người té ngã cho viện dưỡng lão', 'Hệ nhúng & IoT', ['IoT', 'Computer Vision'], 'Xử lý ngay trên thiết bị, báo điều dưỡng mà không lưu lại hình ảnh.'],
  ['c-technova', 'Tìm kiếm ngữ nghĩa trong kho tài liệu nội bộ', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Python'], 'Tìm theo ý nghĩa câu hỏi thay vì từ khóa, trả về đoạn văn bản liên quan nhất.'],
  ['c-technova', 'Đo mức thiên lệch trong dữ liệu huấn luyện', 'Dữ liệu & Phân tích', ['Data', 'Python'], 'Đo mất cân bằng theo vùng miền, giới tính và đề xuất cách cân bằng lại dữ liệu.'],
  ['c-technova', 'Khôi phục ảnh tài liệu cũ bị mờ, ố vàng', 'Thị giác máy tính', ['Computer Vision', 'PyTorch'], 'Làm rõ chữ, khử nền ố để tài liệu lưu trữ dễ đọc và nhận dạng chữ tốt hơn.'],
  ['c-vng', 'Phát hiện người chơi dùng phần mềm gian lận', 'An toàn thông tin', ['Security', 'Data'], 'Phân tích hành vi trong trận để nhận diện tài khoản dùng công cụ hỗ trợ trái phép.'],
  ['c-vng', 'Ghép trận cân bằng theo trình độ người chơi', 'Trí tuệ nhân tạo (AI)', ['Machine Learning', 'Python'], 'Ước lượng trình độ người chơi để ghép trận cân sức, giảm tỷ lệ bỏ trận.'],
  ['c-vng', 'Trang sự kiện game chịu tải cao', 'Web / Mobile', ['Web', 'Cloud'], 'Trang nhận quà chịu được hàng trăm nghìn lượt truy cập cùng lúc khi mở sự kiện.'],
  ['c-vng', 'Dự báo doanh thu vật phẩm theo mùa sự kiện', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning'], 'Dự báo doanh thu từng vật phẩm để lên kế hoạch sự kiện và khuyến mãi.'],
  ['c-vng', 'Lọc lưu lượng tấn công vào máy chủ game', 'An toàn thông tin', ['Security', 'Cloud'], 'Phát hiện tấn công từ chối dịch vụ sớm, lọc gói tin mà không ảnh hưởng người chơi thật.'],
  ['c-vng', 'Kiểm duyệt ảnh đại diện người chơi', 'Thị giác máy tính', ['Computer Vision', 'Machine Learning'], 'Phát hiện ảnh vi phạm tiêu chuẩn cộng đồng trước khi hiển thị công khai.'],
  ['c-vng', 'Ví điện tử cho học sinh do phụ huynh quản lý', 'Web / Mobile', ['Mobile', 'Security'], 'Phụ huynh nạp tiền, đặt hạn mức và xem lịch sử chi tiêu của con.'],
  ['c-vng', 'Sinh lời thoại nhân vật phụ trong game nhập vai', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Tạo lời thoại đa dạng theo tính cách nhân vật, kiểm soát nội dung phù hợp độ tuổi.'],
  ['c-vng', 'Phân tích hành trình người chơi mới trong 7 ngày đầu', 'Dữ liệu & Phân tích', ['Data', 'Python'], 'Tìm điểm người chơi bỏ cuộc ở phần hướng dẫn để cải thiện trải nghiệm.'],
  ['c-vng', 'Quản lý bản dịch nội dung game', 'Web / Mobile', ['Web', 'React'], 'Quản lý văn bản nhiều ngôn ngữ, phát hiện chuỗi thiếu bản dịch trước khi phát hành.'],
  ['c-vng', 'Giám sát nhiệt độ và điện năng phòng máy chủ', 'Hệ nhúng & IoT', ['IoT', 'Data'], 'Cảm biến theo dõi từng tủ rack, cảnh báo quá nhiệt và tối ưu điều hòa.'],
  ['c-fpt', 'Chuyển mã COBOL sang Java có hỗ trợ AI', 'Trí tuệ nhân tạo (AI)', ['Machine Learning', 'NLP'], 'Dịch chương trình cũ sang ngôn ngữ mới, sinh kiểm thử để đối chiếu kết quả hai bên.'],
  ['c-fpt', 'Cổng tuyển dụng nội bộ cho kỹ sư', 'Web / Mobile', ['Web', 'React'], 'Đăng vị trí mở trong công ty, kỹ sư ứng tuyển chuyển dự án và theo dõi trạng thái.'],
  ['c-fpt', 'Dự báo nhu cầu nhân sự theo dự án', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning'], 'Ước lượng số kỹ sư cần theo kỹ năng trong ba tháng tới từ danh sách dự án.'],
  ['c-fpt', 'Diễn tập nhận biết email lừa đảo cho nhân viên', 'An toàn thông tin', ['Security', 'Web'], 'Gửi email mô phỏng lừa đảo, đo tỷ lệ nhấp và gợi ý bài học ngắn theo kết quả.'],
  ['c-fpt', 'Đọc chỉ số đồng hồ điện nước từ ảnh chụp', 'Thị giác máy tính', ['Computer Vision', 'Mobile'], 'Nhận dạng chỉ số trên đồng hồ cơ từ ảnh nhân viên ghi chỉ số gửi về.'],
  ['c-fpt', 'Bãi đỗ xe nhận diện biển số tự động', 'Hệ nhúng & IoT', ['IoT', 'Computer Vision'], 'Camera đọc biển số, đếm chỗ trống và thu phí tự động tại cổng ra vào.'],
  ['c-fpt', 'Phân loại email khách hàng theo loại yêu cầu', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Python'], 'Tự gán nhãn yêu cầu báo giá, khiếu nại, hỗ trợ kỹ thuật và chuyển đúng bộ phận.'],
  ['c-fpt', 'Ứng dụng học tiếng Nhật cho kỹ sư cầu nối', 'Web / Mobile', ['Mobile', 'Web'], 'Bài học theo thuật ngữ phần mềm, luyện nghe hội thoại họp với khách hàng Nhật.'],
  ['c-fpt', 'Theo dõi chất lượng dữ liệu trong kho dữ liệu', 'Dữ liệu & Phân tích', ['Data', 'Cloud'], 'Theo dõi dữ liệu thiếu, trùng, sai định dạng theo từng bảng và cảnh báo khi giảm chất lượng.'],
  ['c-fpt', 'Kiểm thử bảo mật API theo OWASP API Top 10', 'An toàn thông tin', ['Security', 'Web'], 'Bộ kiểm thử tự động các lỗi phân quyền, lộ dữ liệu và giới hạn truy cập trên API.'],
  ['c-fpt', 'Kiểm đếm hàng hóa trên kệ siêu thị', 'Thị giác máy tính', ['Computer Vision', 'PyTorch'], 'Nhận diện sản phẩm trên ảnh kệ hàng, báo vị trí hết hàng hoặc đặt sai chỗ.'],
]

oldProblems.forEach(([companyId, title, field, skills, summary], i) => {
  // 37 và 80 nguyên tố cùng nhau: ngày đăng của mỗi doanh nghiệp rải đều từ 01/2025 đến 07/2026
  const postedAt = dayAfter('2025-01-06', ((i * 37) % oldProblems.length) * 7)
  problems.push(
    problem(`p-old-${String(i + 1).padStart(2, '0')}`, companyId, title, {
      summary,
      description: [
        summary,
        'Doanh nghiệp cung cấp dữ liệu mẫu, môi trường thử nghiệm và một kỹ sư hướng dẫn theo dõi tiến độ hằng tuần. Nhóm sinh viên đề xuất hướng tiếp cận, làm bản thử nghiệm và trình bày kết quả với đội kỹ thuật.',
      ],
      requirements: [
        `Có kiến thức nền tảng về ${skills.join(', ')}`,
        'Biết dùng Git, quen làm việc nhóm theo từng đợt ngắn',
        'Cam kết tham gia đủ thời gian của dự án',
      ],
      expectedResults: [
        'Bản thử nghiệm chạy được trên dữ liệu mẫu của doanh nghiệp',
        'Mã nguồn kèm tài liệu hướng dẫn cài đặt và sử dụng',
        'Buổi trình bày kết quả với đội kỹ thuật',
      ],
      benefits: i % 3 ? unfundedBenefits : defaultBenefits,
      collaboration: OLD_COLLABS[i % 3],
      field,
      skills,
      tags: skills,
      teamSize: OLD_TEAM_SIZES[i % 3],
      postedAt,
      deadline: dayAfter(postedAt, 120 + ((i * 41) % 330)),
      views: 60 + ((i * 173) % 1900),
      review: approved(postedAt),
    }),
  )
})

const OLD_PROJECT_FORMS = ['Project tốt nghiệp', 'Đồ án môn học', 'Nghiên cứu khoa học']
const OLD_STORY: Record<Product['kind'], string> = {
  project: 'Nhóm trình bày quá trình phân tích yêu cầu, thiết kế, kết quả chạy thử và hướng phát triển tiếp theo.',
  product: 'Sản phẩm đã chạy thử với người dùng trong trường; nhóm tiếp tục cải tiến theo góp ý thu được.',
  paper: 'Bài báo mô tả phương pháp, thực nghiệm trên dữ liệu công khai và so sánh với các nghiên cứu trước.',
}
const OLD_HIGHLIGHTS: Record<Product['kind'], string[]> = {
  project: ['Hoàn thành bản chạy thử và tài liệu hướng dẫn cài đặt', 'Mã nguồn có kiểm thử tự động cho các chức năng chính'],
  product: ['Đã có người dùng thử và góp ý sau hai vòng cải tiến', 'Triển khai trên máy chủ đám mây, có tài liệu vận hành'],
  paper: ['Công bố bộ dữ liệu và mã nguồn thực nghiệm kèm bài báo', 'So sánh với các phương pháp cơ sở trên cùng tập dữ liệu'],
}

// [nhóm, tiêu đề, loại, khoa, lĩnh vực, công nghệ (có từ khớp SKILLS), tóm tắt]; người đứng tên = mọi thành viên nhóm
// prettier-ignore
const oldProducts: [string, string, Product['kind'], string, string, string[], string][] = [
  ['g-embedded', 'Khóa cửa phòng lab mở bằng vân tay và thẻ từ', 'product', 'CE', 'Hệ nhúng & IoT', ['IoT', 'ESP32', 'Mobile'], 'Ghi nhật ký ra vào, cho phép mở cửa từ xa qua ứng dụng khi cần.'],
  ['g-embedded', 'Robot dò line giao tài liệu giữa các phòng', 'project', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Python', 'ROS'], 'Robot chạy theo vạch kẻ, dừng đúng phòng và báo người nhận qua tin nhắn.'],
  ['g-embedded', 'Găng tay chuyển ngôn ngữ ký hiệu thành giọng nói', 'project', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Machine Learning'], 'Cảm biến uốn trên ngón tay nhận dạng cử chỉ, phát âm thanh tương ứng qua loa.'],
  ['g-embedded', 'Cảnh báo cháy sớm cho ký túc xá', 'product', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Cloud', 'MQTT'], 'Cảm biến khói và nhiệt báo ban quản lý kèm vị trí phòng trên bản đồ.'],
  ['g-embedded', 'Kéo dài thời gian dùng pin của nút cảm biến', 'paper', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Data'], 'So sánh chiến lược ngủ sâu và gom gói tin, kéo dài thời gian dùng pin lên gấp ba.'],
  ['g-embedded', 'Xe mô hình tự hành tránh vật cản bằng lidar', 'project', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Python', 'Computer Vision'], 'Lập bản đồ hành lang và tự tìm đường tránh vật cản trong khuôn viên.'],
  ['g-embedded', 'Đếm lượt ra vào thư viện bằng cảm biến hồng ngoại', 'product', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Web'], 'Đếm lượt ra vào theo giờ, hiển thị số chỗ còn trống trên trang web thư viện.'],
  ['g-embedded', 'Vòng đeo tay đo nhịp tim và SpO2', 'project', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Mobile'], 'Đo chỉ số sức khỏe liên tục, đồng bộ với điện thoại qua Bluetooth năng lượng thấp.'],
  ['g-embedded', 'Phát hiện bất thường trên vi điều khiển bằng TinyML', 'paper', 'CE', 'Trí tuệ nhân tạo (AI)', ['Machine Learning', 'IoT'], 'Chạy mô hình nhỏ ngay trên vi điều khiển, so sánh độ chính xác và điện năng tiêu thụ.'],
  ['g-embedded', 'Tủ đồ thông minh cho thuê theo giờ', 'product', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Mobile', 'Cloud'], 'Thuê tủ qua ứng dụng, mở khóa bằng mã QR và tự tính phí theo thời gian sử dụng.'],
  ['g-infosys', 'Phần mềm bán hàng cho cửa hàng tạp hóa', 'product', 'IS', 'Web / Mobile', ['Web', 'React', 'Cloud'], 'Quản lý tồn kho, bán hàng bằng mã vạch và báo cáo doanh thu theo ngày.'],
  ['g-infosys', 'Quản lý luận văn và lịch bảo vệ', 'project', 'IS', 'Web / Mobile', ['Web', 'React'], 'Sinh viên nộp luận văn, giảng viên chấm và xếp lịch hội đồng không trùng giờ.'],
  ['g-infosys', 'Phân tích giỏ hàng cho chuỗi cửa hàng tiện lợi', 'paper', 'IS', 'Dữ liệu & Phân tích', ['Data', 'Python'], 'Tìm luật kết hợp giữa các mặt hàng để gợi ý cách bày kệ và combo khuyến mãi.'],
  ['g-infosys', 'Ứng dụng quản lý phòng trọ cho chủ nhà', 'product', 'SE', 'Web / Mobile', ['Mobile', 'Cloud'], 'Ghi chỉ số điện nước, tính tiền phòng và gửi hóa đơn cho người thuê mỗi tháng.'],
  ['g-infosys', 'Tra cứu văn bằng chứng chỉ trực tuyến', 'project', 'IS', 'Web / Mobile', ['Web', 'Security'], 'Nhà tuyển dụng tra cứu văn bằng bằng mã số, chống làm giả bằng chữ ký số.'],
  ['g-infosys', 'Dashboard chỉ tiêu kinh doanh cho doanh nghiệp nhỏ', 'product', 'IS', 'Dữ liệu & Phân tích', ['Data', 'Web', 'React'], 'Kết nối tệp bán hàng, hiển thị doanh thu, lợi nhuận và so sánh cùng kỳ.'],
  ['g-infosys', 'Phê duyệt chứng từ điện tử nhiều cấp', 'project', 'IS', 'Web / Mobile', ['Web', 'Cloud'], 'Số hóa luồng đề nghị thanh toán qua nhiều cấp duyệt, lưu vết từng lần chỉnh sửa.'],
  ['g-infosys', 'Ảnh hưởng của đánh giá trực tuyến tới quyết định mua hàng', 'paper', 'IS', 'Dữ liệu & Phân tích', ['Data', 'NLP'], 'Phân tích dữ liệu đánh giá trên các sàn thương mại điện tử Việt Nam.'],
  ['g-infosys', 'Đặt sân thể thao theo khung giờ', 'product', 'SE', 'Web / Mobile', ['Mobile', 'Web', 'React'], 'Xem sân trống, đặt và thanh toán trước; chủ sân quản lý lịch trên một trang.'],
  ['g-infosys', 'Quản lý học viên cho trung tâm ngoại ngữ', 'project', 'SE', 'Web / Mobile', ['Web', 'React', 'Cloud'], 'Theo dõi học viên tiềm năng, lịch tư vấn và tỷ lệ đăng ký khóa học.'],
  ['g-datalab', 'Dự báo giá nhà TP.HCM từ tin đăng bán', 'project', 'ISE', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning', 'Python'], 'Thu thập tin đăng, làm sạch dữ liệu và dự báo giá theo vị trí, diện tích.'],
  ['g-datalab', 'Bụi mịn và số ca bệnh hô hấp tại TP.HCM', 'paper', 'ISE', 'Dữ liệu & Phân tích', ['Data', 'Python'], 'Tìm mối liên hệ giữa nồng độ bụi mịn và số ca nhập viện theo tuần.'],
  ['g-datalab', 'Bản đồ mật độ dân cư theo phường', 'product', 'ISE', 'Dữ liệu & Phân tích', ['Data', 'Web'], 'Trực quan hóa dữ liệu dân số trên bản đồ, so sánh giữa các năm.'],
  ['g-datalab', 'Phát hiện tin giả trên mạng xã hội tiếng Việt', 'paper', 'ISE', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Bộ dữ liệu gán nhãn và mô hình phân loại tin giả, giải thích từ khóa ảnh hưởng.'],
  ['g-datalab', 'Phân tích thói quen học trên hệ thống học trực tuyến', 'project', 'ISE', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning'], 'Tìm nhóm sinh viên theo thói quen học để giảng viên điều chỉnh bài giảng.'],
  ['g-datalab', 'Bản đồ kỹ năng theo tin tuyển dụng ngành CNTT', 'product', 'ISE', 'Dữ liệu & Phân tích', ['Data', 'NLP', 'Web'], 'Thống kê kỹ năng được yêu cầu nhiều nhất từ tin tuyển dụng, cập nhật hằng tuần.'],
  ['g-datalab', 'Thời gian di chuyển của xe buýt thành phố', 'project', 'ISE', 'Dữ liệu & Phân tích', ['Data', 'Python', 'Cloud'], 'Tính thời gian di chuyển giữa các trạm, tìm đoạn đường thường xuyên ùn tắc.'],
  ['g-datalab', 'Kho dữ liệu mở về giá nông sản', 'product', 'ISE', 'Dữ liệu & Phân tích', ['Data', 'Web', 'Cloud'], 'Thu thập giá nông sản hằng ngày, cung cấp API và biểu đồ cho người dùng.'],
  ['g-datalab', 'Xu hướng đề tài luận văn qua các năm', 'paper', 'ISE', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Data'], 'Mô hình chủ đề trên tóm tắt luận văn, theo dõi xu hướng nghiên cứu theo thời gian.'],
  ['g-datalab', 'Dự báo lượng khách tham quan bảo tàng', 'project', 'ISE', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning'], 'Kết hợp lịch lễ, thời tiết để dự báo lượng khách và bố trí nhân viên hợp lý.'],
  ['g-netguard', 'Phát hiện tấn công DDoS bằng mạng nơ-ron đồ thị', 'paper', 'NC', 'An toàn thông tin', ['Security', 'Machine Learning'], 'Biểu diễn lưu lượng mạng dưới dạng đồ thị, phát hiện tấn công với độ trễ thấp.'],
  ['g-netguard', 'Giám sát mạng ký túc xá', 'product', 'NC', 'An toàn thông tin', ['Security', 'Cloud', 'Web'], 'Theo dõi băng thông, phát hiện thiết bị lạ và cảnh báo cho quản trị viên.'],
  ['g-netguard', 'Tường lửa ứng dụng web cho website của khoa', 'project', 'NC', 'An toàn thông tin', ['Security', 'Web'], 'Chặn tấn công SQL injection, XSS phổ biến và ghi nhật ký để phân tích.'],
  ['g-netguard', 'Phân loại mã độc Android bằng học máy', 'paper', 'NC', 'An toàn thông tin', ['Security', 'Machine Learning', 'Mobile'], 'Trích đặc trưng quyền và lời gọi hệ thống để phân loại ứng dụng độc hại.'],
  ['g-netguard', 'Nền tảng thi Capture The Flag cho sinh viên', 'product', 'NC', 'An toàn thông tin', ['Security', 'Web', 'Cloud'], 'Tạo thử thách, chấm điểm tự động và bảng xếp hạng trực tiếp cho các kỳ thi CTF.'],
  ['g-netguard', 'Đánh giá bảo mật thiết bị IoT gia đình', 'paper', 'NC', 'An toàn thông tin', ['Security', 'IoT'], 'Kiểm thử camera, ổ cắm thông minh phổ biến và đề xuất cấu hình an toàn.'],
  ['g-netguard', 'Mạng riêng ảo cho phòng thí nghiệm', 'project', 'NC', 'An toàn thông tin', ['Security', 'Cloud'], 'Cho thành viên truy cập máy chủ lab từ xa, quản lý khóa theo từng người.'],
  ['g-netguard', 'Cảnh báo tên miền mạo danh ngân hàng', 'project', 'NC', 'An toàn thông tin', ['Security', 'Data', 'Machine Learning'], 'Theo dõi tên miền mới đăng ký, chấm điểm độ giống tên ngân hàng để cảnh báo sớm.'],
  ['g-netguard', 'Mã hóa đầu cuối cho nhóm chat đông thành viên', 'paper', 'NC', 'An toàn thông tin', ['Security', 'Mobile'], 'So sánh các giao thức trao đổi khóa cho nhóm lớn về hiệu năng và độ an toàn.'],
  ['g-netguard', 'Tổng hợp cảnh báo an ninh mạng', 'product', 'NC', 'An toàn thông tin', ['Security', 'Data', 'Web'], 'Gom cảnh báo từ nhiều công cụ, gộp sự kiện trùng và xếp hạng mức độ nghiêm trọng.'],
  ['g-pioneers', 'Ứng dụng đi chung xe cho sinh viên', 'product', 'SE', 'Web / Mobile', ['Mobile', 'Cloud'], 'Ghép chuyến đi cùng hướng từ ký túc xá tới trường, chia sẻ chi phí xăng xe.'],
  ['g-pioneers', 'Trao đổi giáo trình cũ trong trường', 'product', 'SE', 'Web / Mobile', ['Web', 'React'], 'Đăng bán, trao đổi giáo trình cũ và hẹn nhận sách tại trường.'],
  ['g-pioneers', 'Nhắc lịch thi và hạn nộp bài', 'product', 'SE', 'Web / Mobile', ['Mobile', 'Web'], 'Đồng bộ lịch học, lịch thi và nhắc hạn nộp bài tập theo từng môn.'],
  ['g-pioneers', 'Điểm danh bằng mã QR đổi liên tục', 'project', 'SE', 'Web / Mobile', ['Web', 'Mobile', 'Security'], 'Mã QR đổi mỗi 10 giây để tránh điểm danh hộ, xuất danh sách ngay sau buổi học.'],
  ['g-pioneers', 'Tìm phòng trọ gần trường có đánh giá thật', 'product', 'IS', 'Web / Mobile', ['Web', 'React', 'Cloud'], 'Sinh viên đánh giá phòng đã ở, lọc theo giá, khoảng cách và tiện ích.'],
  ['g-pioneers', 'Khả năng sử dụng của các nền tảng học trực tuyến', 'paper', 'IS', 'Web / Mobile', ['Web', 'Data'], 'Khảo sát và kiểm thử khả năng sử dụng ba nền tảng học trực tuyến phổ biến.'],
  ['g-pioneers', 'Sổ chi tiêu bằng giọng nói cho sinh viên', 'product', 'SE', 'Web / Mobile', ['Mobile', 'Data'], 'Ghi chi tiêu bằng giọng nói, thống kê theo tuần và gợi ý tiết kiệm.'],
  ['g-pioneers', 'Đặt lịch tư vấn với giảng viên', 'project', 'SE', 'Web / Mobile', ['Web', 'React'], 'Giảng viên mở khung giờ trống, sinh viên đặt lịch và nhận nhắc trước buổi hẹn.'],
  ['g-pioneers', 'Chỉ đường trong khuôn viên trường', 'product', 'SE', 'Web / Mobile', ['Mobile', 'Web'], 'Chỉ đường tới phòng học, phòng lab và văn phòng khoa trong từng tòa nhà.'],
  ['g-pioneers', 'Quản lý mượn trả thiết bị câu lạc bộ', 'project', 'IS', 'Web / Mobile', ['Web', 'Mobile'], 'Theo dõi máy ảnh, micro cho mượn, nhắc hạn trả và ghi nhận hư hỏng.'],
  ['g-askuit', 'Sửa lỗi chính tả văn bản hành chính tiếng Việt', 'project', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Python'], 'Phát hiện lỗi chính tả, dấu câu và gợi ý sửa theo ngữ cảnh văn bản hành chính.'],
  ['g-askuit', 'Thêm dấu tự động cho tiếng Việt không dấu', 'paper', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'PyTorch'], 'Mô hình chuỗi sang chuỗi khôi phục dấu, so sánh với các phương pháp thống kê.'],
  ['g-askuit', 'Hỏi đáp trên sách giáo khoa Tin học phổ thông', 'project', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Học sinh hỏi bằng tiếng Việt, hệ thống trích đoạn sách liên quan làm căn cứ trả lời.'],
  ['g-askuit', 'Phân loại ý kiến khảo sát môn học', 'paper', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Data'], 'Tự động gom ý kiến theo chủ đề: giảng dạy, cơ sở vật chất, tài liệu.'],
  ['g-askuit', 'Chatbot hướng dẫn tân sinh viên', 'product', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Web'], 'Trả lời về thủ tục nhập học, ký túc xá, thẻ sinh viên dựa trên cẩm nang của trường.'],
  ['g-askuit', 'Nhận dạng tên riêng trong tin tức tiếng Việt', 'paper', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'PyTorch'], 'Đánh giá các mô hình ngôn ngữ trên bộ dữ liệu tin tức tự gán nhãn.'],
  ['g-askuit', 'Tạo đề cương ôn tập từ giáo trình', 'project', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Python'], 'Rút ý chính từng chương thành đề cương, gợi ý câu hỏi ôn tập cuối buổi.'],
  ['g-askuit', 'Đo độ dễ đọc của văn bản tiếng Việt', 'paper', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Xây thang đo độ khó văn bản cho học sinh tiểu học dựa trên đặc trưng ngôn ngữ.'],
  ['g-askuit', 'Từ điển thuật ngữ CNTT Anh - Việt', 'product', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Web'], 'Tra thuật ngữ kèm ví dụ ngữ cảnh, gợi ý cách dịch thống nhất cho giáo trình.'],
  ['g-askuit', 'Phát hiện câu hỏi trùng trên diễn đàn hỏi đáp', 'project', 'CS', 'Trí tuệ nhân tạo (AI)', ['NLP', 'Machine Learning'], 'Gợi ý câu hỏi đã có lời giải ngay khi sinh viên đang gõ câu hỏi mới.'],
  ['g-horizon', 'Nhận diện biển báo giao thông Việt Nam', 'project', 'CS', 'Thị giác máy tính', ['Computer Vision', 'PyTorch'], 'Bộ dữ liệu biển báo tự thu thập và mô hình nhận diện chạy thời gian thực.'],
  ['g-horizon', 'Cảnh báo tài xế buồn ngủ qua camera', 'project', 'CS', 'Thị giác máy tính', ['Computer Vision', 'Machine Learning'], 'Theo dõi mắt và tư thế đầu, phát cảnh báo âm thanh khi tài xế có dấu hiệu buồn ngủ.'],
  ['g-horizon', 'Tăng độ phân giải ảnh camera an ninh', 'paper', 'CS', 'Thị giác máy tính', ['Computer Vision', 'PyTorch'], 'So sánh các mô hình siêu phân giải trên ảnh camera giám sát chất lượng thấp.'],
  ['g-horizon', 'Đọc biển số xe máy ở cổng trường', 'product', 'CS', 'Thị giác máy tính', ['Computer Vision', 'Web'], 'Đọc biển số xe máy lúc vào và ra, đối chiếu vé xe để chống lấy nhầm xe.'],
  ['g-horizon', 'Thùng rác tự phân loại bằng camera', 'project', 'CS', 'Thị giác máy tính', ['Computer Vision', 'IoT'], 'Nhận diện nhựa, giấy, kim loại và mở đúng ngăn chứa.'],
  ['g-horizon', 'Đếm động tác tập thể dục qua camera điện thoại', 'product', 'CS', 'Thị giác máy tính', ['Computer Vision', 'Mobile'], 'Đếm số lần hít đất, squat và nhắc khi sai tư thế.'],
  ['g-horizon', 'Phát hiện khói và lửa từ camera ngoài trời', 'paper', 'CS', 'Thị giác máy tính', ['Computer Vision', 'Machine Learning'], 'Phát hiện đám cháy sớm, giảm báo động nhầm do ánh đèn và hoàng hôn.'],
  ['g-horizon', 'Nhận dạng chữ viết tay trên bài thi tự luận', 'project', 'CS', 'Thị giác máy tính', ['Computer Vision', 'PyTorch'], 'Chuyển bài làm viết tay thành văn bản để hỗ trợ chấm và lưu trữ.'],
  ['g-horizon', 'Theo dõi xe qua nhiều camera trong bãi giữ xe', 'paper', 'CS', 'Thị giác máy tính', ['Computer Vision', 'Data'], 'Ghép quỹ đạo xe qua nhiều camera, đối chiếu thời điểm vào và ra.'],
  ['g-horizon', 'Đo kích thước bưu kiện bằng camera chiều sâu', 'product', 'CS', 'Thị giác máy tính', ['Computer Vision', 'IoT'], 'Đo dài, rộng, cao của bưu kiện trong một giây để tính cước vận chuyển.'],
  ['g-k16', 'Sao lưu cấu hình thiết bị mạng tập trung', 'project', 'NC', 'An toàn thông tin', ['Security', 'Cloud'], 'Sao lưu cấu hình switch, router định kỳ và phát hiện thay đổi trái phép.'],
  ['g-k16', 'Hiệu năng Kubernetes trên cụm máy tính cũ', 'paper', 'NC', 'Dữ liệu & Phân tích', ['Cloud', 'Data'], 'Đo hiệu năng triển khai dịch vụ trên máy thanh lý, đề xuất cấu hình phù hợp.'],
  ['g-k16', 'Sao lưu dữ liệu tự động cho phòng lab', 'product', 'NC', 'An toàn thông tin', ['Cloud', 'Security'], 'Sao lưu tăng dần, mã hóa và kiểm tra khôi phục định kỳ cho máy chủ phòng lab.'],
  ['g-k16', 'Phát hiện quét cổng trong mạng nội bộ', 'project', 'NC', 'An toàn thông tin', ['Security', 'Data'], 'Phân tích nhật ký tường lửa để phát hiện máy đang dò quét và cảnh báo quản trị viên.'],
  ['g-k16', 'Bản đồ chất lượng Wi-Fi trong khuôn viên', 'product', 'NC', 'Hệ nhúng & IoT', ['IoT', 'Data', 'Web'], 'Thiết bị đo cường độ sóng ở các tòa nhà, vẽ bản đồ vùng phủ sóng yếu.'],
  ['g-k16', 'Cổng đăng ký phòng ký túc xá trực tuyến', 'project', 'IS', 'Web / Mobile', ['Web', 'Security'], 'Sinh viên chọn phòng, ghép bạn cùng phòng và thanh toán phí ký túc xá trực tuyến.'],
  ['g-k16', 'Phân biệt bot và người thật trong nhật ký máy chủ web', 'paper', 'NC', 'An toàn thông tin', ['Security', 'Machine Learning'], 'Phân biệt truy cập của người thật và bot thu thập dữ liệu dựa trên mẫu hành vi.'],
  ['g-k16', 'Mạng cảm biến LoRa đo mực nước ngập', 'project', 'NC', 'Hệ nhúng & IoT', ['IoT', 'Cloud'], 'Đo mực nước ở các điểm hay ngập quanh trường, cảnh báo đường nên tránh khi mưa.'],
  ['g-k16', 'Mô phỏng thanh toán học phí qua ví điện tử', 'product', 'IS', 'Web / Mobile', ['Web', 'Security', 'Cloud'], 'Mô phỏng quy trình thanh toán học phí qua ví điện tử, đối soát tự động.'],
  ['g-k16', 'Lọc thư rác cho hộp thư chung của khoa', 'project', 'NC', 'An toàn thông tin', ['Security', 'NLP'], 'Lọc thư rác và thư lừa đảo gửi tới hộp thư chung của khoa.'],
]

oldProducts.forEach(([groupId, title, kind, faculty, field, tech, summary], i) => {
  // 23 và 80 nguyên tố cùng nhau: sản phẩm của mỗi nhóm rải đều từ 10/2024 đến 06/2026
  const postedAt = dayAfter('2024-10-07', ((i * 23) % oldProducts.length) * 8)
  const [year, month] = postedAt.split('-').map(Number)
  products.push(
    product(`pr-old-${String(i + 1).padStart(2, '0')}`, groupId, title, {
      kind,
      faculty,
      field,
      tech,
      summary,
      description: [summary, OLD_STORY[kind]],
      highlights: OLD_HIGHLIGHTS[kind],
      metrics: [],
      authorIds: groups.find((g) => g.id === groupId)!.members.map((m) => m.studentId),
      collaboration: kind === 'project' ? OLD_PROJECT_FORMS[i % 3] : kind === 'paper' ? 'Nghiên cứu khoa học' : 'Đồ án môn học',
      timeline: `Tháng ${Math.max(1, month - 4)} - tháng ${month}/${year}`,
      postedAt,
      views: 40 + ((i * 131) % 1500),
      review: approved(postedAt),
    }),
  )
})

// Kết nối đã hoàn thành của 5 doanh nghiệp chưa có (trang chủ: đủ 7 doanh nghiệp đối tác và 7 dự án tiêu biểu). Mỗi kết
// nối kèm một bài toán cũ của doanh nghiệp; nhóm gửi qua trưởng nhóm, doanh nghiệp chấm 5 sao.
// prettier-ignore
const doneConnections = [
  { id: 'cn-done-tma', problemId: 'p-tma-qr-stock', companyId: 'c-tma', title: 'Số hóa quy trình kiểm kê kho bằng mã QR', field: 'Web / Mobile', skills: ['Mobile', 'Cloud'], summary: 'Thay phiếu kiểm kê giấy bằng ứng dụng quét mã QR, đồng bộ tồn kho về hệ thống trung tâm.', groupId: 'g-pioneers', leader: 's-huy', postedAt: '2025-11-24', startedAt: '2026-01-05', weeks: 10, deliverable: 'Ứng dụng kiểm kê kho bằng mã QR, bản 1.0', result: 'Nhóm số hóa quy trình kiểm kê bằng mã QR, bàn giao kèm tài liệu vận hành cho đội kho.', comment: 'Nhóm bám sát quy trình thực tế của kho, bàn giao đúng hạn và hướng dẫn đội kho rất kỹ.' },
  { id: 'cn-done-kms', problemId: 'p-kms-testcase', companyId: 'c-kms', title: 'Sinh kịch bản kiểm thử tự động từ user story', field: 'Trí tuệ nhân tạo (AI)', skills: ['NLP', 'Python'], summary: 'Đọc user story và tiêu chí chấp nhận để đề xuất test case kèm dữ liệu kiểm thử biên.', groupId: 'g-k16', leader: 's-duy', postedAt: '2026-02-02', startedAt: '2026-03-02', weeks: 6, deliverable: 'Công cụ sinh test case từ user story', result: 'Công cụ đọc user story và đề xuất test case, rút ngắn thời gian chuẩn bị kiểm thử hồi quy.', comment: 'Các bạn viết kiểm thử tự động rất kỹ, tài liệu bàn giao rõ ràng.' },
  { id: 'cn-done-vng', problemId: 'p-vng-server-load', companyId: 'c-vng', title: 'Dự báo tải máy chủ game theo giờ', field: 'Dữ liệu & Phân tích', skills: ['Data', 'Machine Learning'], summary: 'Dự báo số người chơi đồng thời theo giờ để chủ động tăng giảm máy chủ trước giờ cao điểm.', groupId: 'g-data', leader: 's-van', postedAt: '2025-12-15', startedAt: '2026-01-19', weeks: 9, deliverable: 'Mô hình dự báo tải máy chủ theo giờ', result: 'Mô hình chuỗi thời gian giúp đội vận hành chủ động tăng giảm tài nguyên trước giờ cao điểm.', comment: 'Mô hình chạy ổn định trên dữ liệu thật, hai thành viên đã nhận lời mời thực tập.' },
  { id: 'cn-done-zalo', problemId: 'p-zalo-support', companyId: 'c-zalo', title: 'Trợ lý gợi ý câu trả lời cho nhân viên hỗ trợ khách hàng', field: 'Trí tuệ nhân tạo (AI)', skills: ['NLP', 'Machine Learning'], summary: 'Gợi ý câu trả lời tiếng Việt cho nhân viên hỗ trợ dựa trên lịch sử hội thoại và tài liệu sản phẩm.', groupId: 'g-askuit', leader: 's-binh', postedAt: '2026-01-12', startedAt: '2026-02-09', weeks: 11, deliverable: 'Trợ lý gợi ý câu trả lời, bản thử nghiệm', result: 'Trợ lý gợi ý câu trả lời tiếng Việt, rút ngắn thời gian phản hồi của trung tâm hỗ trợ khách hàng.', comment: 'Nền tảng thuật toán chắc, làm quen công cụ mới nhanh và không ngại thử nhiều hướng.' },
  { id: 'cn-done-technova', problemId: 'p-technova-handwriting', companyId: 'c-technova', title: 'Nhận dạng chữ viết tay trên phiếu khảo sát giấy', field: 'Thị giác máy tính', skills: ['Computer Vision', 'PyTorch'], summary: 'Chuyển phiếu khảo sát viết tay thành dữ liệu có cấu trúc, đánh dấu ô khó đọc để người kiểm tra lại.', groupId: 'g-horizon', leader: 's-tunganh', postedAt: '2026-02-16', startedAt: '2026-03-16', weeks: 8, deliverable: 'Mô hình nhận dạng chữ viết tay trên phiếu khảo sát', result: 'Mô hình chuyển phiếu viết tay thành dữ liệu, giảm phần lớn thời gian nhập liệu thủ công.', comment: 'Nhóm báo cáo tiến độ đều đặn theo từng mốc, chủ động đề xuất cải tiến.' },
]

doneConnections.forEach((d) => {
  problems.push(
    problem(d.problemId, d.companyId, d.title, {
      summary: d.summary,
      description: [d.summary, 'Doanh nghiệp cung cấp dữ liệu thật đã ẩn danh và một kỹ sư theo dõi tiến độ hằng tuần.'],
      field: d.field,
      skills: d.skills,
      tags: d.skills,
      postedAt: d.postedAt,
      deadline: dayAfter(d.postedAt, 60),
      views: 900 + d.weeks * 37,
      review: approved(d.postedAt),
    }),
  )
  connections.push(
    connection(d.id, {
      title: d.title,
      problemId: d.problemId,
      companyId: d.companyId,
      student: { groupId: d.groupId },
      createdBy: d.leader,
      context: d.summary,
      proposal: `Nhóm đề xuất làm bản thử nghiệm trong ${d.weeks} tuần, báo cáo theo 4 mốc tiến độ 25%, 50%, 75% và 100%.`,
      resources: ['Dữ liệu mẫu đã ẩn danh của doanh nghiệp', 'Một kỹ sư hướng dẫn họp cùng nhóm mỗi tuần'],
      attachment: undefined,
      status: 'completed',
      stage: 3,
      progress: 100,
      createdAt: d.startedAt,
      updatedAt: dayAfter(d.startedAt, d.weeks * 7),
      completion: { rating: 5, deliverable: d.deliverable, result: d.result, comment: d.comment },
    }),
  )
})

// Tên kết nối = tên bài toán / sản phẩm mà kết nối trỏ tới, như lớp nối ở chế độ Supabase. Trước đây vài kết nối mẫu mang
// tên khác bài của nó (vd "Dashboard theo dõi chỉ số người dùng game" trỏ tới bài toán quản lý dự án Agile)
for (const c of connections) {
  const post = c.problemId ? problems.find((p) => p.id === c.problemId) : products.find((p) => p.id === c.productId)
  if (post) c.title = post.title
}
