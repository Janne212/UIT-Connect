import Link from 'next/link';
import { Suspense } from 'react';
import { requireRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { listMyInvitations, listMyTeams } from '@/lib/queries/teams';
import { formatDate } from '@/lib/utils';
import { ActionForm, Field } from '@/components/forms/action-form';
import { Card, Empty, Loading, PageTitle } from '@/components/ui';
import { createTeamAction, joinTeamByCodeAction, respondInvitationAction } from '../account-actions';

// Nhóm của tôi + lời mời vào nhóm (chấp nhận / từ chối) + tham gia bằng mã + tạo nhóm (người tạo tự động là nhóm trưởng)
export default function TeamsPage() {
  return <Suspense fallback={<Loading />}><Teams /></Suspense>;
}

async function Teams() {
  const profile = await requireRole('student');
  const db = await createClient();
  const [teams, invitations] = await Promise.all([listMyTeams(db, profile.id), listMyInvitations(db, profile.id)]);
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="space-y-4">
        <PageTitle>Nhóm của tôi</PageTitle>
        {invitations.length > 0 && (
          <div>
            <h2 className="mb-2 font-semibold">Lời mời vào nhóm</h2>
            {invitations.map((inv) => (
              <Card key={inv.team_id}>
                <p className="font-medium">{inv.StudentTeam?.name}</p>
                <p className="mb-2 text-xs text-gray-600">Mời bởi {inv.inviter?.full_name} · hết hạn {formatDate(inv.expires_at)}</p>
                <div className="flex gap-2">
                  <ActionForm action={respondInvitationAction} submitLabel="Chấp nhận" className="inline">
                    <input type="hidden" name="teamId" value={inv.team_id} /><input type="hidden" name="decision" value="accept" />
                  </ActionForm>
                  <ActionForm action={respondInvitationAction} submitLabel="Từ chối" className="inline" danger>
                    <input type="hidden" name="teamId" value={inv.team_id} /><input type="hidden" name="decision" value="decline" />
                  </ActionForm>
                </div>
              </Card>
            ))}
          </div>
        )}
        {teams.length === 0 ? <Empty>Bạn chưa thuộc nhóm nào</Empty> : (
          <div className="space-y-2">
            {teams.map((t) => (
              <Card key={t.id}>
                <Link href={`/teams/${t.id}`} className="font-medium underline">{t.name}</Link>
                <p className="text-xs text-gray-600">{t.my_role === 'leader' ? 'Nhóm trưởng' : 'Thành viên'}</p>
              </Card>
            ))}
          </div>
        )}
      </section>
      <section className="space-y-6">
        <div>
          <h2 className="mb-3 font-semibold">Tham gia nhóm bằng mã</h2>
          <ActionForm action={joinTeamByCodeAction} submitLabel="Tham gia">
            <Field label="Mã tham gia (trưởng nhóm cung cấp, vd UIT-1A2B3C4D)" name="code" required />
          </ActionForm>
        </div>
        <div>
        <h2 className="mb-3 font-semibold">Tạo nhóm mới</h2>
        <ActionForm action={createTeamAction} submitLabel="Tạo nhóm">
          <Field label="Tên nhóm (2–100 ký tự)" name="name" required />
          <Field label="Mô tả" name="description" textarea />
        </ActionForm>
        </div>
      </section>
    </div>
  );
}
