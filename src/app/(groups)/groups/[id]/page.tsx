import GroupProfileView from '@/features/groups/components/group-profile-view'

/** Hồ sơ nhóm (công khai) */
export default async function GroupProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <GroupProfileView id={id} />
}
