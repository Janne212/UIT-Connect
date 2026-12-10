import ProfileSkeleton from '@/features/profiles/components/profile-skeleton'

/** U-39: bấm sang trang là hiện ngay khung chờ (cùng khung với lúc trang tự tải dữ liệu), không phải chờ server */
export default function Loading() {
  return <ProfileSkeleton kind="student" />
}
