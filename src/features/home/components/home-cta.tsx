'use client'

import Link from 'next/link'
import LinkButton from '@/components/ui/button/link-button'
import Icon from '@/components/ui/icon/icon'
import { useSession } from '@/hooks/use-session'
import { ROLE_HOME } from '@/constants/roles'
import { BANNER_CLASS, BANNER_LINK_CLASS, BannerDecor } from '@/components/ui/cta-banner/support'
import Reveal from '@/components/shared/reveal/reveal'

/** Nút ở hero và khối "Sẵn sàng bắt đầu?" - đổi theo trạng thái đăng nhập. U-32: cỡ md cho cân với tiêu đề lớn */
export function HeroActions({ className = 'mt-8' }: { className?: string }) {
  const { session } = useSession()
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      <LinkButton href={session ? ROLE_HOME[session.role] : '/register/student'} variant="accent" size="md">
        {session ? 'Vào trang làm việc' : 'Tham gia ngay'}
      </LinkButton>
      <LinkButton href="#cach-hoat-dong" variant="outline" size="md">
        Tìm hiểu thêm
      </LinkButton>
    </div>
  )
}

// U-17: cùng kiểu với khối "Bạn vẫn cần hỗ trợ?" ở trang Hướng dẫn (src/components/ui/cta-banner/support.tsx).
// U-29: nền xanh đậm chữ trắng, nút trắng chữ xanh (trước: chữ xám trên nền xanh nhạt, khó đọc). Khối luôn nền xanh
// đậm nên nút giữ màu trắng ở cả hai chế độ (BANNER_CLASS, BANNER_LINK_CLASS dùng chung với support.tsx).
const joinLinkClass = BANNER_LINK_CLASS

export function JoinBanner() {
  const { session } = useSession()
  if (session) return null
  // U-35: hiện dần khi cuộn tới
  return (
    <Reveal>
      <section className={BANNER_CLASS}>
        <BannerDecor />
        <div>
          <h2 className="text-[22px] leading-8 text-on-brand">Sẵn sàng bắt đầu?</h2>
          <p className="mt-1 text-body text-on-brand/85">
            Tạo tài khoản sinh viên hoặc doanh nghiệp chỉ trong vài phút.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/register/company" className={joinLinkClass}>
            Tôi là doanh nghiệp
            <Icon name="arrow-right" size={14} />
          </Link>
          <Link href="/register/student" className={joinLinkClass}>
            Tôi là sinh viên
            <Icon name="arrow-right" size={14} />
          </Link>
        </div>
      </section>
    </Reveal>
  )
}
