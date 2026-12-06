// Kiểm thử backend giai đoạn 1 (schema v1.1 tables + logic) qua đúng các hàm Server Action / trang gọi
// (lib/services, lib/queries), với client supabase-js thật -> PostgREST -> PostgreSQL có RLS + trigger của logic.
// Chạy bằng tests/backend/run.sh.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { anonClient, clientAs, IDS, startProxy, stopProxy } from './harness';
import { formToObject } from '@/lib/validation/form';
import {
  createConnectionSchema, endConnectionSchema, portfolioItemSchema, problemSchema, registerSchema, respondConnectionSchema, reviewSchema,
} from '@/lib/validation/schemas';
import {
  createTeam, joinTeamByCode, leaveTeam, respondTeamInvitation, setTeamJoinCode, teamMemberOp, updateProfile, upsertCompany,
} from '@/lib/services/accounts';
import {
  createPortfolioItem, createProblem, deletePost, markNotificationsRead, resubmitPost, reviewPost, setPostHidden, updatePost,
} from '@/lib/services/posts';
import {
  completeMilestone, createConnectionRequest as createCR, endConnection, recordAttachment, respondConnection, withdrawConnection,
} from '@/lib/services/connections';
import { getConnectionTtlOptions, listReasonOptions, listTags } from '@/lib/queries/catalog';
import { getPortfolioItem, getProblem, listOpenCompanyProblems, searchPortfolio, searchProblems } from '@/lib/queries/posts';
import { getConnection, listConnections } from '@/lib/queries/connections';
import { getConnectionBoard, getPublishBoard } from '@/lib/queries/tracking';
import { getStaffDashboard } from '@/lib/queries/dashboard';
import { getTeam, getTeamEngagements, getTeamJoinCode, listMyInvitations, listMyLeaderTeams, searchStudents } from '@/lib/queries/teams';
import { countUnreadNotifications, listNotifications } from '@/lib/queries/notifications';
import { getMyCompany } from '@/lib/queries/companies';

const fd = (entries: Array<[string, string]>) => {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
};
const A = () => clientAs('A');
const B = () => clientAs('B');
const A2 = () => clientAs('A2');
const C = () => clientAs('C');
const C2 = () => clientAs('C2');
const D = () => clientAs('D');
const L = () => clientAs('L');

const X = () => clientAs('X');
const ROLE = { A: 'student', B: 'student', A2: 'student', D: 'student', X: 'student', C: 'company', C2: 'company' } as const;
const TTL = [3, 7, 14, 30];
// gọi service như createConnectionRequestAction: người gửi + danh sách thời hạn từ SystemSetting
const createConnectionRequest = (db: ReturnType<typeof clientAs>, id: string, input: Parameters<typeof createCR>[2]) => {
  const who = (Object.keys(IDS) as Array<keyof typeof IDS>).find((k) => IDS[k] === id)!;
  return createCR(db, { id, role: ROLE[who as keyof typeof ROLE] }, input, TTL);
};

const ctx: Record<string, string> = {};
const tag: Record<string, number> = {};
const reason: Record<string, number> = {};
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000 + 7 * 3600_000).toISOString().slice(0, 10);

before(async () => {
  await startProxy();
  for (const t of await listTags(A())) tag[t.slug] = t.id;
  for (const ctxName of ['post_rejection', 'connection_rejection', 'connection_cancellation'] as const) {
    for (const r of await listReasonOptions(A(), ctxName)) reason[`${ctxName}.${r.code}`] = r.id;
  }
});
after(stopProxy);

describe('Tài khoản, doanh nghiệp, nhóm', () => {
  test('Zod đăng ký: chỉ student/company; phải đồng ý điều khoản; doanh nghiệp có thể khai tên công ty', () => {
    assert.equal(registerSchema.safeParse({ role: 'admin', full_name: 'X', email: 'x@a.vn', password: '123456', accepted_terms: 'on' }).success, false);
    const noTerms = registerSchema.safeParse(formToObject(fd([['role', 'student'], ['full_name', 'A'], ['email', 'a@a.vn'], ['password', '123456']])));
    assert.match(noTerms.error?.issues[0]?.message ?? '', /đồng ý điều khoản/);
    const c = registerSchema.safeParse(formToObject(fd([
      ['role', 'company'], ['full_name', 'Trần C'], ['email', 'c@c.vn'], ['password', '123456'], ['company_name', 'MoMo'],
      ['website', 'https://momo.vn'], ['accepted_terms', 'on'],
    ])));
    assert.ok(c.success && c.data.role === 'company' && c.data.company_name === 'MoMo');
  });

  test('Hồ sơ doanh nghiệp: tạo, cập nhật, sinh viên không tạo được', async () => {
    const res = await upsertCompany(C(), IDS.C, { name: 'Công ty Cổ phần C', contact_email: 'lienhe@c.vn', phone: '(+84) 28 1234 5678',
      website: 'https://c.vn', representative_name: 'Trần Văn C', representative_title: 'Giám đốc kỹ thuật' });
    assert.ok(res?.ok, res?.error);
    assert.ok((await upsertCompany(C(), IDS.C, { name: 'Công ty Cổ phần C (sửa)', contact_email: 'lienhe@c.vn',
      representative_name: 'Trần Văn C', representative_title: 'Giám đốc kỹ thuật' }))?.ok, 'lần 2 là cập nhật, form gửi đủ mọi ô');
    assert.equal((await getMyCompany(C(), IDS.C))?.name, 'Công ty Cổ phần C (sửa)');
    assert.ok((await upsertCompany(C2(), IDS.C2, { name: 'MoMo', contact_email: 'hr@momo.vn' }))?.ok, 'tên 4 ký tự hợp lệ');
    assert.match((await upsertCompany(A(), IDS.A, { name: 'SV lập công ty', contact_email: 'a@a.vn' }))?.error ?? '', /doanh nghiệp/);
  });

  test('Hồ sơ cá nhân: chỉ sửa cột cho phép', async () => {
    assert.ok((await updateProfile(A(), IDS.A, { full_name: 'Sinh viên A', headline: 'KTPM K19', contact_email: 'a@gmail.com', phone: '0901 234 567' }))?.ok);
    assert.match((await updateProfile(A(), IDS.A, { full_name: 'A', phone: 'abc' }))?.error ?? '', /chưa đạt|Số điện thoại/);
  });

  test('Nhóm: tạo, mời, nhận lời, từ chối, tìm theo tên không dấu/MSSV', async () => {
    const t = await createTeam(A(), IDS.A, { name: 'Nhóm AI UIT', description: 'Nghiên cứu AI' });
    ctx.teamA = t!.id!;
    assert.ok((await searchStudents(A(), 'sinh vien b')).some((p) => p.id === IDS.B), 'tìm không dấu');
    assert.ok((await searchStudents(A(), '24520009')).some((p) => p.id === IDS.D), 'tìm theo MSSV');
    assert.ok((await teamMemberOp(A(), IDS.A, 'invite', ctx.teamA, IDS.B))?.ok);
    assert.ok((await teamMemberOp(A(), IDS.A, 'invite', ctx.teamA, IDS.D))?.ok);
    assert.match((await teamMemberOp(A(), IDS.A, 'invite', ctx.teamA, IDS.B))?.error ?? '', /đang chờ/);
    assert.match((await teamMemberOp(A(), IDS.A, 'invite', ctx.teamA, IDS.C))?.error ?? '', /sinh viên/);
    assert.equal((await listMyInvitations(B(), IDS.B))[0]?.StudentTeam?.name, 'Nhóm AI UIT');
    assert.ok((await respondTeamInvitation(B(), IDS.B, ctx.teamA, true))?.ok);
    assert.ok((await respondTeamInvitation(D(), IDS.D, ctx.teamA, false))?.ok);
    assert.match((await teamMemberOp(B(), IDS.B, 'invite', ctx.teamA, IDS.A2))?.error ?? '', /trưởng nhóm/);
    const team = await getTeam(B(), ctx.teamA);
    assert.equal(team?.TeamMember.filter((m) => m.membership_status === 'active').length, 2);
    assert.match((await leaveTeam(A(), IDS.A, ctx.teamA))?.error ?? '', /chuyển quyền/);
    ctx.teamA2 = (await createTeam(A2(), IDS.A2, { name: 'Nhóm Web A2' }))!.id!;
    assert.deepEqual((await listMyLeaderTeams(A(), IDS.A)).map((x) => x.id), [ctx.teamA]);
  });

  test('Mã tham gia nhóm: trưởng nhóm bật/tắt, sinh viên vào bằng mã, người ngoài không xem được mã', async () => {
    assert.ok((await setTeamJoinCode(A(), ctx.teamA, true))?.ok);
    const code = await getTeamJoinCode(A(), ctx.teamA);
    assert.match(code ?? '', /^UIT-[A-Z0-9]{8}$/);
    assert.equal(await getTeamJoinCode(B(), ctx.teamA), null, 'thành viên thường không xem được mã');
    assert.ok((await setTeamJoinCode(B(), ctx.teamA, false))?.error);
    assert.match((await joinTeamByCode(X(), 'UIT-SAIMA1'))?.error ?? '', /không hợp lệ/);
    assert.equal((await joinTeamByCode(X(), code!.toLowerCase()))?.id, ctx.teamA);
    assert.ok((await leaveTeam(X(), IDS.X, ctx.teamA))?.ok, 'thành viên tự rời nhóm');
    assert.ok((await setTeamJoinCode(A(), ctx.teamA, false))?.ok);
    assert.match((await joinTeamByCode(X(), code!))?.error ?? '', /không hợp lệ/, 'tắt mã -> mã cũ hết dùng được');
  });
});

describe('Chức năng 2 — Tạo/Thêm project/product/paper', () => {
  test('Form hợp lệ -> chờ duyệt, ghi nhãn/tác giả/liên kết/kết quả nổi bật', async () => {
    const parsed = portfolioItemSchema.safeParse(formToObject(fd([
      ['post_type', 'project'], ['team_id', ctx.teamA], ['title', 'Chatbot trí tuệ nhân tạo hỗ trợ tuyển sinh'],
      ['summary', 'Chatbot trả lời câu hỏi tuyển sinh dùng mô hình ngôn ngữ lớn'],
      ['description', 'Hệ thống hỏi đáp tuyển sinh dùng RAG trên tài liệu quy chế, triển khai trên web của trường.'],
      ['project_form', 'graduation_project'], ['advisor_id', IDS.L], ['started_on', '2026-02-01'], ['finished_on', '2026-06-30'],
      ['links', 'Mã nguồn | https://github.com/uit/chatbot\nhttps://edubot.demo.vn'], ['highlights', '92% | Độ chính xác\n40ms | Độ trễ'],
      ['tag_ids', String(tag['tri-tue-nhan-tao'])], ['tag_ids', String(tag['python'])],
      ['member_ids', IDS.A], ['member_ids', IDS.B],
    ]), ['tag_ids', 'member_ids']));
    assert.ok(parsed.success, JSON.stringify(parsed.error?.issues));
    const res = await createPortfolioItem(A(), parsed.data);
    assert.ok(res?.ok, res?.error);
    ctx.project = res!.id!;
    const it = await getPortfolioItem(A(), ctx.project);
    assert.equal(it?.review_status, 'pending_review');
    assert.equal(it?.latestReview?.submission_no, 1);
    assert.equal(it?.PostTag.length, 2);
    assert.equal(it?.item.ItemMember.length, 2);
    assert.equal(it?.item.advisor?.full_name, 'Giảng viên L');
    assert.equal((it?.item.links as unknown[]).length, 2);
    assert.deepEqual(it?.PostContentItem.map((c) => c.metric_value), ['92%', '40ms']);
    assert.match(it?.post_code ?? '', /^P\d{6}$/);
  });

  test('Product thuộc project; paper đứng riêng; lỗi tiếng Việt khi sai', async () => {
    const product = await createPortfolioItem(A(), portfolioItemSchema.parse({ post_type: 'product', team_id: ctx.teamA, parent_id: ctx.project,
      title: 'EduBot bản demo', summary: 'Bản chạy thử của chatbot tuyển sinh', description: 'Bản demo triển khai trên máy chủ của khoa, hỏi đáp theo thời gian thực.' }));
    assert.ok(product?.ok, product?.error);
    ctx.product = product!.id!;
    const paper = await createPortfolioItem(A(), portfolioItemSchema.parse({ post_type: 'paper', team_id: ctx.teamA,
      title: 'Đánh giá RAG cho hỏi đáp', summary: 'Bài báo đánh giá kiến trúc RAG', description: 'Bài báo trình bày cách đánh giá chất lượng câu trả lời của hệ thống RAG.',
      paper_application: 'Tư vấn tuyển sinh' }));
    ctx.paper = paper!.id!;
    const bad = await createPortfolioItem(A(), portfolioItemSchema.parse({ post_type: 'product', team_id: ctx.teamA, title: 'Tác giả lạ',
      summary: 'Tác giả đã từ chối lời mời', description: 'Thêm tác giả không phải thành viên đang hoạt động của nhóm.', member_ids: [IDS.D] }));
    assert.match(bad?.error ?? '', /thành viên đang hoạt động/);
    const missing = portfolioItemSchema.safeParse({ post_type: 'project', team_id: ctx.teamA, title: '', summary: 'ngắn', description: 'ngắn' });
    assert.equal(missing.success, false);
    assert.ok(missing.error!.issues.length >= 3);
    assert.equal(await getPortfolioItem(C(), ctx.project), null, 'bài chờ duyệt không lộ cho người khác');
  });
});

describe('Chức năng 3 — Tạo/Thêm bài toán', () => {
  test('Form hợp lệ -> chờ duyệt, ghi yêu cầu/bàn giao/quyền lợi', async () => {
    const parsed = problemSchema.safeParse(formToObject(fd([
      ['title', 'Tối ưu hóa mô hình LLM trên thiết bị biên'], ['summary', 'Chạy mô hình ngôn ngữ trên thiết bị IoT bộ nhớ thấp'],
      ['description', 'Doanh nghiệp cần chạy mô hình ngôn ngữ trên thiết bị biên với bộ nhớ dưới 2GB.'],
      ['collaboration_type', 'research_funded'], ['deadline_on', inDays(60)], ['team_size_min', '3'], ['team_size_max', '5'],
      ['funding_amount_vnd', '50000000'], ['estimated_duration_days', '90'], ['extra.background', 'Thiết bị IoT tại nhà máy'],
      ['requirements', 'Thành thạo PyTorch\nHiểu lượng tử hóa | INT4/INT8'], ['deliverables', 'Mô hình lượng tử hóa'], ['benefits', 'Kinh phí 50 triệu'],
      ['tag_ids', String(tag['tri-tue-nhan-tao'])],
    ]), ['tag_ids']));
    assert.ok(parsed.success, JSON.stringify(parsed.error?.issues));
    const res = await createProblem(C(), parsed.data);
    assert.ok(res?.ok, res?.error);
    ctx.p1 = res!.id!;
    const p = await getProblem(C(), ctx.p1);
    assert.equal(p?.review_status, 'pending_review');
    assert.equal(p?.PostContentItem.length, 4);
    assert.equal(p?.PostContentItem.find((c) => c.title === 'Hiểu lượng tử hóa')?.description, 'INT4/INT8');
    assert.deepEqual(p?.problem.extra, { background: 'Thiết bị IoT tại nhà máy' });
    ctx.p3 = (await createProblem(C(), problemSchema.parse({ title: 'Hệ thống gợi ý sản phẩm thương mại điện tử', summary: 'Gợi ý sản phẩm cho sàn TMĐT',
      description: 'Xây dựng hệ thống gợi ý sản phẩm dựa trên lịch sử mua hàng của khách hàng.', collaboration_type: 'internship',
      deadline_on: inDays(30), tag_ids: [tag['web-mobile']] })))!.id!;
    ctx.p2 = (await createProblem(C2(), problemSchema.parse({ title: 'Phân tích dữ liệu khách hàng thân thiết', summary: 'Phân khúc khách hàng thân thiết',
      description: 'Phân tích hành vi mua sắm để đề xuất chương trình khách hàng thân thiết.', collaboration_type: 'research_unfunded',
      deadline_on: inDays(45), estimated_duration_days: 45 })))!.id!;
  });

  test('Thiếu thông tin / thời hạn quá khứ báo lỗi; sinh viên không đăng được', async () => {
    const bad = problemSchema.safeParse({ title: 'A', summary: 'ngắn', description: 'ngắn', collaboration_type: 'x', deadline_on: inDays(-1) });
    assert.equal(bad.success, false);
    assert.match(bad.error!.issues.map((i) => i.message).join('|'), /Tiêu đề từ 3 đến 250 ký tự/);
    assert.equal(problemSchema.safeParse({ title: 'Bài toán hợp lệ', summary: 'Tóm tắt đủ dài', description: 'Mô tả đủ dài để vượt qua kiểm tra ba mươi ký tự.',
      collaboration_type: 'other', deadline_on: inDays(-1) }).success, false, 'thời hạn trong quá khứ');
    const st = await createProblem(A(), problemSchema.parse({ title: 'SV đăng bài toán', summary: 'Sinh viên không được đăng',
      description: 'Sinh viên không có hồ sơ doanh nghiệp nên phải bị chặn bởi RPC.', collaboration_type: 'other', deadline_on: inDays(5) }));
    assert.match(st?.error ?? '', /hồ sơ doanh nghiệp/);
  });
});

describe('Duyệt bài + bảng theo dõi publish', () => {
  test('Giảng viên duyệt/từ chối có lý do; sinh viên không duyệt được', async () => {
    assert.equal(reviewSchema.safeParse({ postId: ctx.p1, decision: 'reject', allowResubmit: 'on' }).success, false);
    assert.match((await reviewPost(A(), { postId: ctx.p1, decision: 'approve', allowResubmit: true }))?.error ?? '', /chờ duyệt/, 'RLS: sinh viên không sửa được PostReview');
    for (const id of [ctx.p1, ctx.p2, ctx.p3, ctx.project]) {
      assert.ok((await reviewPost(L(), { postId: id, decision: 'approve', allowResubmit: true }))?.ok);
    }
    assert.ok((await reviewPost(L(), { postId: ctx.product, decision: 'reject', reasonOptionId: reason['post_rejection.insufficient_evidence'],
      reasonNote: 'Thiếu ảnh demo', allowResubmit: true }))?.ok);
    assert.ok((await reviewPost(L(), { postId: ctx.paper, decision: 'reject', reasonOptionId: reason['post_rejection.duplicate_topic'],
      reasonNote: 'Trùng đề tài', allowResubmit: false }))?.ok);
  });

  test('Bảng publish của sinh viên: đã đăng / bị từ chối (kèm lý do) / được gửi lại hay không', async () => {
    const board = await getPublishBoard(A(), { id: IDS.A, role: 'student' });
    const byId = new Map(board.map((r) => [r.id, r]));
    assert.equal(byId.get(ctx.project)?.statusLabel, 'Đã đăng');
    assert.equal(byId.get(ctx.product)?.status, 'rejected');
    assert.equal(byId.get(ctx.product)?.reason, 'Chưa đủ minh chứng thực nghiệm/thiếu số liệu — Thiếu ảnh demo');
    assert.equal(byId.get(ctx.product)?.canResubmit, true);
    assert.equal(byId.get(ctx.paper)?.canResubmit, false);
    assert.deepEqual((await getPublishBoard(A(), { id: IDS.A, role: 'student' }, 'rejected')).map((r) => r.id).sort(), [ctx.paper, ctx.product].sort());
    const cBoard = await getPublishBoard(C(), { id: IDS.C, role: 'company' });
    assert.equal(cBoard.length, 2);
  });

  test('Sửa bài bị từ chối rồi gửi duyệt lại (lần gửi 02); sửa bài đã đăng giữ nguyên trạng thái', async () => {
    const res = await updatePost(A(), ctx.product, portfolioItemSchema.parse({ post_type: 'product', team_id: ctx.teamA, parent_id: ctx.project,
      title: 'EduBot bản demo', summary: 'Bản chạy thử kèm ảnh demo đầy đủ', description: 'Bản demo triển khai trên máy chủ của khoa, hỏi đáp theo thời gian thực.' }), 'item');
    assert.ok(res?.ok, res?.error);
    assert.equal((await getPortfolioItem(A(), ctx.product))?.review_status, 'rejected', 'sửa không tự gửi duyệt');
    assert.ok((await resubmitPost(A(), IDS.A, ctx.product))?.ok);
    assert.equal((await getPortfolioItem(A(), ctx.product))?.latestReview?.submission_no, 2);
    assert.match((await resubmitPost(A(), IDS.A, ctx.product))?.error ?? '', /đang chờ duyệt/);
    assert.match((await resubmitPost(A(), IDS.A, ctx.paper))?.error ?? '', /không cho phép gửi duyệt lại/);
    assert.ok((await reviewPost(L(), { postId: ctx.product, decision: 'approve', allowResubmit: true }))?.ok);
    const edit = await updatePost(A(), ctx.project, portfolioItemSchema.parse({ post_type: 'project', team_id: ctx.teamA,
      title: 'Chatbot trí tuệ nhân tạo hỗ trợ tuyển sinh', summary: 'Chatbot trả lời câu hỏi tuyển sinh, bản cập nhật',
      description: 'Hệ thống hỏi đáp tuyển sinh dùng RAG trên tài liệu quy chế, triển khai trên web của trường.', advisor_id: IDS.L,
      tag_ids: [tag['tri-tue-nhan-tao'], tag['python']], member_ids: [IDS.A, IDS.B] }), 'item');
    assert.ok(edit?.ok, edit?.error);
    const pj = await getPortfolioItem(C(), ctx.project);
    assert.equal(pj?.review_status, 'approved');
    assert.equal(pj?.summary, 'Chatbot trả lời câu hỏi tuyển sinh, bản cập nhật');
    assert.ok((await updatePost(B(), ctx.project, portfolioItemSchema.parse({ post_type: 'project', team_id: ctx.teamA, title: 'B sửa bài của A',
      summary: 'Thành viên khác sửa', description: 'Thành viên không phải người đăng thì không sửa được bài.' }), 'item'))?.error);
  });
});

describe('Chức năng 9 — Tìm kiếm theo lĩnh vực', () => {
  test('Lọc nhãn, từ khóa có/không dấu, loại bài', async () => {
    const items = await searchPortfolio(C(), { tagIds: [tag['tri-tue-nhan-tao']] });
    assert.deepEqual(items.rows.map((r) => r.id), [ctx.project]);
    assert.equal(items.rows[0].item?.StudentTeam?.name, 'Nhóm AI UIT');
    assert.equal(items.rows[0].PostTag.length, 2, 'vẫn đủ nhãn để hiển thị');
    assert.deepEqual((await searchProblems(A(), { tagIds: [tag['tri-tue-nhan-tao']] })).rows.map((r) => r.id), [ctx.p1]);
    assert.equal((await searchProblems(A(), { tagIds: [tag['tri-tue-nhan-tao'], tag['web-mobile']] })).total, 2);
    assert.equal((await searchProblems(A(), {})).total, 3);
    const a = await searchPortfolio(C(), { q: 'trí tuệ nhân tạo' });
    const b = await searchPortfolio(C(), { q: 'tri tue nhan tao' });
    assert.equal(a.total, 1);
    assert.deepEqual(a.rows.map((r) => r.id), b.rows.map((r) => r.id));
    assert.equal((await searchPortfolio(C(), { type: 'product' })).rows[0]?.id, ctx.product);
    assert.equal((await searchProblems(A(), { q: '%) or 1=1 --' })).total, 0);
    const p1 = (await searchProblems(A(), { q: 'LLM' })).rows[0];
    assert.equal(p1.problem?.Company?.name, 'Công ty Cổ phần C (sửa)');
    assert.equal((await searchProblems(anonClient(), {})).total, 3, 'khách xem được bài toán đã duyệt (policy anon của logic)');
  });
});

describe('Chức năng 7, 8 — Trang chi tiết', () => {
  test('Chi tiết sản phẩm: nhóm, thành viên, project cha/con', async () => {
    const it = await getPortfolioItem(C(), ctx.project);
    assert.equal(it?.item.StudentTeam?.TeamMember.filter((m) => m.membership_status === 'active').length, 2);
    assert.deepEqual(it?.children.map((c) => c.id), [ctx.product]);
    assert.equal((await getPortfolioItem(C(), ctx.product))?.parent?.id, ctx.project);
    assert.equal(await getPortfolioItem(C(), ctx.paper), null, 'bài bị từ chối không lộ');
  });
  test('Chi tiết bài toán: doanh nghiệp đăng, đại diện, nội dung', async () => {
    const p = await getProblem(A(), ctx.p1);
    assert.equal(p?.problem.Company?.representative_name, 'Trần Văn C');
    assert.equal(p?.problem.funding_amount_vnd, 50000000);
    assert.equal(p?.PostTag[0]?.Tag?.slug, 'tri-tue-nhan-tao');
  });
});

describe('Chức năng 4 — Gửi yêu cầu kết nối (nhóm / cá nhân, 2 chiều)', () => {
  test('Thời hạn phản hồi từ SystemSetting', async () => {
    assert.deepEqual(await getConnectionTtlOptions(A()), { options: [3, 7, 14, 30], defaultDays: 7 });
  });

  test('Trưởng nhóm gửi theo nhóm kèm đề xuất + liên kết proposal', async () => {
    const parsed = createConnectionSchema.parse(formToObject(fd([
      ['problemId', ctx.p1], ['applicantType', 'team'], ['teamId', ctx.teamA], ['itemId', ctx.project],
      ['message', 'Nhóm muốn thực hiện bài toán'], ['technicalProposal', 'Lượng tử hóa 4-bit'], ['ttlDays', '7'],
      ['attachmentUrl', 'https://drive.google.com/proposal'],
    ])));
    const res = await createConnectionRequest(A(), IDS.A, parsed);
    assert.ok(res?.ok && !res.error, res?.error);
    ctx.cr1 = res!.id!;
    assert.match((await createConnectionRequest(A(), IDS.A, parsed))?.error ?? '', /đang chờ phản hồi/);
    const c = await getConnection(C(), ctx.cr1);
    assert.equal(c?.status, 'pending');
    assert.equal(c?.technical_proposal, 'Lượng tử hóa 4-bit');
    assert.equal(c?.item?.title, 'Chatbot trí tuệ nhân tạo hỗ trợ tuyển sinh');
    assert.equal(c?.Attachment[0]?.external_url, 'https://drive.google.com/proposal');
    assert.equal(c?.ConnectionParticipant.length, 0, 'người tham gia chỉ được tạo khi đồng ý');
  });

  test('Thành viên thường gửi được thay mặt nhóm; thời hạn sai / tệp sai đường dẫn bị chặn', async () => {
    const byMember = await createConnectionRequest(B(), IDS.B, { problemId: ctx.p3, applicantType: 'team', teamId: ctx.teamA, ttlDays: 30 });
    assert.ok(byMember?.ok, byMember?.error);
    ctx.cr3 = byMember!.id!;
    assert.match((await createConnectionRequest(A(), IDS.A, { problemId: ctx.p2, applicantType: 'team', teamId: ctx.teamA, ttlDays: 5 }))?.error ?? '', /Thời hạn/);
    assert.match((await createConnectionRequest(A2(), IDS.A2, { problemId: ctx.p2, applicantType: 'team', teamId: ctx.teamA, ttlDays: 7 }))?.error ?? '', /thành viên nhóm/);
    assert.match((await recordAttachment(A(), IDS.A, { target: 'connection', targetId: ctx.cr1, kind: 'proposal',
      storagePath: `${ctx.p1}/abc-hack.pdf`, fileName: 'hack.pdf', mimeType: 'application/pdf', sizeBytes: 10, isPublic: false }))?.error ?? '', /không khớp/);
    const ok = await recordAttachment(A(), IDS.A, { target: 'connection', targetId: ctx.cr1, kind: 'proposal',
      storagePath: `${ctx.cr1}/0b7c1f2e-proposal.pdf`, fileName: 'proposal.pdf', mimeType: 'application/pdf', sizeBytes: 2048, isPublic: false });
    assert.ok(ok?.ok, ok?.error);
    const exe = await recordAttachment(A(), IDS.A, { target: 'connection', targetId: ctx.cr1, kind: 'proposal',
      storagePath: `${ctx.cr1}/x-virus.exe`, fileName: 'virus.exe', mimeType: 'application/x-msdownload', sizeBytes: 10, isPublic: false });
    assert.match(exe?.error ?? '', /không được phép/);
  });

  test('Kết nối cá nhân + nhóm khác cùng bài toán', async () => {
    const d = await createConnectionRequest(D(), IDS.D, { problemId: ctx.p1, applicantType: 'individual', message: 'Em muốn tham gia cá nhân', ttlDays: 3 });
    assert.ok(d?.ok, d?.error);
    ctx.crD = d!.id!;
    ctx.crA2 = (await createConnectionRequest(A2(), IDS.A2, { problemId: ctx.p1, applicantType: 'team', teamId: ctx.teamA2, ttlDays: 3 }))!.id!;
    assert.equal(await getConnection(A2(), ctx.cr1), null);
  });

  test('Doanh nghiệp mời sinh viên cá nhân / mời nhóm (thư ngỏ >= 10 ký tự)', async () => {
    assert.match((await createConnectionRequest(C2(), IDS.C2, { problemId: ctx.p2, applicantType: 'individual', applicantId: IDS.D, message: 'Ngắn', ttlDays: 7 }))?.error ?? '', /10 ký tự/);
    assert.match((await createConnectionRequest(C(), IDS.C, { problemId: ctx.p2, applicantType: 'individual', applicantId: IDS.D,
      message: 'Mời bằng bài toán của công ty khác', ttlDays: 7 }))?.error ?? '', /doanh nghiệp đăng bài toán/);
    ctx.invD = (await createConnectionRequest(C2(), IDS.C2, { problemId: ctx.p2, applicantType: 'individual', applicantId: IDS.D,
      message: 'Công ty mời bạn phân tích dữ liệu', ttlDays: 7 }))!.id!;
    ctx.invA = (await createConnectionRequest(C2(), IDS.C2, { problemId: ctx.p2, applicantType: 'team', teamId: ctx.teamA,
      message: 'Công ty mời nhóm phân tích dữ liệu', ttlDays: 14 }))!.id!;
    assert.ok((await listNotifications(A(), 'connection')).some((n) => n.connection_id === ctx.invA));
  });
});

describe('Phản hồi, rút, mốc tiến độ, kết thúc', () => {
  test('Đồng ý -> đang thực hiện, người tham gia, mốc 50/75/100; bài toán không nhận kết nối thứ hai', async () => {
    assert.ok((await respondConnection(A(), { id: ctx.cr1, decision: 'accept' }))?.error, 'phía gửi không tự chấp nhận');
    assert.ok((await respondConnection(C(), { id: ctx.cr1, decision: 'accept' }))?.ok);
    const c = await getConnection(A(), ctx.cr1);
    assert.equal(c?.status, 'in_progress');
    assert.deepEqual(c?.milestones.map((m) => m.target_percent), [50, 75, 100]);
    assert.equal(c?.ConnectionParticipant.length, 4, '2 thành viên + đại diện doanh nghiệp + GVHD');
    assert.ok(c?.ConnectionParticipant.find((p) => p.participant_role === 'company_rep')?.Profile, 'mục Liên hệ có đại diện doanh nghiệp');
    assert.equal(new Date(c!.expected_end_at!).toISOString().slice(0, 10),
      new Date(new Date(c!.started_at!).getTime() + 90 * 86_400_000).toISOString().slice(0, 10), 'hạn dự kiến = bắt đầu + 90 ngày ước lượng');
    assert.equal((await getConnection(D(), ctx.crD))?.status, 'pending', 'logic không tự từ chối yêu cầu khác');
    assert.match((await respondConnection(C(), { id: ctx.crD, decision: 'accept' }))?.error ?? '', /đã có kết nối đang thực hiện/);
  });

  test('Từ chối cần lý do; tối đa 2 đề xuất chờ; 1 đề tài/sinh viên; chỉ người gửi rút', async () => {
    assert.equal(respondConnectionSchema.safeParse({ id: ctx.invD, decision: 'reject' }).success, false);
    assert.match((await respondConnection(D(), { id: ctx.invD, decision: 'reject' }))?.error ?? '', /lý do/);
    assert.ok((await respondConnection(D(), { id: ctx.invD, decision: 'reject', reasonOptionId: reason['connection_rejection.resource_mismatch'], reasonNote: 'Đang thực tập' }))?.ok);
    const second = await createConnectionRequest(D(), IDS.D, { problemId: ctx.p2, applicantType: 'individual', ttlDays: 7 });
    assert.ok(second?.ok, second?.error);
    assert.match((await createConnectionRequest(D(), IDS.D, { problemId: ctx.p3, applicantType: 'individual', ttlDays: 7 }))?.error ?? '', /tối đa/);
    assert.ok((await withdrawConnection(D(), second!.id!))?.ok);
    assert.match((await respondConnection(A(), { id: ctx.invA, decision: 'accept' }))?.error ?? '', /đang tham gia một kết nối khác/);
    assert.ok((await withdrawConnection(C(), ctx.invA))?.error, 'không phải bên gửi');
    assert.ok((await withdrawConnection(A(), ctx.invA))?.error, 'bên nhận không rút được');
    assert.ok((await withdrawConnection(C2(), ctx.invA))?.ok);
    assert.equal((await getConnection(A(), ctx.invA))?.status, 'withdrawn');
  });

  test('Mốc tiến độ theo thứ tự, giải ngân ≤ kinh phí, hoàn thành cần đủ mốc + tên bàn giao', async () => {
    const ms = (await getConnection(C(), ctx.cr1))!.milestones;
    assert.ok((await completeMilestone(A(), { milestoneId: ms[0].id, connectionId: ctx.cr1 }))?.error);
    assert.match((await endConnection(C(), IDS.C, { id: ctx.cr1, outcome: 'completed', deliverableName: 'Mô hình' }))?.error ?? '', /mốc tiến độ/);
    assert.match((await completeMilestone(C(), { milestoneId: ms[1].id, connectionId: ctx.cr1 }))?.error ?? '', /trước đó/);
    assert.ok((await completeMilestone(C(), { milestoneId: ms[0].id, connectionId: ctx.cr1, disbursementVnd: 20_000_000 }))?.ok);
    assert.match((await completeMilestone(C(), { milestoneId: ms[1].id, connectionId: ctx.cr1, disbursementVnd: 40_000_000 }))?.error ?? '', /kinh phí/);
    assert.ok((await completeMilestone(C(), { milestoneId: ms[1].id, connectionId: ctx.cr1 }))?.ok);
    assert.ok((await completeMilestone(C(), { milestoneId: ms[2].id, connectionId: ctx.cr1 }))?.ok);
    assert.ok((await listNotifications(B(), 'connection')).some((n) => n.type === 'connection_progress'), 'báo đạt mốc cho người tham gia');
    assert.equal(endConnectionSchema.safeParse({ id: ctx.cr1, outcome: 'completed' }).success, false);
    assert.ok((await endConnection(A(), IDS.A, endConnectionSchema.parse({ id: ctx.cr1, outcome: 'completed', deliverableName: 'X' })))?.error,
      'sinh viên không bấm hoàn thành');
    const done = await endConnection(C(), IDS.C, endConnectionSchema.parse({ id: ctx.cr1, outcome: 'completed',
      deliverableName: 'Mô hình LLM lượng tử hóa 4-bit', outcomeSummary: 'Giảm 60% bộ nhớ', deliverableUrl: 'https://github.com/uit/llm-edge' }));
    assert.ok(done?.ok && !done.error, done?.error);
    const c = await getConnection(A(), ctx.cr1);
    assert.equal(c?.status, 'completed');
    assert.equal(c?.progress, 100);
    assert.ok(c?.Attachment.some((a) => a.attachment_kind === 'deliverable'));
    assert.equal((await getProblem(A(), ctx.p1))?.problem.solve_status, 'solved');
  });

  test('Phía sinh viên (trưởng nhóm) hủy kết nối có lý do đúng ngữ cảnh -> bài toán mở lại', async () => {
    assert.ok((await respondConnection(C(), { id: ctx.cr3, decision: 'accept' }))?.ok);
    assert.ok((await endConnection(B(), IDS.B, { id: ctx.cr3, outcome: 'cancelled', reasonOptionId: reason['connection_cancellation.other'], reasonNote: 'x' }))?.error,
      'thành viên thường không hủy được');
    assert.match((await endConnection(A(), IDS.A, { id: ctx.cr3, outcome: 'cancelled', reasonOptionId: reason['connection_rejection.other'], reasonNote: 'x' }))?.error ?? '',
      /không thuộc nhóm hủy kết nối/);
    assert.ok((await endConnection(A(), IDS.A, { id: ctx.cr3, outcome: 'cancelled', reasonOptionId: reason['connection_cancellation.scope_disagreement'], reasonNote: 'Không thống nhất phạm vi' }))?.ok);
    assert.equal((await getProblem(A(), ctx.p3))?.problem.solve_status, 'open');
    assert.ok((await listNotifications(C(), 'connection')).some((n) => n.type === 'connection_cancelled'));
    assert.equal((await getTeamEngagements(A(), ctx.teamA)).length, 2);
  });
});

describe('Chức năng 5 — Bảng theo dõi trạng thái kết nối', () => {
  test('Sinh viên: đủ trạng thái, không thấy của người khác', async () => {
    const board = await getConnectionBoard(A(), { id: IDS.A, role: 'student' });
    const st = new Map(board.map((r) => [r.id, r.status]));
    assert.equal(st.get(ctx.cr1), 'completed');
    assert.equal(st.get(ctx.cr3), 'cancelled');
    assert.equal(st.get(ctx.invA), 'withdrawn');
    assert.ok(!st.has(ctx.crA2) && !st.has(ctx.crD));
    assert.equal(board.find((r) => r.id === ctx.cr1)?.progress, 100);
    assert.deepEqual((await getConnectionBoard(D(), { id: IDS.D, role: 'student' })).map((r) => r.status).sort(), ['pending', 'rejected', 'withdrawn']);
  });

  test('Việc cần làm: bên nhận phải phản hồi (doanh nghiệp / trưởng nhóm / sinh viên cá nhân)', async () => {
    ctx.cr4 = (await createConnectionRequest(A(), IDS.A, { problemId: ctx.p3, applicantType: 'team', teamId: ctx.teamA, ttlDays: 7 }))!.id!;
    assert.equal((await getConnectionBoard(C(), { id: IDS.C, role: 'company' })).find((r) => r.id === ctx.cr4)?.needsMyAction, true);
    assert.equal((await getConnectionBoard(A(), { id: IDS.A, role: 'student' })).find((r) => r.id === ctx.cr4)?.needsMyAction, false);
    ctx.invD2 = (await createConnectionRequest(C2(), IDS.C2, { problemId: ctx.p2, applicantType: 'individual', applicantId: IDS.D,
      message: 'Mời bạn lần nữa với đề xuất mới', ttlDays: 7 }))!.id!;
    assert.equal((await getConnectionBoard(D(), { id: IDS.D, role: 'student' })).find((r) => r.id === ctx.invD2)?.needsMyAction, true);
    assert.equal((await getConnectionBoard(C(), { id: IDS.C, role: 'company' }, 'pending')).length, 3);
  });
});

describe('Chức năng 6 — Dashboard quản lý', () => {
  test('Thống kê theo trạng thái, thời gian, tiến độ, hàng đợi duyệt', async () => {
    const d = await getStaffDashboard(L());
    assert.equal(d.connectionStats.total, 9);
    assert.equal(d.connectionStats.byStatus.completed, 1);
    assert.equal(d.connectionStats.byStatus.cancelled, 1);
    assert.equal(d.connectionStats.byStatus.withdrawn, 2);
    assert.equal(d.connectionStats.byStatus.pending, 4);
    assert.equal(d.moderationCount.total, 0);
    const row = d.connections.find((c) => c.id === ctx.cr1)!;
    assert.ok(row.created_at && row.responded_at && row.started_at && row.ended_at);
    assert.equal(row.progress_percent, 100);
    assert.ok(d.fieldInterest.some((f) => f.field_name === 'Trí tuệ nhân tạo' && f.approved_problems === 1));
    assert.equal((await getStaffDashboard(A2())).connectionStats.total, 1, 'sinh viên chỉ thấy phần của mình');
  });
});

describe('Ẩn, xóa, thông báo', () => {
  test('Ẩn bài -> khỏi danh mục; xóa mềm; đánh dấu đã đọc', async () => {
    assert.ok((await setPostHidden(A(), ctx.product, true))?.ok);
    assert.equal((await searchPortfolio(C(), { type: 'product' })).total, 0);
    assert.ok((await setPostHidden(A(), ctx.product, false))?.ok);
    assert.ok((await deletePost(A2(), ctx.product))?.error);
    assert.ok((await deletePost(A(), ctx.product))?.ok);
    assert.equal((await searchPortfolio(C(), { type: 'product' })).total, 0);
    assert.ok((await countUnreadNotifications(C())) > 0);
    assert.ok((await markNotificationsRead(C(), 'all'))?.ok);
    assert.equal(await countUnreadNotifications(C()), 0);
    const company = await getMyCompany(C(), IDS.C);
    assert.deepEqual((await listOpenCompanyProblems(C(), company!.id)).map((p) => p.id), [ctx.p3]);
    assert.ok((await listConnections(C())).length >= 3);
  });
});
