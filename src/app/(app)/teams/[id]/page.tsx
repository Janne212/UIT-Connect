import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getTeam, getTeamEngagements, getTeamJoinCode, listTeamItems, searchStudents } from '@/lib/queries/teams';
import { getMyCompany } from '@/lib/queries/companies';
import { listOpenCompanyProblems } from '@/lib/queries/posts';
import { getAttachmentLimits, getConnectionTtlOptions } from '@/lib/queries/catalog';
import { CONNECTION_STATUS_LABEL, MEMBERSHIP_STATUS_LABEL, POST_TYPE_LABEL, REVIEW_STATUS_LABEL } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import { ActionForm } from '@/components/forms/action-form';
import { ConnectionRequestForm } from '@/components/connections/connection-request-form';
import { Card, Empty, Loading, PageTitle, StatusBadge } from '@/components/ui';
import {
  inviteTeamMemberAction, leaveTeamAction, removeTeamMemberAction, setTeamJoinCodeAction, transferLeaderAction,
} from '../../account-actions';

// Trang nhóm: thành viên, sản phẩm, lịch sử hợp tác.
// Nhóm trưởng mời thành viên (tìm theo tên hoặc MSSV) hoặc bật mã tham gia, thu hồi lời mời, xóa thành viên,
// chuyển nhóm trưởng; thành viên rời nhóm.
// Doanh nghiệp có "Tạo kết nối" để mời nhóm giải bài toán của mình.
export default function TeamPage(props: PageProps<'/teams/[id]'>) {
  return <Suspense fallback={<Loading />}><TeamDetail params={props.params} searchParams={props.searchParams} /></Suspense>;
}

async function TeamDetail({ params, searchParams }: {
  params: PageProps<'/teams/[id]'>['params']; searchParams: PageProps<'/teams/[id]'>['searchParams'];
}) {
  const profile = await requireRole();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const sp = await searchParams;
  const db = await createClient();
  const team = await getTeam(db, id);
  if (!team || team.deleted_at) notFound();

  const rows = team.TeamMember.filter((m) => m.Profile);
  const active = rows.filter((m) => m.membership_status === 'active');
  const invited = rows.filter((m) => m.membership_status === 'invited');
  const me = active.find((m) => m.Profile!.id === profile.id);
  const isLeader = me?.member_role === 'leader';
  const [items, engagements] = await Promise.all([listTeamItems(db, id, !me), getTeamEngagements(db, id)]);
  const q = typeof sp.q === 'string' ? sp.q : '';
  const [candidates, joinCode] = isLeader
    ? await Promise.all([q ? searchStudents(db, q, rows.map((m) => m.Profile!.id)) : Promise.resolve([]), getTeamJoinCode(db, id)])
    : [[], null];

  let invite = null;
  if (profile.role === 'company') {
    const company = await getMyCompany(db, profile.id);
    const [problems, ttl, limits] = await Promise.all([
      company ? listOpenCompanyProblems(db, company.id) : Promise.resolve([]),
      getConnectionTtlOptions(db), getAttachmentLimits(db),
    ]);
    if (problems.length) {
      invite = <ConnectionRequestForm mode="company" teamId={team.id} problemOptions={problems.map((p) => ({ value: p.id, label: p.title }))}
        ttlOptions={ttl.options} defaultTtl={ttl.defaultDays} maxMb={limits.connectionMaxMb} allowedMime={limits.allowedMime}
        targetLabel={`Mời nhóm “${team.name}” giải quyết bài toán của bạn.`} />;
    }
  }
  const ref = (pid: string) => <><input type="hidden" name="teamId" value={team.id} /><input type="hidden" name="profileId" value={pid} /></>;

  return (
    <div className="space-y-6">
      <PageTitle actions={invite}>{team.name}</PageTitle>
      {team.description && <p className="whitespace-pre-line text-sm">{team.description}</p>}

      <section>
        <h2 className="mb-2 font-semibold">Thành viên ({active.length})</h2>
        <ul className="space-y-1 text-sm">
          {active.map((m) => {
            const p = m.Profile!;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-2">
                <span>{p.full_name}{m.member_role === 'leader' && ' (nhóm trưởng)'}</span>
                {p.major && <span className="text-gray-600">· {p.major} {p.cohort}</span>}
                {isLeader && m.member_role !== 'leader' && (
                  <>
                    <ActionForm action={transferLeaderAction} submitLabel="Chuyển nhóm trưởng" className="inline">{ref(p.id)}</ActionForm>
                    <ActionForm action={removeTeamMemberAction} submitLabel="Xóa khỏi nhóm" className="inline" danger>{ref(p.id)}</ActionForm>
                  </>
                )}
                {!isLeader && p.id === profile.id && (
                  <ActionForm action={leaveTeamAction.bind(null, team.id)} submitLabel="Rời nhóm" className="inline" danger />
                )}
              </li>
            );
          })}
        </ul>
        {isLeader && active.length > 1 && <p className="mt-1 text-xs text-gray-600">Nhóm trưởng muốn rời nhóm cần chuyển quyền nhóm trưởng trước.</p>}
      </section>

      {isLeader && (
        <section>
          <h2 className="mb-2 font-semibold">Mời thành viên</h2>
          <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
            <span>Mã tham gia: {joinCode ? <code className="rounded bg-gray-100 px-2 py-1 font-semibold">{joinCode}</code> : <span className="text-gray-600">đang tắt</span>}</span>
            <ActionForm action={setTeamJoinCodeAction.bind(null, team.id, true)} submitLabel={joinCode ? 'Tạo mã mới' : 'Bật mã tham gia'} className="inline" />
            {joinCode && <ActionForm action={setTeamJoinCodeAction.bind(null, team.id, false)} submitLabel="Tắt mã" className="inline" danger />}
          </div>
          {invited.length > 0 && (
            <ul className="mb-3 space-y-1 text-sm">
              {invited.map((m) => (
                <li key={m.Profile!.id} className="flex flex-wrap items-center gap-2">
                  <span>{m.Profile!.full_name}</span>
                  <StatusBadge status="pending" label={MEMBERSHIP_STATUS_LABEL.invited} />
                  <span className="text-xs text-gray-600">hết hạn {formatDate(m.expires_at)}</span>
                  <ActionForm action={removeTeamMemberAction} submitLabel="Thu hồi" className="inline" danger>{ref(m.Profile!.id)}</ActionForm>
                </li>
              ))}
            </ul>
          )}
          <form className="mb-2 flex gap-2">
            <input name="q" defaultValue={q} aria-label="Tên hoặc MSSV" placeholder="Tìm sinh viên theo tên (có/không dấu) hoặc MSSV" className="flex-1 rounded border px-3 py-2 text-sm" />
            <button className="rounded border px-4 text-sm">Tìm</button>
          </form>
          {q && candidates.length === 0 && <p className="text-sm text-gray-600">Không tìm thấy sinh viên phù hợp</p>}
          <ul className="space-y-1 text-sm">
            {candidates.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <span>{c.full_name} <span className="text-gray-600">· {c.student_code} {c.major && `· ${c.major} ${c.cohort ?? ''}`}</span></span>
                <ActionForm action={inviteTeamMemberAction} submitLabel="Gửi lời mời" className="inline">{ref(c.id)}</ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-semibold">Project / Product / Paper</h2>
        {items.length === 0 ? <Empty>Chưa có bài đăng</Empty> : (
          <ul className="space-y-1 text-sm">
            {items.map((i) => (
              <li key={i.id}>
                <Link href={`/portfolio/${i.id}`} className="underline">{i.title}</Link> <span className="text-gray-600">({POST_TYPE_LABEL[i.post_type]})</span>{' '}
                {me && <StatusBadge status={i.review_status} label={REVIEW_STATUS_LABEL[i.review_status]} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Lịch sử hợp tác</h2>
        {engagements.length === 0 ? <Empty>Chưa có hợp tác nào</Empty> : engagements.map((e) => (
          <Card key={e.id}>
            <p className="font-medium">{e.problem_title} — {e.company_name}</p>
            <p className="text-xs text-gray-600">
              {e.status && <StatusBadge status={e.status} label={CONNECTION_STATUS_LABEL[e.status]} />} {formatDate(e.started_at)} – {formatDate(e.ended_at)}
              {e.status === 'in_progress' && ` · Tiến độ ${e.progress_percent ?? 0}%`}
            </p>
          </Card>
        ))}
      </section>
    </div>
  );
}
