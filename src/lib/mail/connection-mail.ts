import 'server-only';
import type { DB } from '@/lib/db';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ConnectionMailDelivery } from '@/types';
import { mailConfigured, sendMail, type OutgoingMail } from './mailer';

// C-06: gửi email của các thao tác kết nối (UC1 yêu cầu, UC2 lời mời, UC3 đồng ý / từ chối).
// Quyền: danh sách email đọc bằng client MANG PHIÊN người dùng (RLS: chỉ các bên của kết nối) và chỉ lấy email do
// chính người đó tạo. Secret key (src/lib/supabase/admin.ts) chỉ dùng cho đúng các email đó: tra địa chỉ email người
// nhận (auth.users, cột liên hệ: người dùng không đọc được) và ghi trạng thái gửi (client không có quyền UPDATE).
// Không trả địa chỉ email về trình duyệt (L-30). Hàm không ném lỗi: thao tác chính (tạo / phản hồi kết nối) đã xong.

const MAX_ATTEMPTS = 5;

type MailRow = { id: string; kind: 'request' | 'accept' | 'reject'; body: string; recipient_ids: string[]; attempts: number };
type Person = { id: string; name: string; email: string | null; phone: string | null; side: 'company' | 'student' };
type Context = {
  connection: {
    id: string; direction: 'team_to_company' | 'company_to_team'; problem_id: string | null; item_id: string | null;
    team_info: string | null;
  };
  problemTitle: string | null;
  itemTitle: string | null;
  teamName: string | null;
  company: {
    name: string; owner_id: string; contact_email: string | null; phone: string | null; website: string | null;
    representative_name: string | null; representative_email: string | null; representative_phone: string | null;
  } | null;
  people: Map<string, Person>;
};

export async function deliverConnectionMails(db: DB, userId: string, connectionId: string): Promise<ConnectionMailDelivery> {
  try {
    const { data: mails, error } = await db.from('ConnectionMail')
      .select('id, kind, body, recipient_ids, attempts')
      .eq('connection_id', connectionId).eq('sender_id', userId)
      .in('status', ['pending', 'failed']).lt('attempts', MAX_ATTEMPTS)
      .order('created_at');
    if (error) throw error;
    if (!mails?.length) return 'none';
    if (!mailConfigured() || !process.env.SUPABASE_SECRET_KEY) return 'queued';

    const admin = createAdminClient();
    const ctx = await loadContext(admin, connectionId, [userId, ...mails.flatMap((m) => m.recipient_ids)]);
    let failed = false;
    for (const m of mails as MailRow[]) {
      // giữ chỗ trước khi gửi: hai lần gọi cùng lúc không gửi trùng một email
      const { data: claimed } = await admin.from('ConnectionMail').update({ attempts: m.attempts + 1 })
        .eq('id', m.id).eq('attempts', m.attempts).in('status', ['pending', 'failed']).select('id');
      if (!claimed?.length) continue;
      try {
        await sendMail(compose(ctx, m, userId));
        await admin.from('ConnectionMail').update({ status: 'sent', sent_at: new Date().toISOString(), error: null }).eq('id', m.id);
      } catch (e) {
        failed = true;
        console.error('[connection mail]', m.id, e);
        const message = e instanceof Error ? e.message : String(e);
        await admin.from('ConnectionMail').update({ status: 'failed', error: message.slice(0, 500) }).eq('id', m.id);
      }
    }
    return failed ? 'failed' : 'sent';
  } catch (e) {
    console.error('[connection mail]', connectionId, e);
    return 'failed';
  }
}

async function loadContext(admin: ReturnType<typeof createAdminClient>, connectionId: string, profileIds: string[]): Promise<Context> {
  const { data: connection, error } = await admin.from('ConnectionRequest')
    .select('id, direction, problem_id, item_id, team_id, company_id, team_info').eq('id', connectionId).single();
  if (error) throw error;
  const postIds = [connection.problem_id, connection.item_id].filter((x): x is string => !!x);
  const ids = [...new Set(profileIds)];
  const [posts, company, team, profiles] = await Promise.all([
    postIds.length ? admin.from('Post').select('id, title').in('id', postIds) : null,
    admin.from('Company').select(
      'name, owner_id, contact_email, phone, website, representative_name, representative_email, representative_phone',
    ).eq('id', connection.company_id).maybeSingle(),
    connection.team_id ? admin.from('StudentTeam').select('name').eq('id', connection.team_id).maybeSingle() : null,
    admin.from('Profile').select('id, full_name, contact_email, phone').in('id', ids),
  ]);
  for (const r of [posts, company, team, profiles]) if (r?.error) throw r.error;
  const title = (id: string | null) => posts?.data?.find((p) => p.id === id)?.title ?? null;
  const c = company.data ?? null;

  const people = new Map<string, Person>();
  for (const p of profiles.data ?? []) {
    const isCompany = !!c && p.id === c.owner_id;
    people.set(p.id, {
      id: p.id,
      name: isCompany ? c.name : p.full_name,
      // doanh nghiệp: email liên hệ của hồ sơ doanh nghiệp trước; sinh viên: email liên hệ của hồ sơ
      email: (isCompany ? c.contact_email : null) ?? p.contact_email,
      phone: (isCompany ? c.phone : null) ?? p.phone,
      side: isCompany ? 'company' : 'student',
    });
  }
  // chưa có email liên hệ -> email đăng nhập
  await Promise.all([...people.values()].filter((p) => !p.email).map(async (p) => {
    const { data } = await admin.auth.admin.getUserById(p.id);
    p.email = data.user?.email ?? null;
  }));

  return {
    connection,
    problemTitle: title(connection.problem_id),
    itemTitle: title(connection.item_id),
    teamName: team?.data?.name ?? null,
    company: c,
    people,
  };
}

const site = () => (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');
const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const htmlText = (s: string) => escapeHtml(s).replace(/\r?\n/g, '<br>');

function compose(ctx: Context, m: MailRow, senderId: string): OutgoingMail {
  const c = ctx.connection;
  const sender = ctx.people.get(senderId);
  const senderSide = sender?.side ?? 'student';
  const recipients = m.recipient_ids.map((id) => ctx.people.get(id)).filter((p): p is Person => !!p);
  const to = recipients.filter((p) => p.side !== senderSide).map((p) => p.email).filter((e): e is string => !!e);
  const bcc = recipients.filter((p) => p.side === senderSide).map((p) => p.email).filter((e): e is string => !!e);
  if (!to.length) throw new Error('Không tìm thấy địa chỉ email của người nhận');

  const title = ctx.problemTitle ?? ctx.itemTitle ?? 'Kết nối';
  const companyName = ctx.company?.name ?? 'Doanh nghiệp';
  const studentParty = ctx.teamName ? `Nhóm ${ctx.teamName}` : senderSide === 'student' ? (sender?.name ?? 'Sinh viên') : 'Sinh viên';
  const senderParty = senderSide === 'company' ? companyName : studentParty;
  const subject = {
    request: c.direction === 'company_to_team'
      ? `${companyName} mời kết nối bài toán “${title}”`
      : `${studentParty} gửi yêu cầu kết nối bài toán “${title}”`,
    accept: `${senderParty} đồng ý kết nối “${title}”`,
    reject: `${senderParty} từ chối kết nối “${title}”`,
  }[m.kind];

  const details: string[] = [];
  if (ctx.problemTitle) details.push(`Bài toán: ${ctx.problemTitle}`);
  if (ctx.itemTitle && c.direction === 'company_to_team') details.push(`Sản phẩm: ${ctx.itemTitle}`);
  if (senderSide === 'student' && sender) {
    details.push(`Người gửi: ${[sender.name, ctx.teamName ? `trưởng nhóm ${ctx.teamName}` : null].filter(Boolean).join(', ')}`);
    const contact = [sender.email, sender.phone].filter(Boolean).join(' · ');
    if (contact) details.push(`Liên hệ: ${contact}`);
  }
  if (m.kind === 'accept' && c.team_info) details.push('', 'Thông tin nhóm:', c.team_info);
  if (senderSide === 'company' && ctx.company) {
    // UC2: thông tin liên hệ của doanh nghiệp gửi kèm để sinh viên liên hệ thêm
    const co = ctx.company;
    details.push('', 'Thông tin liên hệ của doanh nghiệp:', co.name);
    if (co.contact_email) details.push(`Email: ${co.contact_email}`);
    if (co.phone) details.push(`Điện thoại: ${co.phone}`);
    if (co.website) details.push(`Website: ${co.website}`);
    if (co.representative_name) {
      details.push(`Người đại diện: ${[co.representative_name, co.representative_email, co.representative_phone].filter(Boolean).join(' · ')}`);
    }
  }

  // UC3: lời mời của doanh nghiệp mở thẳng trang bài toán, nơi trưởng nhóm đồng ý / từ chối
  const path = m.kind === 'request' && c.direction === 'company_to_team' && c.problem_id
    ? `/problems/${c.problem_id}`
    : `/connections?open=${c.id}`;
  const link = site() ? `${site()}${path}` : null;
  const linkLabel = path.startsWith('/problems/') ? 'Xem bài toán và phản hồi lời mời' : 'Xem chi tiết kết nối';
  const footer = `Email được gửi từ UIT Connect thay cho ${sender?.name ?? senderParty}. Trả lời email này để liên hệ trực tiếp với người gửi.`;

  const text = [m.body.trim(), '', '———', ...details, ...(link ? ['', `${linkLabel}: ${link}`] : []), '', footer].join('\n');
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#1f2937;max-width:640px">
<p>${htmlText(m.body.trim())}</p>
<hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0">
<p style="color:#374151">${details.map(htmlText).join('<br>')}</p>
${link ? `<p style="margin:20px 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600">${linkLabel}</a></p>` : ''}
<p style="color:#6b7280;font-size:12px">${escapeHtml(footer)}</p>
</div>`;

  return { to, bcc, replyTo: sender?.email ?? undefined, subject: `[UIT Connect] ${subject}`, text, html };
}
