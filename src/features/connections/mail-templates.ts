import type { Company, Group, Student } from '@/types'

/**
 * Nội dung mặc định của các popup kết nối kèm email (yêu cầu 10/12/2026: UC1, UC2, UC3). Người dùng sửa được trước
 * khi gửi; hệ thống tự thêm cuối email: tên bài toán, thông tin liên hệ (UC2), đường dẫn mở UIT Connect.
 */

const lines = (...parts: (string | false | null | undefined)[]) => parts.filter((p) => p !== false && p != null).join('\n')

/** UC1: sinh viên / trưởng nhóm gửi yêu cầu kết nối tới bài toán */
export function requestMailTemplate(o: { company: string; problem: string; sender: string; group?: string }) {
  const we = o.group ? 'Nhóm' : 'Em'
  return lines(
    `Kính gửi ${o.company},`,
    '',
    `${o.group ? `Em là ${o.sender}, trưởng nhóm ${o.group}` : `Em là ${o.sender}`}, sinh viên UIT. ${we} rất quan tâm tới bài toán “${o.problem}” và mong muốn được cùng quý doanh nghiệp giải quyết bài toán này.`,
    '',
    `${we} xin gửi kèm hồ sơ proposal và mô tả ý tưởng triển khai trên UIT Connect. Rất mong nhận được phản hồi của quý doanh nghiệp.`,
    '',
    'Trân trọng,',
    o.group ? `${o.sender}, đại diện nhóm ${o.group}` : o.sender,
  )
}

/** UC2: doanh nghiệp mời nhóm / sinh viên sở hữu sản phẩm kết nối một bài toán */
export function inviteMailTemplate(o: { company: string; signer: string; product: string; problem: string; group?: string; student?: string }) {
  const you = o.group ? 'nhóm' : 'bạn'
  return lines(
    o.group ? `Chào nhóm ${o.group},` : `Chào ${o.student ?? 'bạn'},`,
    '',
    `${o.company} đã xem sản phẩm “${o.product}” trên UIT Connect và rất ấn tượng với kết quả của ${you}. Chúng tôi trân trọng mời ${you} cùng tham gia giải quyết bài toán “${o.problem}” của doanh nghiệp.`,
    '',
    `Mời ${you} xem chi tiết bài toán và phản hồi lời mời trên UIT Connect. Nếu cần trao đổi thêm, ${you} có thể liên hệ với chúng tôi theo thông tin bên dưới.`,
    '',
    'Trân trọng,',
    o.signer,
  )
}

/** UC3: thông tin nhóm (hoặc sinh viên) gửi kèm khi đồng ý lời mời */
export function teamInfoTemplate(o: { group?: Group | null; members: { student?: Student | null; leader: boolean }[]; product?: string }) {
  if (o.group) {
    return lines(
      `Nhóm: ${o.group.name}${o.group.type ? ` (${o.group.type})` : ''}`,
      `Thành viên (${o.members.length}):`,
      ...o.members.map(
        (m) =>
          `- ${m.student?.name ?? 'Thành viên'}${m.leader ? ' (Trưởng nhóm)' : ''}${m.student?.faculty ? ` – ${m.student.faculty}` : ''}`,
      ),
      o.product && `Sản phẩm liên quan: ${o.product}`,
      'Kinh nghiệm / thế mạnh của nhóm: ',
    )
  }
  const s = o.members[0]?.student
  return lines(
    `Sinh viên: ${s?.name ?? ''}`,
    s?.faculty && `Khoa / chuyên ngành: ${s.faculty}${s.cohort ? ` – ${s.cohort}` : ''}`,
    o.product && `Sản phẩm liên quan: ${o.product}`,
    'Kinh nghiệm / thế mạnh: ',
  )
}

/** UC3: email đồng ý, kèm thông tin liên hệ của trưởng nhóm (sinh viên) và cam kết liên hệ */
export function acceptMailTemplate(o: { company: string; problem: string; me?: Student | null; group?: string }) {
  const we = o.group ? 'Nhóm' : 'Em'
  return lines(
    `Kính gửi ${o.company},`,
    '',
    `${o.group ? `Nhóm ${o.group}` : 'Em'} xin cảm ơn lời mời của quý doanh nghiệp và đồng ý tham gia giải quyết bài toán “${o.problem}”.`,
    '',
    o.group ? 'Thông tin liên hệ của trưởng nhóm:' : 'Thông tin liên hệ của em:',
    `- Họ tên: ${o.me?.name ?? ''}`,
    `- Email: ${o.me?.email ?? ''}`,
    `- Điện thoại: ${o.me?.phone ?? ''}`,
    '',
    `${we} cam kết sẽ chủ động liên hệ với quý doanh nghiệp trong vòng 3 ngày làm việc để thống nhất kế hoạch triển khai.`,
    '',
    'Trân trọng,',
    o.me?.name ?? '',
  )
}

/** UC3: email từ chối lời mời */
export function rejectMailTemplate(o: { company: string; problem: string; me?: Student | null; group?: string }) {
  const we = o.group ? 'nhóm' : 'em'
  return lines(
    `Kính gửi ${o.company},`,
    '',
    `${o.group ? `Nhóm ${o.group}` : 'Em'} xin cảm ơn quý doanh nghiệp đã quan tâm và gửi lời mời kết nối bài toán “${o.problem}”. Rất tiếc hiện tại ${we} chưa thể tham gia.`,
    '',
    `Mong có dịp được hợp tác cùng quý doanh nghiệp trong thời gian tới.`,
    '',
    'Trân trọng,',
    o.me?.name ?? '',
  )
}

/** UC2: thông tin liên hệ của doanh nghiệp hiện trong popup (để kiểm tra) và gửi kèm cuối email */
export function companyContactLines(c: Company | null | undefined) {
  if (!c) return []
  const rep = c.representative
  return [
    c.email && `Email: ${c.email}`,
    c.phone && `Điện thoại: ${c.phone}`,
    c.website && `Website: ${c.website}`,
    rep?.name && `Người đại diện: ${[rep.name, rep.email, rep.phone].filter(Boolean).join(' · ')}`,
  ].filter((l): l is string => !!l)
}
