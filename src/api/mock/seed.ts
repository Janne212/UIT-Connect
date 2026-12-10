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
  foreign: ['Tiếng Anh — IELTS 7.0'],
}

const baseExperiences = [
  {
    period: '06/2026 – 09/2026',
    title: 'Thực tập sinh Dữ liệu',
    organization: 'Viettel',
    description:
      'Xây dựng pipeline làm sạch dữ liệu giao dịch và dashboard theo dõi chất lượng dữ liệu hằng ngày.',
  },
  {
    period: '09/2025 – NAY',
    title: 'Thành viên CLB Nghiên cứu Khoa học',
    organization: 'Trường Đại học Công nghệ Thông tin',
    description: 'Tổ chức seminar hằng tháng về học máy, hướng dẫn sinh viên năm nhất làm đồ án đầu tiên.',
  },
  {
    period: '03/2025 – 11/2025',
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
    portfolio: 'lebaoc.dev',
    github: 'github.com/lebaoc-uit',
    bio: [
      'Mình là sinh viên năm 3 ngành Khoa học Máy tính, định hướng nghiên cứu hệ gợi ý và mô hình ngôn ngữ chạy trên thiết bị biên.',
      'Mình mong muốn tham gia các bài toán thực tế của doanh nghiệp để áp dụng kiến thức học máy vào sản phẩm có người dùng thật.',
    ],
    skills: baseSkills,
    experiences: baseExperiences,
    achievements: baseAchievements,
  }),
  student('s-van', 'Nguyễn Thị Vân', {
    faculty: 'Kỹ thuật Phần mềm',
    cohort: 'K2023',
    achievements: baseAchievements.slice(0, 2),
  }),
  student('s-huy', 'Trần Gia Huy', { faculty: 'Hệ thống Thông tin', cohort: 'K2024' }),
  student('s-minhanh', 'Lê Minh Anh', { faculty: 'Khoa học Máy tính', cohort: 'K2024' }),
  student('s-duy', 'Phạm Đức Duy', { faculty: 'An toàn Thông tin', cohort: 'K2023' }),
  student('s-an', 'Nguyễn Văn An', { faculty: 'Khoa học Máy tính', cohort: 'K2022' }),
  student('s-binh', 'Lê Thị Bình', { faculty: 'Khoa học Máy tính', cohort: 'K2023' }),
  student('s-minhc', 'Trần Minh C', { faculty: 'Khoa học Máy tính', cohort: 'K2023' }),
  student('s-mai', 'Đặng Thị Mai', { faculty: 'Kỹ thuật Phần mềm', cohort: 'K2024' }),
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
      website: 'www.fpt.edu.com',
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
    description: 'Nhóm nghiên cứu phát triển mô hình RAG & Đồ thị tri thức cho giáo dục phổ thông.',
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

function problem(id: string, companyId: string, title: string, extra: Partial<Problem> = {}): Problem {
  return {
    id,
    companyId,
    title,
    summary: 'Nghiên cứu và thử nghiệm mô hình gợi ý lai cho sàn thương mại điện tử nội địa.',
    description: [
      'Hệ thống gợi ý hiện tại của chúng tôi dựa hoàn toàn trên lịch sử mua hàng, dẫn đến hiện tượng gợi ý lặp lại và không xử lý tốt người dùng mới. Tỷ lệ nhấp vào khối gợi ý đang thấp hơn mức kỳ vọng của đội sản phẩm.',
      'Chúng tôi mong muốn một nhóm sinh viên nghiên cứu, đề xuất và thử nghiệm phương pháp hướng dẫn cận lai kết hợp lọc cộng tác và đặc trưng nội dung, sau đó đánh giá trên tập dữ liệu ẩn danh mà công ty cung cấp.',
    ],
    requirements: [
      'Nắm vững Python và một thư viện học máy (PyTorch hoặc TensorFlow)',
      'Hiểu các độ đo đánh giá hệ gợi ý: Recall@K, NDCG, Coverage',
      'Biết xử lý dữ liệu lớn với SQL hoặc Spark là một lợi thế',
      'Nhóm từ 3 đến 5 thành viên, cam kết 10 tuần',
    ],
    expectedResults: [
      'Báo cáo so sánh các hướng tiếp cận kèm số liệu thực nghiệm',
      'Mã nguồn tái lập được và tài liệu hướng dẫn chạy',
      'Buổi trình bày kết quả với đội sản phẩm',
    ],
    benefits: defaultBenefits,
    field: 'Trí tuệ nhân tạo',
    skills: ['Machine Learning', 'Python'],
    tags: ['Machine Learning', 'Python', 'RecSys', 'PyTorch'],
    collaboration: 'Hợp tác nghiên cứu, có hỗ trợ kinh phí',
    deadline: '2027-01-19',
    teamSize: '3 – 5 sinh viên',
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

function product(id: string, groupId: string, title: string, extra: Partial<Product> = {}): Product {
  return {
    id,
    kind: 'project',
    faculty: 'FIT',
    title,
    summary: 'Chatbot trả lời câu hỏi về quy chế dựa trên văn bản chính thức của trường.',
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
    field: 'Trí tuệ nhân tạo',
    tech: ['NLP', 'Web', 'RAG', 'LangChain'],
    groupId,
    authorIds: [],
    githubUrl: 'https://github.com/uit-connect/demo',
    demoUrl: 'https://youtube.com',
    collaboration: 'Project tốt nghiệp',
    timeline: 'Tháng 3 – tháng 9/2026',
    teamSize: '3 – 5 sinh viên',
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
    kind: 'project',
    faculty: 'FIT',
    authorIds: ['s-binh', 's-minhc'],
    postedAt: '2026-09-27',
  }),
  product('pr-recsys', 'g-nesttech', 'Hệ gợi ý lai cho sàn thương mại điện tử', {
    kind: 'paper',
    faculty: 'CS',
    summary: 'Kết hợp lọc cộng tác và đặc trưng nội dung, được doanh nghiệp tiếp nhận thử nghiệm.',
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
  product('pr-edubot', 'g-edubot', 'EduBot – Trợ lý ảo AI gia sư cá nhân hóa tích hợp Graph RAG', {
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

const gnnContext =
  'FPT Software AI Lab đang giải quyết bài toán phát hiện giao dịch đáng ngờ trong mạng lưới ví điện tử quy mô 15 triệu người dùng. Nhóm sinh viên UIT đề xuất giải pháp ứng dụng mô hình Heterogeneous Temporal Graph Neural Networks (HT-GNN) nhằm phân tích các vòng lặp giao dịch rửa tiền vi mô với độ trễ suy luận dưới 85ms.'

function connection(id: string, extra: Partial<Connection> & Pick<Connection, 'title'>): Connection {
  return {
    id,
    target: 'problem',
    companyId: 'c-fpt',
    student: { groupId: 'g-nesttech' },
    initiator: 'student',
    createdBy: 's-hoai',
    context: gnnContext,
    proposal: gnnContext,
    resources: [
      'Cấp tài khoản Cloud cụm **02 GPU NVIDIA A100 (80GB VRAM)**.',
      'Kinh phí tài trợ nghiên cứu: **50.000.000 VNĐ** (Giải ngân theo 3 mốc).',
    ],
    attachment: { name: 'De_cuong_GNN_FinFraud_v2.pdf', size: '3.8 MB' },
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
    title: 'Dự án R&D: Chuẩn hóa hệ thống truyền dẫn dữ liệu y tế chuẩn FHIR/HL7',
    problemId: 'p-agile',
    student: { groupId: 'g-k16' },
    createdBy: 's-duy',
    status: 'completed',
    stage: 3,
    progress: 100,
    createdAt: '2026-06-10',
    updatedAt: '2026-10-12',
    completion: {
      rating: 5,
      deliverable: 'Bộ chuyển đổi dữ liệu FHIR phiên bản 1.0',
      result: 'Chuẩn hóa 12 loại bản ghi, bàn giao mã nguồn và tài liệu triển khai.',
      comment: 'Nhóm làm việc chủ động, báo cáo tiến độ đều đặn.',
    },
  }),
  connection('cn-gnn-poc', {
    title: 'Dự án PoC: Xây dựng hệ thống phát hiện gian lận giao dịch TMĐT dựa trên GNN',
    problemId: 'p-recsys',
    student: { groupId: 'g-nesttech' },
    status: 'in_progress',
    stage: 2,
    progress: 50,
    createdAt: '2026-09-15',
    updatedAt: '2026-11-20',
  }),
  connection('cn-gnn-wallet', {
    title: 'Hệ thống phát hiện gian lận ví điện tử thời gian thực dựa trên Graph Neural Networks',
    problemId: 'p-cs-chatbot',
    student: { groupId: 'g-fintech' },
    createdBy: 's-van',
    status: 'in_progress',
    stage: 1,
    progress: 0,
    createdAt: '2026-10-29',
    updatedAt: '2026-10-29',
  }),
  connection('cn-edge-llm', {
    title: 'Tối ưu hóa mô hình LLM suy luận thời gian thực trên thiết bị di động biên (Edge LLM)',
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
    title: 'EduBot – Trợ lý ảo AI gia sư cá nhân hóa tích hợp công nghệ Graph RAG',
    problemId: 'p-lms',
    student: { studentId: 's-tunganh' },
    createdBy: 's-tunganh',
    status: 'pending',
    createdAt: '2026-11-20',
    updatedAt: '2026-11-20',
  }),
  connection('cn-chip', {
    title: 'Nghiên cứu thị giác máy tính kiểm định lỗi bề mặt vi mạch bán dẫn',
    problemId: 'p-rpa',
    student: { groupId: 'g-k16' },
    createdBy: 's-duy',
    status: 'pending',
    createdAt: '2026-11-25',
    updatedAt: '2026-11-25',
  }),
  connection('cn-recsys-hoai', {
    title: 'Hệ gợi ý lai cho bài toán gợi ý sản phẩm sàn TMĐT nội địa',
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
    title: 'Phiên đăng nhập đã hết hạn',
    body: 'Bạn được đăng xuất tự động sau 30 phút không thao tác.',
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
    'Trí tuệ nhân tạo',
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
    'Trí tuệ nhân tạo',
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
  ['p-legal-qa', 'c-technova', 'Hỏi đáp văn bản pháp luật bằng mô hình ngôn ngữ', 'Trí tuệ nhân tạo', ['NLP', 'Python'], ['RAG', 'LLM'], 'Trả lời câu hỏi về luật lao động, trích dẫn đúng điều khoản trong văn bản gốc.'],
  ['p-energy-forecast', 'c-tma', 'Dự báo điện năng tiêu thụ của tòa nhà văn phòng', 'Dữ liệu & Phân tích', ['Data', 'Machine Learning'], ['TimeSeries'], 'Dự báo tải điện theo giờ để điều chỉnh điều hòa, giảm chi phí vận hành.'],
  ['p-phishing', 'c-mbb', 'Phát hiện email lừa đảo nhắm vào nhân viên', 'An toàn thông tin', ['Security', 'NLP'], ['Phishing'], 'Phân loại email nghi lừa đảo, giải thích dấu hiệu để nhân viên tự nhận biết.'],
  ['p-booking', 'c-kms', 'Ứng dụng đặt phòng họp và chỗ ngồi linh hoạt', 'Web / Mobile', ['Web', 'Mobile', 'React'], ['Flutter'], 'Đặt phòng họp, chỗ ngồi theo ngày, check-in bằng mã QR và thống kê mức sử dụng.'],
  ['p-cold-chain', 'c-tma', 'Giám sát nhiệt độ chuỗi cung ứng lạnh', 'Hệ nhúng & IoT', ['IoT', 'Cloud'], ['LoRa', 'MQTT'], 'Thiết bị đo nhiệt độ thùng hàng, cảnh báo khi vượt ngưỡng trong lúc vận chuyển.'],
  ['p-sign', 'c-zalo', 'Nhận dạng ngôn ngữ ký hiệu tiếng Việt', 'Thị giác máy tính', ['Computer Vision', 'Machine Learning'], ['Pose'], 'Chuyển cử chỉ tay trong video thành văn bản để hỗ trợ người khiếm thính.'],
  ['p-review-sentiment', 'c-vng', 'Phân tích cảm xúc đánh giá ứng dụng', 'Dữ liệu & Phân tích', ['NLP', 'Data'], ['Sentiment'], 'Gom nhóm phản hồi người chơi theo chủ đề và mức độ hài lòng để ưu tiên sửa lỗi.'],
  ['p-api-gateway', 'c-kms', 'Giám sát và giới hạn truy cập API nội bộ', 'An toàn thông tin', ['Security', 'Cloud'], ['RateLimit'], 'Cổng API ghi nhật ký, phát hiện truy cập bất thường và giới hạn theo người dùng.'],
  ['p-ocr-id', 'c-mbb', 'Đọc thông tin căn cước công dân từ ảnh chụp', 'Thị giác máy tính', ['Computer Vision', 'Python'], ['OCR', 'eKYC'], 'Trích xuất họ tên, số định danh từ ảnh chụp giấy tờ, kiểm tra ảnh bị chỉnh sửa.'],
  ['p-tutor', 'c-technova', 'Trợ lý học lập trình cho sinh viên năm nhất', 'Trí tuệ nhân tạo', ['NLP', 'Web'], ['LLM', 'Education'], 'Gợi ý từng bước khi sinh viên bí bài tập, không đưa thẳng lời giải.'],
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
  ['pr-quiz-gen', 'g-edubot', 'Sinh câu hỏi trắc nghiệm từ giáo trình', 'paper', 'CS', 'Trí tuệ nhân tạo', ['NLP', 'Machine Learning'], 'Tạo câu hỏi và phương án nhiễu từ tài liệu học, đánh giá độ khó tự động.', ['s-van', 's-minhc']],
  ['pr-credit', 'g-fintech', 'Chấm điểm tín dụng cho người chưa có lịch sử vay', 'paper', 'IS', 'Dữ liệu & Phân tích', ['Machine Learning', 'Data'], 'Dùng dữ liệu thay thế để ước lượng rủi ro, so sánh với mô hình chấm điểm truyền thống.', ['s-van', 's-tung']],
  ['pr-wallet-sec', 'g-fintech', 'Kiểm thử bảo mật ví điện tử mã nguồn mở', 'project', 'NC', 'An toàn thông tin', ['Security', 'Mobile'], 'Rà soát lỗ hổng xác thực và lưu trữ khóa trên ứng dụng ví, đề xuất bản vá.', ['s-van', 's-hoai']],
  ['pr-club', 'g-pioneers', 'Cổng quản lý câu lạc bộ sinh viên', 'product', 'IS', 'Web / Mobile', ['Web', 'React'], 'Quản lý thành viên, sự kiện, điểm rèn luyện và thông báo cho các câu lạc bộ.', ['s-huy', 's-mai']],
  ['pr-air', 'g-pioneers', 'Trạm đo chất lượng không khí giá rẻ', 'project', 'CE', 'Hệ nhúng & IoT', ['IoT', 'Cloud'], 'Đo bụi mịn, CO2 bằng cảm biến giá rẻ, hiển thị bản đồ chất lượng không khí khuôn viên.', ['s-huy']],
  ['pr-summarize', 'g-askuit', 'Tóm tắt bài giảng từ video lớp học', 'project', 'CS', 'Trí tuệ nhân tạo', ['NLP', 'Python'], 'Chuyển giọng giảng viên thành văn bản và tóm tắt ý chính theo từng chương.', ['s-binh', 's-minhc']],
  ['pr-faq-bot', 'g-askuit', 'Chatbot hỏi đáp thủ tục phòng đào tạo', 'product', 'CS', 'Trí tuệ nhân tạo', ['NLP', 'Web'], 'Trả lời câu hỏi về đăng ký học phần, học phí, kèm đường dẫn biểu mẫu chính thức.', ['s-binh']],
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
  ['p-fpt-doc', 'Tóm tắt tài liệu kỹ thuật bằng mô hình ngôn ngữ', 'Trí tuệ nhân tạo'],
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
