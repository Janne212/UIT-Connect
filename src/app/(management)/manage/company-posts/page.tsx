import type { Metadata } from 'next'
import PostsManager from '@/features/management/components/posts-manager'

export const metadata: Metadata = { title: 'Quản lý bài đăng' }

/** Dùng chung component với trang còn lại; nội dung đổi theo vai trò đăng nhập */
export default function ManagePostsPage() {
  return <PostsManager />
}
