// Kiểm thử end-to-end các chức năng của docs/LUONG-CHUC-NANG.md theo ĐÚNG đường frontend dùng ở chế độ BACKEND:
//   ghi = Zod schema + service (src/lib/services, như src/server/bridge/actions.ts gọi)
//   đọc = các hàm của lớp nối (src/server/bridge/reads.ts: query src/lib/queries/frontend.ts + mapper -> kiểu frontend)
// Chạy trên PostgreSQL + PostgREST với RLS thật (JWT từng tài khoản thử), nên chạy được với bộ mock lớn (SEED=large):
// không khẳng định số lượng tuyệt đối của toàn hệ thống, chỉ khẳng định dữ liệu do test tạo ra.
// Cách chạy: xem tests/backend/run.sh và docs/MOI-TRUONG.md mục 5.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { anonClient, clientAs, IDS, startProxy, stopProxy, type Who } from './harness';
import { reads } from '@/server/bridge/reads';
import type { Viewer } from '@/server/bridge/context';
import { todayVN, addDaysISO } from '@/lib/time';
import { FIELDS } from '@/constants/options';
import {
  connectionMailSchema, createConnectionSchema, endConnectionSchema, portfolioItemSchema, problemSchema, proposalDecisionSchema,
  registerSchema, respondConnectionSchema, reviewSchema, studentProfileSchema,
} from '@/lib/validation/schemas';
import {
  createTeam, joinTeamByCode, leaveTeam, respondTeamInvitation, saveStudentProfile, setTeamJoinCode, teamMemberOp,
  upsertCompany,
} from '@/lib/services/accounts';
import {
  createPortfolioItem, createProblem, deletePost, markNotificationsRead, recordPostView, reviewPost, setPostHidden, updatePost,
} from '@/lib/services/posts';
import {
  createConnectionRequest, decideProposal, discardConnectionRequest, endConnection, recordAttachment, reportProgress,
  resolveSpamReport, respondConnection, saveConnectionMail, scanSpam, updateConnectionRequest, withdrawConnection,
} from '@/lib/services/connections';
import { deliverConnectionMails } from '@/lib/mail/connection-mail';
import { getConnectionTtlOptions, listReasonOptions } from '@/lib/queries/catalog';
import type { Role } from '@/types/backend';

const ROLE: Record<Who, Role> = {
  A: 'student', B: 'student', A2: 'student', D: 'student', X: 'student', C: 'company', C2: 'company', L: 'lecturer', Q: 'admin',
};
const as = (who: Who): Viewer => ({
  db: clientAs(who),
  user: { id: IDS[who], role: ROLE[who], frontendRole: ROLE[who] },
});
const guest = (): Viewer => ({ db: anonClient(), user: null });
const db = (who: Who) => clientAs(who);
const user = (who: Who) => ({ id: IDS[who], role: ROLE[who] });

const ctx: Record<string, string> = {};
const reason: Record<string, number> = {};
let ttl: number[] = [];
let ttlDefault = 7;
const FIELD = FIELDS[0];
const tomorrow = addDaysISO(todayVN(), 1);
// tiêu đề duy nhất để tìm lại bài của test trong hàng chục nghìn bài mock
const RUN = Date.now().toString(36).toUpperCase();

before(async () => {
  await startProxy();
  for (const c of ['post_rejection', 'connection_rejection', 'connection_cancellation'] as const) {
    for (const r of await listReasonOptions(db('A'), c)) reason[`${c}.${r.code}`] = r.id;
  }
  const t = await getConnectionTtlOptions(db('A'));
  ttl = t.options;
  ttlDefault = t.defaultDays;
});
after(stopProxy);

const firstReason = (context: string) => {
  const key = Object.keys(reason).find((k) => k.startsWith(`${context}.`) && !k.endsWith('.other'));
  assert.ok(key, `có lý do cho ${context}`);
  return reason[key!];
};

// ================================================================== 1. Tài khoản & hồ sơ (luồng 1–3)
describe('Tài khoản và hồ sơ', () => {
  test('Đăng ký: mọi email (C-02), mật khẩu tối thiểu 8 ký tự, phải đồng ý điều khoản', () => {
    const base = { role: 'student', full_name: 'Sinh viên Mới', email: 'sv.moi@example.com', major: 'Trí tuệ Nhân tạo', accepted_terms: true };
    assert.equal(registerSchema.safeParse({ ...base, password: '1234567' }).success, false);
    assert.ok(registerSchema.safeParse({ ...base, password: '12345678' }).success, 'email ngoài trường vẫn hợp lệ');
    assert.equal(registerSchema.safeParse({ ...base, role: 'admin', password: '12345678' }).success, false);
    // L-09: sinh viên bắt buộc chọn ngành
    assert.equal(registerSchema.safeParse({ ...base, major: '', password: '12345678' }).success, false);
  });

  test('Hồ sơ doanh nghiệp: tạo, cập nhật (extra), đọc như frontend; sinh viên không tạo được', async () => {
    const res = await upsertCompany(db('C'), IDS.C, {
      name: `Công ty Thử Nghiệm ${RUN}`, contact_email: 'lienhe@example.com', website: 'https://example.com',
      representative_name: 'Trần Văn Thử', representative_title: 'Giám đốc kỹ thuật',
      extra: { short_name: 'CTN', legal_name: 'Công ty TNHH Thử Nghiệm', capabilities: [], directions: [] },
    } as never);
    assert.ok(res?.ok, res?.error);
    assert.ok((await upsertCompany(db('C2'), IDS.C2, { name: `Công ty Hai ${RUN}`, contact_email: 'hai@example.com' } as never))?.ok);
    assert.match((await upsertCompany(db('A'), IDS.A, { name: 'SV lập công ty', contact_email: 'a@example.com' } as never))?.error ?? '', /doanh nghiệp/);
    const company = await reads.getCompany(guest(), IDS.C);
    assert.equal(company?.id, IDS.C, 'id doanh nghiệp phía frontend = id chủ tài khoản');
    assert.equal(company?.shortName, 'CTN');
  });

  test('Hồ sơ sinh viên (T-04): kỹ năng / kinh nghiệm / thành tích lưu một lần, khách không thấy liên hệ', async () => {
    const input = studentProfileSchema.parse({
      profile: { full_name: 'Sinh viên A', headline: 'Kỹ thuật phần mềm', contact_email: 'a.lienhe@example.com', phone: '0901 234 567' },
      skills: [{ group: 'languages', name: 'TypeScript' }, { group: 'tools', name: 'Docker' }, { group: 'foreign', name: 'Tiếng Anh', level: 'IELTS 7.0' }],
      experiences: [{ title: 'Thực tập sinh Backend', organization: 'Công ty Thử Nghiệm', started_on: '2026-06-01' }],
      achievements: [{ title: 'Giải Nhì Olympic Tin học', year: 2026 }],
    });
    const res = await saveStudentProfile(db('A'), input);
    assert.ok(res?.ok, res?.error);
    const me = await reads.getStudent(as('A'), IDS.A);
    assert.ok(me?.skills.languages.includes('TypeScript'));
    assert.ok(me?.skills.foreign.some((f) => f.includes('IELTS 7.0')));
    assert.equal(me?.experiences.length, 1);
    assert.equal(me?.achievements[0]?.title, 'Giải Nhì Olympic Tin học');
    const seenByGuest = await reads.getStudent(guest(), IDS.A);
    assert.equal(seenByGuest?.name, 'Sinh viên A');
    assert.ok(!seenByGuest?.phone && !seenByGuest?.email, 'khách không đọc được số điện thoại / email liên hệ');
  });

  test('S-07: phiên hiện tại theo cookie (tab đang mở đối chiếu với phiên lúc tải trang)', async () => {
    assert.deepEqual(await reads.session(as('A')), { userId: IDS.A, role: 'student' });
    assert.deepEqual(await reads.session(as('Q')), { userId: IDS.Q, role: 'admin' }, 'L-13: admin có vai trò riêng');
    assert.equal(await reads.session(guest()), null);
  });
});

// ================================================================== 2. Nhóm (luồng 17–19, T-07, T-08, L-30, L-31)
describe('Nhóm sinh viên', () => {
  test('Tạo nhóm, tìm sinh viên (không dấu, MSSV), mời, nhận / từ chối lời mời', async () => {
    const t = await createTeam(db('A'), IDS.A, { name: `Nhóm AI ${RUN}`, description: 'Nghiên cứu trí tuệ nhân tạo' });
    assert.ok(t?.ok, t?.error);
    ctx.teamA = t!.id!;
    assert.ok((await reads.searchStudents(as('A'), 'sinh vien b', [])).some((s) => s.id === IDS.B), 'tìm theo tên không dấu');
    assert.ok((await reads.searchStudents(as('A'), '24520009', [])).some((s) => s.id === IDS.D), 'tìm theo MSSV');
    await assert.rejects(reads.searchStudents(as('C'), 'sinh vien', []), /quyền/, 'doanh nghiệp không tìm sinh viên');
    assert.ok((await teamMemberOp(db('A'), IDS.A, 'invite', ctx.teamA, IDS.B))?.ok);
    assert.ok((await teamMemberOp(db('A'), IDS.A, 'invite', ctx.teamA, IDS.D))?.ok);
    const invites = await reads.listGroupInvites(as('B'));
    assert.ok(invites.groups.some((g) => g.id === ctx.teamA));
    assert.ok((await respondTeamInvitation(db('B'), IDS.B, ctx.teamA, true))?.ok);
    assert.ok((await respondTeamInvitation(db('D'), IDS.D, ctx.teamA, false))?.ok);
    assert.ok(!(await reads.listGroupInvites(as('D'))).groups.some((g) => g.id === ctx.teamA), 'L-31: lời mời đã từ chối không hiện');
    const g = await reads.getGroup(as('B'), ctx.teamA);
    assert.deepEqual(g?.group.members.map((m) => m.studentId).sort(), [IDS.A, IDS.B].sort());
    assert.match((await teamMemberOp(db('B'), IDS.B, 'invite', ctx.teamA, IDS.A2))?.error ?? '', /trưởng nhóm/i);
  });

  test('Mã tham gia (T-08): chỉ trưởng nhóm thấy mã; vào nhóm bằng mã; rời nhóm', async () => {
    assert.ok((await setTeamJoinCode(db('A'), ctx.teamA, true))?.ok);
    const lead = await reads.getGroup(as('A'), ctx.teamA);
    assert.ok(lead?.group.inviteCode, 'trưởng nhóm thấy mã');
    assert.equal((await reads.getGroup(as('B'), ctx.teamA))?.group.inviteCode, '', 'thành viên thường không thấy mã');
    const joined = await joinTeamByCode(db('X'), lead!.group.inviteCode.toLowerCase());
    assert.equal(joined?.id, ctx.teamA);
    assert.ok((await leaveTeam(db('X'), IDS.X, ctx.teamA))?.ok);
    assert.match((await leaveTeam(db('A'), IDS.A, ctx.teamA))?.error ?? '', /chuyển quyền/);
  });

  test('S-07: trưởng nhóm thu hồi lời mời và mời người khác cùng lúc đều được; tài khoản khác làm thì bị chặn, nhóm không đổi', async () => {
    const t = await createTeam(db('A2'), IDS.A2, { name: `Nhóm Song Song ${RUN}` });
    assert.ok(t?.ok, t?.error);
    const team = t!.id!;
    assert.ok((await teamMemberOp(db('A2'), IDS.A2, 'invite', team, IDS.B))?.ok);
    // cookie phiên đã là tài khoản khác (đăng nhập ở tab khác) trong khi tab vẫn hiện giao diện trưởng nhóm: đúng hai lỗi đã gặp
    assert.equal((await teamMemberOp(db('D'), IDS.D, 'remove', team, IDS.B))?.error, 'Sinh viên không còn trong nhóm');
    assert.equal((await teamMemberOp(db('D'), IDS.D, 'invite', team, IDS.X))?.error, 'Chỉ trưởng nhóm được mời thành viên');
    // chính trưởng nhóm bấm cùng lúc: cả hai thành công
    const [revoked, invited] = await Promise.all([
      teamMemberOp(db('A2'), IDS.A2, 'remove', team, IDS.B),
      teamMemberOp(db('A2'), IDS.A2, 'invite', team, IDS.D),
    ]);
    assert.ok(revoked?.ok, revoked?.error);
    assert.ok(invited?.ok, invited?.error);
    const g = (await reads.getGroup(as('A2'), team))?.group;
    assert.deepEqual(g?.members.map((m) => m.studentId), [IDS.A2]);
    assert.deepEqual(g?.invites.map((i) => i.studentId), [IDS.D]);
    assert.ok((await reads.listGroupsOf(as('A2'), IDS.A2)).some((x) => x.id === team), 'nhóm vẫn hiện ở Nhóm của tôi');
    // bấm "Thu hồi" lần hai (trước đây nút không khóa khi đang gửi)
    assert.equal((await teamMemberOp(db('A2'), IDS.A2, 'remove', team, IDS.B))?.error, 'Sinh viên không còn trong nhóm');
    assert.ok((await leaveTeam(db('A2'), IDS.A2, team))?.ok, 'dọn dữ liệu: trưởng nhóm còn một mình rời -> nhóm giải tán');
  });

  test('T-07: trưởng nhóm còn một mình rời nhóm -> nhóm giải tán', async () => {
    const t = await createTeam(db('A2'), IDS.A2, { name: `Nhóm Một Mình ${RUN}` });
    assert.ok(t?.ok, t?.error);
    assert.ok((await leaveTeam(db('A2'), IDS.A2, t!.id!))?.ok);
    assert.equal(await reads.getGroup(as('A2'), t!.id!), null);
  });
});

// ================================================================== 3. Bài đăng & duyệt bài (luồng 9–16, T-01..T-03, B-10)
describe('Bài đăng và duyệt bài', () => {
  test('Doanh nghiệp đăng bài toán, sinh viên (trưởng nhóm) đăng sản phẩm -> Chờ duyệt, khách chưa thấy', async () => {
    const p = problemSchema.parse({
      title: `Bài toán tối ưu kho ${RUN}`, summary: 'Tối ưu tồn kho bằng dự báo nhu cầu cho chuỗi bán lẻ.',
      description: 'Doanh nghiệp cần mô hình dự báo nhu cầu theo tuần để giảm tồn kho và thiếu hàng ở các cửa hàng.',
      collaboration_type: 'research_unfunded', deadline_on: tomorrow, team_size_min: 2, team_size_max: 4,
      funding_amount_vnd: 50_000_000, requirements: 'Python\nThống kê', deliverables: 'Mô hình dự báo', benefits: 'Chứng nhận | Có giấy xác nhận',
      // U-86: 'LLM' là nhãn cũ chỉ ghi tên viết tắt (seed, bài đăng trước U-86)
      tag_names: { fields: [FIELD], techs: ['Python', 'Machine Learning', 'LLM'] },
    });
    const res = await createProblem(db('C'), p);
    assert.ok(res?.ok, res?.error);
    ctx.p1 = res!.id!;
    const res2 = await createProblem(db('C'), problemSchema.parse({ ...p, title: `Bài toán chatbot ${RUN}`, tag_names: { fields: [FIELD], techs: ['Chatbot'] } }));
    ctx.p2 = res2!.id!;
    const res3 = await createProblem(db('C'), problemSchema.parse({ ...p, title: `Bài toán thị giác ${RUN}` }));
    ctx.p3 = res3!.id!;
    // L-28: Zod bắt buộc như form (database cũng chặn khi bài vào lượt duyệt, xem supabase/tests/local/20_tests.sql mục 23)
    const raw = { title: `Bài thiếu ${RUN}`, summary: 'Tóm tắt đủ mười ký tự.', description: 'd'.repeat(40), collaboration_type: 'other', deadline_on: tomorrow };
    const tags = { fields: [FIELD], techs: ['Python'] };
    assert.equal(problemSchema.safeParse({ ...raw, deliverables: 'A', benefits: 'B', tag_names: { ...tags, techs: [] } }).success, false, 'thiếu kỹ năng');
    assert.equal(problemSchema.safeParse({ ...raw, deliverables: 'A', tag_names: tags }).success, false, 'thiếu quyền lợi');
    assert.ok(problemSchema.safeParse({ ...raw, deliverables: 'A', benefits: 'B', tag_names: tags }).success);
    const noHighlight = { post_type: 'product', title: `Sản phẩm thiếu ${RUN}`, summary: 'Tóm tắt đủ mười ký tự.', description: 'd'.repeat(40), tag_names: tags };
    assert.equal(portfolioItemSchema.safeParse(noHighlight).success, false, 'thiếu kết quả nổi bật');
    assert.ok(portfolioItemSchema.safeParse({ ...noHighlight, highlights: 'Chạy được' }).success);
    const item = portfolioItemSchema.parse({
      post_type: 'project', team_id: ctx.teamA, title: `Hệ thống gợi ý ${RUN}`, summary: 'Hệ thống gợi ý khóa học cho sinh viên UIT.',
      description: 'Ứng dụng lọc cộng tác và mô hình ngôn ngữ để gợi ý khóa học phù hợp với lộ trình của từng sinh viên.',
      highlights: '92% | Độ chính xác\nTriển khai thử cho 300 sinh viên', links: 'GitHub | https://github.com/example/goi-y',
      tag_names: { fields: [FIELD], techs: ['Python'] },
    });
    assert.match((await createPortfolioItem(db('B'), item))?.error ?? '', /trưởng nhóm|quyền/i, 'L-25: thành viên thường không đăng');
    const it = await createPortfolioItem(db('A'), item);
    assert.ok(it?.ok, it?.error);
    ctx.item = it!.id!;
    assert.equal(await reads.getProblem(guest(), ctx.p1), null, 'bài chờ duyệt không công khai');
    const mine = await reads.listMyPosts(as('C'));
    assert.equal(mine.find((r) => r.id === ctx.p1)?.status, 'pending');
    assert.ok((await reads.listMyPosts(as('A'))).some((r) => r.id === ctx.item), 'L-25: trưởng nhóm quản lý bài của nhóm');
  });

  test('Giảng viên: hàng đợi, thống kê ở server, duyệt / từ chối có lý do, gỡ duyệt và duyệt lại (T-01)', async () => {
    const queue = await reads.listReviewQueue(as('L'), RUN);
    assert.ok(queue.some((r) => r.id === ctx.p1 && r.status === 'pending'));
    // S-08: trang /review mở với ô tìm kiếm trống; Supabase hủy truy vấn quá 8 giây (statement_timeout của authenticated)
    const started = Date.now();
    const full = await reads.listReviewQueue(as('L'), '');
    const ms = Date.now() - started;
    assert.ok(ms < 8000, `S-08: hàng đợi không lọc đọc mất ${ms} ms`);
    assert.ok(full.some((r) => r.id === ctx.p1 && r.status === 'pending'), 'S-08: hàng đợi không lọc có bài chờ duyệt');
    const stats = await reads.reviewStats(as('L'));
    assert.ok(stats.pending >= 4);
    await assert.rejects(reads.reviewStats(as('A')), /quyền/);
    for (const id of [ctx.p1, ctx.p2, ctx.p3]) {
      const r = await reviewPost(db('L'), reviewSchema.parse({ postId: id, decision: 'approve', allowResubmit: true }));
      assert.ok(r?.ok, r?.error);
    }
    assert.equal(reviewSchema.safeParse({ postId: ctx.item, decision: 'reject', allowResubmit: true }).success, false, 'từ chối cần lý do');
    const rej = await reviewPost(db('L'), reviewSchema.parse({
      postId: ctx.item, decision: 'reject', reasonOptionId: firstReason('post_rejection'), reasonNote: 'Bổ sung kết quả', allowResubmit: true,
    }));
    assert.ok(rej?.ok, rej?.error);
    assert.ok((await reads.listNotifications(as('A'))).some((n) => n.title && n.href === `/products/${ctx.item}`),
      'U-02: thông báo bị từ chối mở trang chi tiết bài');
    // L-02: sửa bài bị từ chối + "Lưu và gửi lại"
    const again = await updatePost(db('A'), ctx.item, portfolioItemSchema.parse({
      post_type: 'project', team_id: ctx.teamA, title: `Hệ thống gợi ý ${RUN}`, summary: 'Hệ thống gợi ý khóa học cho sinh viên UIT (bản 2).',
      description: 'Ứng dụng lọc cộng tác và mô hình ngôn ngữ để gợi ý khóa học phù hợp; bổ sung kết quả thử nghiệm.',
      highlights: '92% | Độ chính xác', tag_names: { fields: [FIELD], techs: ['Python'] }, resubmit: true,
    }), 'item');
    assert.ok(again?.ok, again?.error);
    assert.equal((await reads.listMyPosts(as('A'))).find((r) => r.id === ctx.item)?.status, 'pending');
    assert.ok((await reviewPost(db('L'), reviewSchema.parse({ postId: ctx.item, decision: 'approve', allowResubmit: true })))?.ok);
    // T-01: gỡ duyệt rồi duyệt lại
    assert.ok((await reviewPost(db('L'), reviewSchema.parse({
      postId: ctx.p3, decision: 'reject', reasonOptionId: firstReason('post_rejection'), reasonNote: 'Gỡ để bổ sung', allowResubmit: true,
    })))?.ok);
    assert.equal(await reads.getProblem(guest(), ctx.p3), null);
    assert.ok((await reviewPost(db('L'), reviewSchema.parse({ postId: ctx.p3, decision: 'approve', allowResubmit: true })))?.ok);
  });

  test('Khách xem chi tiết, tìm kiếm không dấu + lọc, phân trang trên dữ liệu lớn; ẩn / hiện; lượt xem', async () => {
    const detail = await reads.getProblem(guest(), ctx.p1);
    assert.equal(detail?.problem.title, `Bài toán tối ưu kho ${RUN}`);
    assert.equal(detail?.problem.collaboration, 'Hợp tác nghiên cứu, không kinh phí', 'L-10');
    assert.equal(detail?.problem.teamSize, '2 - 4 sinh viên', 'U-57: gạch thường');
    assert.ok(detail?.companies.some((c) => c.id === IDS.C));
    const found = await reads.searchProblems(guest(), { query: `bai toan toi uu kho ${RUN}`, field: FIELD }, 1, 6);
    assert.ok(found.items.some((p) => p.id === ctx.p1), 'tìm không dấu + lọc lĩnh vực');
    // U-84: bộ lọc so nhãn theo slug như lúc đăng bài (app.ensure_tag): khác hoa thường / dấu / khoảng trắng vẫn khớp
    const bySlug = await reads.searchProblems(guest(), { query: RUN, fields: ['TRI TUE NHAN TAO (AI)'], skills: [' python ', 'machine-learning'] }, 1, 6);
    assert.ok(bySlug.items.some((p) => p.id === ctx.p1), 'U-84: lọc lĩnh vực / công nghệ theo slug');
    const noTag = await reads.searchProblems(guest(), { query: RUN, skills: ['Công nghệ không có'] }, 1, 6);
    assert.equal(noTag.total, 0, 'U-84: công nghệ chưa có nhãn -> không có bài');
    // U-86: tên trong danh mục "Tên (Viết tắt)" khớp cả nhãn chỉ ghi tên viết tắt
    const byAlias = await reads.searchProblems(guest(), { query: RUN, skills: ['Large Language Models (LLM)'] }, 1, 6);
    assert.ok(byAlias.items.some((p) => p.id === ctx.p1), 'U-86: Large Language Models (LLM) khớp nhãn LLM');
    // D-03: gõ dở từ cuối (và từng từ) vẫn ra kết quả: tìm theo tiền tố
    const partial = await reads.searchProblems(guest(), { query: `Bài toán tối ư kh ${RUN.slice(0, -2)}` }, 1, 6);
    assert.ok(partial.items.some((p) => p.id === ctx.p1), 'D-03: tìm theo tiền tố');
    // U-07: ô tìm kiếm khớp cả tên chủ bài
    const byCompany = await reads.searchProblems(guest(), { query: `Cong ty Thu Nghiem ${RUN}` }, 1, 6);
    assert.ok(byCompany.items.some((p) => p.id === ctx.p1) && byCompany.items.every((p) => p.companyId === IDS.C),
      'U-07: tìm theo tên doanh nghiệp (không dấu)');
    const byTeam = await reads.searchProducts(guest(), { query: `Nhóm AI ${RUN}` }, 1, 6);
    assert.ok(byTeam.items.some((p) => p.id === ctx.item), 'U-07: tìm theo tên nhóm');
    const page2 = await reads.searchProblems(guest(), { sort: 'views' }, 2, 6);
    assert.ok(page2.items.length <= 6 && page2.total >= page2.items.length);
    const open = await reads.searchProblems(guest(), { state: 'open' }, 1, 12);
    assert.ok(open.items.every((p) => p.solveStatus === 'open' && p.deadline >= todayVN()));
    const products = await reads.searchProducts(guest(), { kind: 'project', query: RUN }, 1, 6);
    assert.ok(products.items.some((p) => p.id === ctx.item));
    const prod = await reads.getProduct(guest(), ctx.item);
    assert.ok(prod?.product.metrics.some((m) => m.value === '92%'), 'kết quả nổi bật dạng số liệu');
    assert.deepEqual([...prod!.product.authorIds].sort(), [IDS.A, IDS.B].sort(), 'L-18: tác giả = thành viên nhóm');
    assert.ok((await setPostHidden(db('C'), ctx.p2, true))?.ok);
    assert.equal(await reads.getProblem(guest(), ctx.p2), null, 'bài ẩn không công khai');
    assert.equal((await reads.listMyPosts(as('C'))).find((r) => r.id === ctx.p2)?.status, 'hidden');
    assert.ok((await setPostHidden(db('C'), ctx.p2, false))?.ok);
    const before = (await reads.getProblem(guest(), ctx.p1))!.problem.views;
    await recordPostView(guest().db, ctx.p1);
    assert.equal((await reads.getProblem(guest(), ctx.p1))!.problem.views, before + 1);
    assert.ok((await reads.listProblemsByCompany(guest(), IDS.C, true)).some((p) => p.id === ctx.p1));
    assert.ok((await reads.listSimilarProblems(guest(), ctx.p1, FIELD, 3)).length <= 3);
  });

  test('Xóa bài chờ duyệt -> lịch sử bài đã xóa (B-10)', async () => {
    const tmp = await createProblem(db('C2'), problemSchema.parse({
      title: `Bài nháp ${RUN}`, summary: 'Bài thử để xóa khỏi hệ thống.', description: 'Nội dung đủ dài để vượt qua kiểm tra độ dài mô tả chi tiết.',
      collaboration_type: 'other', deadline_on: tomorrow, deliverables: 'Bản thử', benefits: 'Không có',
      tag_names: { fields: [FIELD], techs: ['Python'] },
    }));
    assert.ok(tmp?.ok, tmp?.error);
    assert.ok((await deletePost(db('C2'), tmp!.id!))?.ok);
    assert.ok((await reads.listDeletedPosts(as('C2'))).some((d) => d.id === tmp!.id && d.title === `Bài nháp ${RUN}`));
  });
});

// ================================================================== 4. Kết nối (luồng 4–8, L-04..L-07, L-15, L-16)
describe('Kết nối', () => {
  test('Nhóm gửi đề xuất -> DN chấp nhận -> duyệt proposal -> 4 mốc do trưởng nhóm báo -> DN hoàn thành có chấm sao', async () => {
    const res = await createConnectionRequest(db('A'), user('A'), createConnectionSchema.parse({
      problemId: ctx.p1, applicantType: 'team', teamId: ctx.teamA, contextGoal: 'Nhóm có kinh nghiệm dự báo chuỗi thời gian.',
      technicalProposal: 'Dùng mô hình gradient boosting + đặc trưng mùa vụ.', ttlDays: ttlDefault,
    }), ttl);
    assert.ok(res?.ok, res?.error);
    ctx.cr1 = res!.id!;
    const recv = await reads.listMyConnections(as('C'));
    const c0 = recv.connections.find((c) => c.id === ctx.cr1);
    assert.equal(c0?.status, 'pending');
    assert.equal(c0?.initiator, 'student');
    assert.equal(c0?.student.groupId, ctx.teamA);
    assert.ok(recv.entities.groups.some((g) => g.id === ctx.teamA), 'kèm thực thể để popup hiện tên nhóm');
    assert.ok((await updateConnectionRequest(db('A'), { id: ctx.cr1, technicalProposal: 'Bản đề xuất đã chỉnh sửa (L-06).' }))?.ok);
    assert.ok((await respondConnection(db('C'), { id: ctx.cr1, decision: 'accept' }))?.ok);
    let c = (await reads.getConnection(as('B'), ctx.cr1))!.connection;
    assert.deepEqual([c.status, c.stage], ['in_progress', 1], 'L-04: giai đoạn 1 xét proposal');
    assert.equal(c.proposal, 'Bản đề xuất đã chỉnh sửa (L-06).');
    assert.ok((await reportProgress(db('A'), ctx.cr1))?.error, 'chưa duyệt proposal thì chưa báo tiến độ');
    assert.ok((await decideProposal(db('C'), proposalDecisionSchema.parse({ id: ctx.cr1, decision: 'approve' })))?.ok);
    assert.ok((await reportProgress(db('B'), ctx.cr1))?.error, 'thành viên thường không báo tiến độ');
    for (const expected of [25, 50, 75, 100]) {
      const r = await reportProgress(db('A'), ctx.cr1);
      assert.equal(r?.progress, expected, r?.error);
    }
    c = (await reads.getConnection(as('A'), ctx.cr1))!.connection;
    assert.deepEqual([c.stage, c.progress], [2, 100]);
    const closing = await reportProgress(db('A'), ctx.cr1);
    assert.ok(closing?.closed, closing?.error);
    assert.equal((await reads.getConnection(as('C'), ctx.cr1))!.connection.stage, 3);
    assert.equal(endConnectionSchema.safeParse({ id: ctx.cr1, outcome: 'completed' }).success, false, 'L-05: bắt buộc chấm sao');
    assert.ok((await endConnection(db('A'), IDS.A, endConnectionSchema.parse({ id: ctx.cr1, outcome: 'completed', rating: 5 })))?.error,
      'sinh viên không bấm hoàn thành');
    const done = await endConnection(db('C'), IDS.C, endConnectionSchema.parse({
      id: ctx.cr1, outcome: 'completed', rating: 5, comment: 'Nhóm làm tốt', deliverableName: 'Mô hình dự báo', outcomeSummary: 'Giảm 20% tồn kho',
    }));
    assert.ok(done?.ok, done?.error);
    c = (await reads.getConnection(as('B'), ctx.cr1))!.connection;
    assert.equal(c.status, 'completed');
    assert.equal(c.completion?.rating, 5);
    assert.equal((await reads.getProblem(guest(), ctx.p1))?.problem.solveStatus, 'solved');
  });

  test('DN kết nối thẳng tới sản phẩm (L-15); nhóm từ chối có lý do', async () => {
    const res = await createConnectionRequest(db('C2'), user('C2'), createConnectionSchema.parse({
      itemId: ctx.item, applicantType: 'team', message: 'Chúng tôi muốn thử nghiệm hệ thống gợi ý trên dữ liệu thật.', ttlDays: ttlDefault,
    }), ttl);
    assert.ok(res?.ok, res?.error);
    const mine = (await reads.listMyConnections(as('A'))).connections.find((c) => c.id === res!.id);
    assert.deepEqual([mine?.target, mine?.productId, mine?.initiator, mine?.companyId], ['product', ctx.item, 'company', IDS.C2]);
    assert.ok((await respondConnection(db('A'), {
      id: res!.id!, decision: 'reject', reasonOptionId: firstReason('connection_rejection'), reasonNote: 'Nhóm đang bận',
    }))?.ok);
    const c = (await reads.getConnection(as('C2'), res!.id!))!.connection;
    assert.equal(c.status, 'rejected');
    assert.ok(c.rejectReason && c.rejectNote === 'Nhóm đang bận');
  });

  test('U-03: sản phẩm cá nhân — sinh viên tự đăng, DN kết nối tới chính sinh viên; thông báo mở thẳng popup (U-01)', async () => {
    const item = portfolioItemSchema.parse({
      post_type: 'product', title: `Ứng dụng ghi chú ${RUN}`, summary: 'Ứng dụng ghi chú do một sinh viên tự làm.',
      description: 'Ứng dụng ghi chú đồng bộ nhiều thiết bị, tìm kiếm không dấu và gắn thẻ theo môn học.',
      highlights: 'Đồng bộ ba thiết bị', tag_names: { fields: [FIELD], techs: ['TypeScript'] },
    });
    const it = await createPortfolioItem(db('X'), item);
    assert.ok(it?.ok, it?.error);
    ctx.solo = it!.id!;
    const mine = (await reads.listMyPosts(as('X'))).find((r) => r.id === ctx.solo);
    assert.equal(mine?.status, 'pending', 'người đăng quản lý sản phẩm cá nhân');
    const queued = (await reads.listReviewQueue(as('L'), RUN)).find((r) => r.id === ctx.solo);
    assert.ok(queued?.author, 'hàng đợi duyệt hiện tên sinh viên làm chủ bài');
    assert.ok((await reviewPost(db('L'), reviewSchema.parse({ postId: ctx.solo, decision: 'approve', allowResubmit: true })))?.ok);
    const detail = await reads.getProduct(guest(), ctx.solo);
    assert.equal(detail?.product.groupId, '', 'không thuộc nhóm nào');
    assert.deepEqual(detail?.product.authorIds, [IDS.X], 'tác giả = người đăng');
    assert.ok(detail?.students.some((s) => s.id === IDS.X), 'kèm hồ sơ sinh viên để hiện tên chủ sản phẩm');
    const found = await reads.searchProducts(guest(), { kind: 'product', query: RUN }, 1, 6);
    assert.ok(found.items.some((p) => p.id === ctx.solo) && found.students.some((s) => s.id === IDS.X));
    // U-07: tìm theo tên sinh viên — chủ sản phẩm cá nhân, hoặc thành viên của nhóm sở hữu sản phẩm
    const byOwner = await reads.searchProducts(guest(), { query: `Kẻ tự xưng ${RUN}` }, 1, 6);
    assert.ok(byOwner.items.some((p) => p.id === ctx.solo) && !byOwner.items.some((p) => p.id === ctx.item),
      'U-07: tìm theo tên sinh viên ra sản phẩm cá nhân');
    const byMember = await reads.searchProducts(guest(), { query: `Sinh viên B ${RUN}` }, 1, 6);
    assert.ok(byMember.items.some((p) => p.id === ctx.item) && !byMember.items.some((p) => p.id === ctx.solo),
      'U-07: tìm theo tên thành viên ra sản phẩm của nhóm');
    assert.ok((await reads.listProductsByStudent(guest(), IDS.X, true)).some((p) => p.id === ctx.solo), 'hồ sơ sinh viên liệt kê sản phẩm cá nhân');

    const res = await createConnectionRequest(db('C2'), user('C2'), createConnectionSchema.parse({
      itemId: ctx.solo, message: 'Chúng tôi muốn dùng thử ứng dụng ghi chú cho nhân viên.', ttlDays: ttlDefault,
    }), ttl);
    assert.ok(res?.ok, res?.error);
    const got = (await reads.listMyConnections(as('X'))).connections.find((c) => c.id === res!.id);
    assert.deepEqual([got?.target, got?.productId, got?.student.studentId, got?.title], ['product', ctx.solo, IDS.X, `Ứng dụng ghi chú ${RUN}`]);
    assert.ok((await reads.listNotifications(as('X'))).some((n) => n.href === `/connections?open=${res!.id}`),
      'U-01: thông báo kết nối mở thẳng popup kết nối');
    assert.ok((await respondConnection(db('X'), {
      id: res!.id!, decision: 'reject', reasonOptionId: firstReason('connection_rejection'), reasonNote: 'Chưa sắp xếp được thời gian',
    }))?.ok, 'sinh viên tự phản hồi');
    assert.equal((await reads.getConnection(as('C2'), res!.id!))!.connection.status, 'rejected');
  });

  test('Cá nhân gửi rồi rút (L-07 vẫn thấy trong lịch sử); hủy khi đang triển khai cần biên bản (L-16)', async () => {
    const res = await createConnectionRequest(db('D'), user('D'), createConnectionSchema.parse({
      problemId: ctx.p2, applicantType: 'individual', contextGoal: 'Em muốn thử sức với bài toán chatbot.', ttlDays: ttlDefault,
    }), ttl);
    assert.ok(res?.ok, res?.error);
    assert.ok((await withdrawConnection(db('C'), res!.id!))?.error, 'bên nhận không rút được');
    assert.ok((await withdrawConnection(db('D'), res!.id!))?.ok);
    assert.equal((await reads.listMyConnections(as('D'))).connections.find((c) => c.id === res!.id)?.status, 'withdrawn');

    const r2 = await createConnectionRequest(db('D'), user('D'), createConnectionSchema.parse({
      problemId: ctx.p2, applicantType: 'individual', contextGoal: 'Gửi lại sau khi rút.', ttlDays: ttlDefault,
    }), ttl);
    assert.ok(r2?.ok, r2?.error);
    ctx.cr2 = r2!.id!;
    assert.ok((await respondConnection(db('C'), { id: ctx.cr2, decision: 'accept' }))?.ok);
    // U-91: đang tham gia kết nối thì thấy mình đang bận và không gửi được yêu cầu mới; chính kết nối đang xét không tính
    assert.deepEqual((await reads.busyMembers(as('D'), {})).map((b) => b.id), [IDS.D], 'U-91: sinh viên thấy mình đang bận');
    assert.deepEqual(await reads.busyMembers(as('C'), { connectionId: ctx.cr2 }), [], 'U-91: không tính chính kết nối đang xét');
    const busyReq = await createConnectionRequest(db('D'), user('D'), createConnectionSchema.parse({
      problemId: ctx.p3, applicantType: 'individual', contextGoal: 'Gửi khi đang tham gia kết nối khác.', ttlDays: ttlDefault,
    }), ttl);
    assert.match(busyReq?.error ?? '', /đang tham gia một kết nối khác/, 'U-91: chặn gửi yêu cầu khi đang bận');
    const cancel = endConnectionSchema.parse({
      id: ctx.cr2, outcome: 'cancelled', reasonOptionId: firstReason('connection_cancellation'), reasonNote: 'Hai bên thống nhất dừng',
    });
    assert.match((await endConnection(db('D'), IDS.D, cancel))?.error ?? '', /biên bản/i);
    const att = await recordAttachment(db('D'), IDS.D, {
      target: 'connection', targetId: ctx.cr2, kind: 'termination_agreement', storagePath: `${ctx.cr2}/${crypto.randomUUID()}-bien-ban.pdf`,
      fileName: 'bien-ban.pdf', mimeType: 'application/pdf', sizeBytes: 2048, isPublic: false,
    });
    assert.ok(att?.ok, att?.error);
    assert.ok((await endConnection(db('D'), IDS.D, cancel))?.ok);
    const c = (await reads.getConnection(as('C'), ctx.cr2))!.connection;
    assert.deepEqual([c.status, c.cancelledBy], ['cancelled', 'student']);
    assert.equal((await reads.getProblem(guest(), ctx.p2))?.problem.solveStatus, 'open', 'hủy thì bài toán mở lại');
  });

  // Yêu cầu 10/12/2026: tạo kết nối kèm email (UC1 sinh viên gửi, UC2 doanh nghiệp mời, UC3 sinh viên phản hồi lời mời)
  test('UC1–UC3 (C-05, C-06): yêu cầu kèm ý tưởng + proposal + email; DN mời chủ sản phẩm vào bài toán; phản hồi kèm email', async () => {
    const mail = (recipientIds: string[], body = `Email thông báo kết nối ${RUN}`) =>
      connectionMailSchema.parse({ mailBody: body, recipientIds });

    // UC1: trưởng nhóm gửi yêu cầu, ý tưởng lưu vào Đề xuất kỹ thuật, nội dung email làm thư ngỏ
    const req = await createConnectionRequest(db('A'), user('A'), createConnectionSchema.parse({
      problemId: ctx.p3, applicantType: 'team', teamId: ctx.teamA, message: `Nhóm rất quan tâm tới bài toán thị giác ${RUN}.`,
      contextGoal: 'Bài toán thị giác máy tính.', technicalProposal: 'Ý tưởng: phát hiện lỗi sản phẩm trên dây chuyền bằng YOLO.',
      ttlDays: ttlDefault,
    }), ttl);
    assert.ok(req?.ok, req?.error);
    const cr = req!.id!;
    const proposal = await recordAttachment(db('A'), IDS.A, {
      target: 'connection', targetId: cr, kind: 'proposal', storagePath: `${cr}/${crypto.randomUUID()}-proposal.pdf`,
      fileName: 'proposal.pdf', mimeType: 'application/pdf', sizeBytes: 4096, isPublic: false,
    });
    assert.ok(proposal?.ok, proposal?.error);
    assert.match((await saveConnectionMail(db('B'), IDS.B, cr, 'request', mail([IDS.C])))?.error ?? '', /người gửi yêu cầu/,
      'thành viên thường không gửi email thay người gửi yêu cầu');
    assert.match((await saveConnectionMail(db('A'), IDS.A, cr, 'request', mail([IDS.C, IDS.D])))?.error ?? '', /thuộc kết nối/,
      'người nhận ngoài kết nối bị chặn');
    assert.match((await saveConnectionMail(db('A'), IDS.A, cr, 'request', mail([IDS.B])))?.error ?? '', /bên còn lại/,
      'email yêu cầu phải tới doanh nghiệp');
    const saved = await saveConnectionMail(db('A'), IDS.A, cr, 'request', mail([IDS.C, IDS.A, IDS.B]));
    assert.ok(saved?.ok, saved?.error);
    assert.match((await saveConnectionMail(db('A'), IDS.A, cr, 'request', mail([IDS.C])))?.error ?? '', /đã được lưu/, 'uq_cm_kind');
    // chưa cấu hình SMTP / secret key -> email chờ gửi; người không có email chờ gửi -> none
    assert.equal(await deliverConnectionMails(db('A'), IDS.A, cr), 'queued');
    assert.equal(await deliverConnectionMails(db('B'), IDS.B, cr), 'none');
    let got = (await reads.getConnection(as('C'), cr))!.connection;
    assert.equal(got.status, 'pending', 'yêu cầu nằm ở mục Chờ phản hồi');
    assert.equal(got.message, `Nhóm rất quan tâm tới bài toán thị giác ${RUN}.`);
    assert.ok(got.attachment?.id && got.attachment.name === 'proposal.pdf', 'hồ sơ proposal tải được qua /attachments/<id>');
    assert.deepEqual(got.mails?.map((m) => [m.kind, m.status, m.senderId]), [['request', 'pending', IDS.A]]);
    assert.ok((await reads.listMyConnections(as('B'))).connections.some((c) => c.id === cr), 'thành viên thấy ở Tiến trình kết nối');
    assert.match((await discardConnectionRequest(db('A'), cr))?.error ?? '', /tệp đính kèm/, 'đã có proposal thì không gỡ được');
    // doanh nghiệp không ghi được thông tin nhóm; từ chối kèm email cho nhóm
    assert.match((await respondConnection(db('C'), respondConnectionSchema.parse({ id: cr, decision: 'accept', teamInfo: 'Không hợp lệ' })))?.error ?? '',
      /Thông tin nhóm/);
    assert.ok((await respondConnection(db('C'), respondConnectionSchema.parse({
      id: cr, decision: 'reject', reasonOptionId: firstReason('connection_rejection'), reasonNote: 'Cảm ơn nhóm, hẹn dịp khác.',
    })))?.ok);
    assert.ok((await saveConnectionMail(db('C'), IDS.C, cr, 'reject', mail([IDS.A, IDS.B, IDS.C], 'Cảm ơn nhóm, hẹn dịp khác.')))?.ok);

    // UC1: tải proposal lỗi -> gỡ hẳn yêu cầu vừa gửi (người khác không gỡ được)
    const tmp = await createConnectionRequest(db('A'), user('A'), createConnectionSchema.parse({
      problemId: ctx.p2, applicantType: 'team', teamId: ctx.teamA, technicalProposal: 'Ý tưởng thử gỡ yêu cầu vừa gửi.', ttlDays: ttlDefault,
    }), ttl);
    assert.ok(tmp?.ok, tmp?.error);
    assert.ok((await discardConnectionRequest(db('B'), tmp!.id!))?.error, 'chỉ người gửi gỡ được');
    assert.ok((await discardConnectionRequest(db('A'), tmp!.id!))?.ok);
    assert.equal(await reads.getConnection(as('A'), tmp!.id!), null);

    // UC2: doanh nghiệp mời nhóm sở hữu sản phẩm vào bài toán của mình; email bắt buộc, kèm bản sao cho doanh nghiệp
    const inv = await createConnectionRequest(db('C'), user('C'), createConnectionSchema.parse({
      problemId: ctx.p2, itemId: ctx.item, message: `Mời nhóm cùng giải bài toán chatbot ${RUN}.`, ttlDays: ttlDefault,
    }), ttl);
    assert.ok(inv?.ok, inv?.error);
    assert.ok((await saveConnectionMail(db('C'), IDS.C, inv!.id!, 'request', mail([IDS.A, IDS.B, IDS.C])))?.ok);
    let invite = (await reads.getConnection(as('B'), inv!.id!))!.connection;
    assert.deepEqual([invite.initiator, invite.problemId, invite.productId, invite.student.groupId, invite.status],
      ['company', ctx.p2, ctx.item, ctx.teamA, 'pending'], 'lời mời gắn bài toán + sản phẩm, bên nhận là nhóm sở hữu');

    // UC3: chỉ trưởng nhóm đồng ý; thông tin nhóm + email đồng ý gửi doanh nghiệp
    assert.ok((await respondConnection(db('B'), respondConnectionSchema.parse({ id: inv!.id!, decision: 'accept' })))?.error,
      'thành viên thường chỉ xem');
    const teamInfo = `Nhóm AI ${RUN}: 2 thành viên, đã làm chatbot tư vấn tuyển sinh.`;
    const ok = await respondConnection(db('A'), respondConnectionSchema.parse({ id: inv!.id!, decision: 'accept', teamInfo }));
    assert.ok(ok?.ok, ok?.error);
    assert.match((await saveConnectionMail(db('B'), IDS.B, inv!.id!, 'accept', mail([IDS.C])))?.error ?? '', /vừa phản hồi/);
    assert.ok((await saveConnectionMail(db('A'), IDS.A, inv!.id!, 'accept', mail([IDS.C, IDS.A, IDS.B])))?.ok);
    invite = (await reads.getConnection(as('C'), inv!.id!))!.connection;
    assert.deepEqual([invite.status, invite.teamInfo], ['in_progress', teamInfo]);
    assert.deepEqual(invite.mails?.map((m) => m.kind), ['request', 'accept']);

    // UC2 + UC3: lời mời tới sinh viên đăng sản phẩm cá nhân; sinh viên từ chối kèm email (email làm ghi chú lý do)
    const solo = await createConnectionRequest(db('C'), user('C'), createConnectionSchema.parse({
      problemId: ctx.p3, itemId: ctx.solo, message: `Mời bạn cùng giải bài toán thị giác ${RUN}.`, ttlDays: ttlDefault,
    }), ttl);
    assert.ok(solo?.ok, solo?.error);
    assert.equal((await reads.getConnection(as('X'), solo!.id!))?.connection.student.studentId, IDS.X);
    const note = 'Em cảm ơn quý doanh nghiệp, hiện em chưa thể tham gia.';
    assert.ok((await respondConnection(db('X'), respondConnectionSchema.parse({
      id: solo!.id!, decision: 'reject', reasonOptionId: firstReason('connection_rejection'), reasonNote: note,
    })))?.ok);
    assert.ok((await saveConnectionMail(db('X'), IDS.X, solo!.id!, 'reject', mail([IDS.C, IDS.X], note)))?.ok);
    got = (await reads.getConnection(as('C'), solo!.id!))!.connection;
    assert.deepEqual([got.status, got.rejectNote, got.mails?.at(-1)?.kind], ['rejected', note, 'reject']);
  });
});

// ================================================================== 5. Thông báo, spam, dữ liệu khởi động
describe('Thông báo, spam và dữ liệu khởi động', () => {
  test('Đếm chưa đọc, đánh dấu đã đọc tất cả', async () => {
    assert.ok((await reads.countUnread(as('C'))) > 0);
    assert.ok((await markNotificationsRead(db('C'), 'all'))?.ok);
    assert.equal(await reads.countUnread(as('C')), 0);
    assert.equal(await reads.countUnread(guest()), 0);
  });

  test('B-08: giảng viên quét và xem báo cáo spam; sinh viên không xem được', async () => {
    assert.ok((await scanSpam(db('L')))?.ok);
    const list = await reads.listSpamReports(as('L'), null);
    assert.ok(Array.isArray(list));
    if (list.length) {
      const open = list.find((r: { status: string }) => r.status === 'open') as { id: string } | undefined;
      if (open) assert.ok((await resolveSpamReport(db('L'), open.id, 'dismissed'))?.ok);
    }
    await assert.rejects(reads.listSpamReports(as('A'), null), /quyền/);
  });

  test('bootstrap: phiên + nhóm + kết nối của tôi; khách nhận null', async () => {
    const snap = await reads.bootstrap(as('A'));
    assert.deepEqual(snap?.session, { userId: IDS.A, role: 'student' });
    assert.ok(snap?.entities.groups.some((g) => g.id === ctx.teamA));
    assert.ok(snap?.entities.students.some((s) => s.id === IDS.B), 'thành viên nhóm của tôi');
    assert.ok(snap?.connections.some((c) => c.id === ctx.cr1));
    assert.ok(snap!.ttl.options.length > 0);
    assert.equal(await reads.bootstrap(guest()), null);
    const admin = await reads.bootstrap(as('Q'));
    assert.equal(admin?.session.role, 'admin', 'L-13: admin có vai trò riêng ở frontend');
  });

  test('U-41: trang chủ theo lượng dữ liệu: khách đọc được mức dữ liệu và số liệu', async () => {
    const home = await reads.homeOverview(guest());
    assert.ok(['empty', 'few', 'many'].includes(home.scale));
    assert.equal(await reads.platformScale(guest()), home.scale, 'trang Bài toán / Sản phẩm dùng cùng mức với trang chủ');
    assert.notEqual(home.scale, 'empty', 'test đã tạo bài');
    assert.deepEqual(await reads.homeOverview(as('A')), home, 'mọi người xem nhận cùng số liệu');
    assert.ok(home.stats.connections > 0, 'có kết nối đã chấp nhận');
    assert.ok(home.showcase.some((s) => s.description === 'Giảm 20% tồn kho' && s.weeks >= 1),
      'kết nối hoàn thành được chấm 5 sao là dự án tiêu biểu');
    assert.ok(home.partners.length > 0 && home.partners.length <= 24);
    home.partners.slice(1).forEach((p, i) => assert.ok(home.partners[i].connections >= p.connections, 'nhiều kết nối đứng trước'));
    assert.ok(home.partners.every((p) => p.name && p.shortName && p.connections >= p.completed));
    assert.ok(!JSON.stringify(home).includes('@'), 'không kèm email');
  });
});

// ================================================================== 7. Quản trị tài khoản (L-13)
describe('Quản trị tài khoản', () => {
  test('Admin tìm, lọc tài khoản; giảng viên và sinh viên không xem được', async () => {
    const students = await reads.adminListAccounts(as('Q'), { query: '', role: 'student', status: '', page: 1 });
    assert.ok(students.total >= 1 && students.items.every((a) => a.role === 'student'));
    assert.ok(students.items.length <= students.pageSize);
    const me = await reads.adminListAccounts(as('Q'), { query: 'quan tri q', role: 'admin', status: '', page: 1 });
    assert.ok(me.items.some((a) => a.id === IDS.Q && a.email.length > 0), 'có email đăng nhập');
    await assert.rejects(reads.adminListAccounts(as('L'), { query: '', role: '', status: '', page: 1 }), /quyền/);
    const { error } = await db('L').rpc('admin_list_accounts', {});
    assert.equal(error?.code, '42501', 'database chặn giảng viên');
  });

  test('Admin khóa / mở khóa, sửa MSSV (L-22); không tự khóa mình; không đổi vai trò doanh nghiệp', async () => {
    const lock = await db('Q').rpc('admin_update_account', { p_user: IDS.D, p: { is_active: false } });
    assert.equal(lock.error, null, lock.error?.message);
    const locked = await reads.adminListAccounts(as('Q'), { query: '', role: 'student', status: 'locked', page: 1 });
    assert.ok(locked.items.some((a) => a.id === IDS.D && !a.active));
    assert.equal((await db('Q').rpc('admin_update_account', { p_user: IDS.D, p: { is_active: true } })).error, null);
    const self = await db('Q').rpc('admin_update_account', { p_user: IDS.Q, p: { is_active: false } });
    assert.equal(self.error?.code, '23514');
    const company = await db('Q').rpc('admin_update_account', { p_user: IDS.C, p: { role: 'lecturer' } });
    assert.equal(company.error?.code, '23514');
    const code = String(Date.now()).slice(-9);
    assert.equal((await db('Q').rpc('admin_update_account', { p_user: IDS.X, p: { student_code: code } })).error, null);
    const byCode = await reads.adminListAccounts(as('Q'), { query: code, role: '', status: '', page: 1 });
    assert.deepEqual(byCode.items.map((a) => a.id), [IDS.X]);
    const bad = await db('Q').rpc('admin_update_account', { p_user: IDS.X, p: { student_code: '12ab' } });
    assert.equal(bad.error?.code, '23514');
    const notAdmin = await db('L').rpc('admin_update_account', { p_user: IDS.D, p: { is_active: false } });
    assert.equal(notAdmin.error?.code, '42501');
  });
});
