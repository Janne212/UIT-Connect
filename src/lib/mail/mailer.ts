import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';

// Gửi email qua SMTP (C-06). Biến môi trường chỉ có ở server (KHÔNG có tiền tố NEXT_PUBLIC_):
//   SMTP_HOST, SMTP_PORT (mặc định 587), SMTP_USER, SMTP_PASS, SMTP_SECURE ('true' = TLS ngay từ đầu, thường cổng 465),
//   MAIL_FROM (vd "UIT Connect <no-reply@ten-mien-cua-nhom>"; nhiều dịch vụ SMTP bắt buộc đúng địa chỉ đã xác minh).
// Supabase local: hộp thư giả Mailpit, SMTP_HOST=127.0.0.1 + SMTP_PORT=54325, xem thư ở http://127.0.0.1:54324
// (docs/MOI-TRUONG.md mục 4). Chưa đặt SMTP_HOST -> không gửi, email giữ trạng thái chờ gửi.

export type OutgoingMail = {
  to: string[];
  /** Bản sao cho người cùng phía người gửi: ẩn địa chỉ với người nhận chính */
  bcc?: string[];
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
};

let transport: Transporter | null = null;

export function mailConfigured() {
  return !!process.env.SMTP_HOST;
}

function getTransport() {
  if (transport) return transport;
  const port = Number(process.env.SMTP_PORT) || 587;
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? '' } : undefined,
    // không để thao tác của người dùng chờ lâu khi máy chủ email không phản hồi
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return transport;
}

export async function sendMail(mail: OutgoingMail) {
  if (!mailConfigured()) throw new Error('Chưa cấu hình SMTP_HOST');
  await getTransport().sendMail({
    from: process.env.MAIL_FROM || 'UIT Connect <no-reply@uitconnect.local>',
    to: mail.to,
    bcc: mail.bcc?.length ? mail.bcc : undefined,
    replyTo: mail.replyTo,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  });
}
