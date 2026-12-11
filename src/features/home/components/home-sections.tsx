'use client'

import type { ReactNode } from 'react'
import type { Role } from '@/types'
import Reveal from '@/components/shared/reveal/reveal'
import LinkButton from '@/components/ui/button/link-button'
import AchievementCard from '@/components/ui/card/achievement'
import FacultyCard from '@/components/ui/card/faculty'
import TestimonialCard from '@/components/ui/card/testimonial'
import Carousel from '@/components/ui/carousel/carousel'
import LoadError from '@/components/ui/empty-state/load-error'
import ProjectShowcaseCard from '@/components/ui/content-card/project-showcase'
import Icon from '@/components/ui/icon/icon'
import Marquee from '@/components/ui/marquee/marquee'
import { FACULTIES } from '@/constants/home'
import { useSession } from '@/hooks/use-session'
import PartnerStrip from './partner-strip'
import { useHomeData } from './use-home-data'

/** U-41: từ số mục này mới dùng trình chiếu có mũi tên; ít hơn thì xếp lưới tĩnh */
const CAROUSEL_MIN = 3
/** U-41: dải thành tích tự chạy cần đủ thẻ để lấp khung; ít hơn thì xếp lưới tĩnh */
const MARQUEE_MIN = 4

/**
 * U-41: các khối giữa trang chủ, đổi theo lượng dữ liệu của nền tảng (useHomeData; mới lập = bảng Post chưa có dòng
 * nào, ít = dưới HOME_FEW_POSTS = 20 dòng, nhiều = còn lại; cả hai chế độ):
 * - Doanh nghiệp đã hợp tác: từ 6 doanh nghiệp thì dải logo tự chạy, ít hơn thì đứng yên căn giữa, chưa có thì thẻ mời
 *   "Trở thành doanh nghiệp đồng hành đầu tiên".
 * - Dự án đã hoàn thành, Cảm nhận: từ 3 mục là trình chiếu; 2 mục chia đôi hàng; 1 mục là thẻ nằm ngang rộng cả hàng;
 *   không có thì ẩn khối. Thành tích: từ 4 thẻ là dải tự chạy, ít hơn xếp lưới.
 * - Năng lực theo khoa: khoa chưa có sản phẩm ghi "Chưa có sản phẩm"; nền tảng vừa lập thì bỏ số.
 * - Cách hoạt động (`howItWorks`, vẽ ở server): nền tảng còn ít dữ liệu thì đưa lên ngay dưới phần đầu trang.
 * - U-43: ba khối giới thiệu (`intro`, vẽ ở server) chỉ hiện khi nền tảng còn ít dữ liệu hoặc mới lập, đứng trước
 *   "Cách hoạt động" (giới thiệu lợi ích rồi mới tới các bước); nền tảng đã nhiều dữ liệu thì các khối thật thay chỗ.
 * `logos`: logo doanh nghiệp đã có file trong public/ (page.tsx kiểm tra), chưa có thì hiện chữ viết tắt.
 */
export default function HomeSections({
  logos,
  intro,
  howItWorks,
}: {
  logos: string[]
  intro: ReactNode
  howItWorks: ReactNode
}) {
  const { data, error, reload } = useHomeData()
  const { session } = useSession()
  // D-02: đọc số liệu lỗi (chế độ Supabase): báo lỗi + Thử lại thay cho các khối số liệu, không coi như nền tảng trống
  if (error)
    return (
      <>
        <LoadError title="Không tải được số liệu của nền tảng" onRetry={reload} />
        {howItWorks}
      </>
    )
  // đang tải (dữ liệu giả nạp từ localStorage sau khi trang hiện; chế độ Supabase đọc ở server): các khối nằm dưới màn
  // hình đầu, chưa cần khung chờ
  if (!data) return howItWorks
  const early = data.scale !== 'many'
  const partners = data.partners.map((p) => ({
    ...p,
    logoUrl: p.logoUrl && logos.includes(p.logoUrl) ? p.logoUrl : undefined,
  }))

  return (
    <>
      {early && intro}
      {early && howItWorks}

      {/* ---- Đối tác ---- */}
      <Reveal>
        <section id="doi-tac">
          <h2 className="mb-6 text-section">Doanh nghiệp đã hợp tác với UIT</h2>
          {partners.length ? <PartnerStrip partners={partners} /> : <FirstPartner role={session?.role} />}
        </section>
      </Reveal>

      {/* ---- Dự án đã hoàn thành ---- */}
      {data.showcase.length > 0 && (
        <Reveal>
          <FewOrCarousel title="Dự án hợp tác đã hoàn thành" count={data.showcase.length}>
            {data.showcase.map((p, i) => (
              <ProjectShowcaseCard key={i} {...p} wide={data.showcase.length === 1} />
            ))}
          </FewOrCarousel>
        </Reveal>
      )}

      {/* ---- Nhận xét (U-27: trình chiếu có nút mũi tên như "Dự án hợp tác đã hoàn thành") ---- */}
      {data.testimonials.length > 0 && (
        <Reveal>
          <FewOrCarousel title="Doanh nghiệp nói gì về sinh viên UIT?" count={data.testimonials.length}>
            {data.testimonials.map((t) => (
              <TestimonialCard key={t.name} {...t} wide={data.testimonials.length === 1} />
            ))}
          </FewOrCarousel>
        </Reveal>
      )}

      {/* ---- Năng lực sinh viên ---- */}
      <section className="-mx-4 rounded-[28px] bg-gradient-to-br from-brand-softer via-white/60 to-[#e6faf4] px-4 py-14 sm:-mx-8 sm:px-8 dark:to-[#0f2a2a]">
        {data.achievements.length > 0 && (
          <Reveal className="mb-16">
            <h2 className="mb-6 text-section">Thành tích đã ghi nhận</h2>
            {data.achievements.length >= MARQUEE_MIN ? (
              <Marquee label="Thành tích đã ghi nhận" duration={60}>
                {data.achievements.map((a) => (
                  <div key={a.title} className="w-[300px] sm:w-[340px]">
                    <AchievementCard {...a} />
                  </div>
                ))}
              </Marquee>
            ) : (
              <div className={`grid gap-5 ${GRID_COLS[data.achievements.length]}`}>
                {data.achievements.map((a) => (
                  <AchievementCard key={a.title} {...a} wide={data.achievements.length === 1} />
                ))}
              </div>
            )}
          </Reveal>
        )}

        <Reveal>
          <h2 className="mb-6 text-section">Năng lực theo từng khoa</h2>
        </Reveal>
        {/* U-28: 6 khoa (logo + link website); ô tổng số đứng đầu, cao 2 hàng trên máy tính */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {/* U-29: nền xanh đậm chữ trắng (trước: chữ xám trên nền xanh nhạt, khó đọc) */}
          <Reveal className="grid lg:row-span-2">
            <div className="relative isolate flex flex-col justify-center overflow-hidden rounded-card bg-gradient-to-br from-brand to-[#3b82f6] p-6 text-on-brand shadow-[0_18px_40px_-18px_rgb(29_78_216/0.6)] dark:from-[#1e3a8a] dark:to-[#2d55c8]">
              <span
                aria-hidden
                className="absolute -top-16 -right-16 -z-10 size-48 rounded-full border-[28px] border-on-brand/10"
              />
              <span
                aria-hidden
                className="absolute -bottom-10 -left-10 -z-10 size-32 rounded-full bg-on-brand/10"
              />
              {/* U-41: số sản phẩm đã duyệt thật; nền tảng vừa lập (chưa có sản phẩm) thì giới thiệu số khoa */}
              <p className="font-heading text-[44px] leading-[52px] font-bold">
                {data.scale === 'empty'
                  ? `${FACULTIES.length} khoa`
                  : data.stats.products.toLocaleString('vi-VN')}
              </p>
              <p className="mt-1 text-subtitle font-medium">
                {data.scale === 'empty'
                  ? 'của trường sẵn sàng đồng hành cùng doanh nghiệp'
                  : 'sản phẩm đã qua vòng duyệt của giảng viên'}
              </p>
              <p className="mt-4 text-body text-on-brand/85">
                Bấm vào từng khoa để mở website chính thức của khoa và xem thêm hoạt động, chương trình đào
                tạo.
              </p>
            </div>
          </Reveal>
          {FACULTIES.map((f, i) => (
            <Reveal key={f.code} delay={80 + (i % 3) * 90} className="grid">
              <FacultyCard
                {...f}
                productCount={data.scale === 'empty' ? null : (data.facultyProducts[f.code] ?? 0)}
              />
            </Reveal>
          ))}
        </div>
      </section>

      {!early && howItWorks}
    </>
  )
}

/** Số cột của lưới tĩnh theo số thẻ (1 thẻ: thẻ nằm ngang rộng cả hàng) */
const GRID_COLS: Record<number, string> = { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3' }

/** Từ CAROUSEL_MIN mục: trình chiếu có mũi tên; ít hơn: lưới tĩnh, không mũi tên */
function FewOrCarousel({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (count >= CAROUSEL_MIN) {
    return (
      <Carousel label={title.replace(/\?$/, '')} title={<h2 className="text-section">{title}</h2>}>
        {children}
      </Carousel>
    )
  }
  return (
    <section aria-label={title.replace(/\?$/, '')}>
      <h2 className="mb-5 text-section">{title}</h2>
      <div className={`grid gap-5 ${GRID_COLS[count]}`}>{children}</div>
    </section>
  )
}

/** Chưa có doanh nghiệp nào hợp tác: mời doanh nghiệp đầu tiên (nút đổi theo vai trò) */
function FirstPartner({ role }: { role?: Role }) {
  return (
    <div className="flex flex-col items-center rounded-card border border-dashed border-brand/40 bg-white/70 px-6 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-brand-softer text-brand">
        <Icon name="building" size={26} strokeWidth={1.6} />
      </span>
      <h3 className="mt-4 text-heading">Trở thành doanh nghiệp đồng hành đầu tiên</h3>
      <p className="mt-1.5 max-w-lg text-body text-text-2">
        Đăng bài toán thực tế, nhận đề xuất từ các nhóm sinh viên UIT và theo dõi tiến độ theo từng mốc. Giảng
        viên duyệt từng bài trước khi công khai.
      </p>
      {role === 'company' ? (
        <LinkButton href="/forms/problem" variant="accent" size="md" className="mt-5">
          Đăng bài toán đầu tiên
        </LinkButton>
      ) : !role ? (
        <LinkButton href="/register/company" variant="accent" size="md" className="mt-5">
          Đăng ký doanh nghiệp
        </LinkButton>
      ) : null}
    </div>
  )
}
