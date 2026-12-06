import { existsSync } from 'node:fs'
import path from 'node:path'
import PageContainer from '@/components/shared/page-container/page-container'
import ActivityStepCard from '@/components/ui/activity-step-card/activity-step-card'
import AchievementCard from '@/components/ui/card/achievement'
import FacultyCard from '@/components/ui/card/faculty'
import TestimonialCard from '@/components/ui/card/testimonial'
import ProjectShowcaseCard from '@/components/ui/content-card/project-showcase'
import Carousel from '@/components/ui/carousel/carousel'
import Icon from '@/components/ui/icon/icon'
import Marquee from '@/components/ui/marquee/marquee'
import PlatformStats from '@/components/ui/stats-grp/platform'
import {
  ACHIEVEMENTS,
  FACULTIES,
  HERO,
  HOW_IT_WORKS,
  PLATFORM_STATS,
  SHOWCASE_PROJECTS,
  TESTIMONIALS,
  PARTNERS,
} from '@/constants/home'
import { HeroActions, JoinBanner } from '@/features/home/components/home-cta'
import LatestPosts from '@/features/home/components/latest-posts'
import HeroSlider from '@/features/home/components/hero-slider'
import PartnerStrip from '@/features/home/components/partner-strip'

/** Trang giới thiệu (Figma: 1. Trang giới thiệu (Khách)) */
/** Chỉ dùng logo khi file đã có trong public/, chưa có thì hiện chữ viết tắt */
function partnersWithLogos() {
  return PARTNERS.map((p) => ({
    ...p,
    logoUrl: p.logoUrl && existsSync(path.join(process.cwd(), 'public', p.logoUrl)) ? p.logoUrl : undefined,
  }))
}

export default function HomePage() {
  return (
    <PageContainer className="flex flex-col gap-20">
      {/* ---- Hero: khung trắng hình chữ L, số liệu nằm dưới khung ảnh (giống Figma) ---- */}
      <section className="grid gap-x-0 lg:grid-cols-2 lg:grid-rows-[auto_auto]">
        <div className="flex flex-col justify-center rounded-t-[24px] bg-white/90 p-6 shadow-card sm:p-10 lg:row-span-2 lg:rounded-l-[24px] lg:rounded-tr-none lg:rounded-br-[24px] lg:pr-6">
          <span className="inline-flex h-[25px] items-center self-start rounded-[12px] bg-[#aae4fe] px-3 text-[11px] leading-none font-bold tracking-[0.4px] whitespace-nowrap text-brand uppercase">
            {HERO.eyebrow}
          </span>
          <h1 className="mt-6 text-[30px] leading-[40px] sm:text-hero sm:leading-[56px]">
            {HERO.lines.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </h1>
          <p className="mt-5 max-w-[440px] text-subtitle font-normal text-text-2">{HERO.description}</p>
          <HeroActions />
        </div>
        <div className="bg-white/90 px-6 pb-6 shadow-card sm:px-10 lg:rounded-tr-[24px] lg:rounded-br-[24px] lg:p-6 lg:shadow-[8px_-4px_16px_rgba(29,78,216,0.04)]">
          <div className="aspect-[16/10] lg:aspect-auto lg:h-[300px]">
            <HeroSlider />
          </div>
        </div>
        <div className="relative rounded-b-[24px] bg-white/90 px-6 pt-2 pb-6 shadow-card sm:px-10 lg:rounded-none lg:bg-transparent lg:pt-6 lg:pr-2 lg:pb-0 lg:pl-6 lg:shadow-none">
          {/* Góc bo lõm nơi khung chữ và khung ảnh gặp nhau (giống Figma) */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 hidden size-6 bg-[radial-gradient(circle_at_100%_100%,transparent_23.5px,rgb(255_255_255/0.9)_24px)] lg:block"
          />
          <PlatformStats items={PLATFORM_STATS} />
        </div>
      </section>

      {/* ---- Đối tác ---- */}
      <section id="tin-tuc">
        <h2 className="mb-6 text-section">Doanh nghiệp đã hợp tác với UIT</h2>
        <PartnerStrip partners={partnersWithLogos()} />
      </section>

      {/* ---- Dự án đã hoàn thành ---- */}
      <Carousel
        label="Dự án hợp tác đã hoàn thành"
        title={<h2 className="text-section">Dự án hợp tác đã hoàn thành</h2>}
      >
        {SHOWCASE_PROJECTS.map((p) => (
          <ProjectShowcaseCard key={p.title} {...p} />
        ))}
      </Carousel>

      {/* ---- Nhận xét ---- */}
      <section>
        <h2 className="mb-6 text-section">Doanh nghiệp nói gì về sinh viên UIT?</h2>
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <TestimonialCard key={t.name} {...t} />
          ))}
        </div>
      </section>

      {/* ---- Năng lực sinh viên ---- */}
      <section className="-mx-4 rounded-[28px] bg-gradient-to-br from-brand-softer via-white/60 to-[#e6faf4] px-4 py-14 sm:-mx-8 sm:px-8">
        <h2 className="mb-6 text-section">Thành tích đã ghi nhận</h2>
        <Marquee label="Thành tích đã ghi nhận" duration={60}>
          {ACHIEVEMENTS.map((a) => (
            <div key={a.title} className="w-[300px] sm:w-[340px]">
              <AchievementCard {...a} />
            </div>
          ))}
        </Marquee>

        <h2 className="mt-16 mb-6 text-section">Năng lực theo từng khoa</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FACULTIES.map((f) => (
            <FacultyCard key={f.code} {...f} />
          ))}
          <div className="card-hover flex flex-col justify-center rounded-card border border-line bg-brand-softer p-6">
            <p className="font-heading text-title font-bold text-brand">340+</p>
            <p className="mt-1 text-body text-text-2">sản phẩm đã qua vòng duyệt của giảng viên</p>
          </div>
        </div>
      </section>

      {/* ---- Cách hoạt động ---- */}
      <section id="cach-hoat-dong" className="scroll-mt-24">
        <h2 className="mb-6 text-section">Cách hoạt động</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] lg:gap-3">
          {HOW_IT_WORKS.map((s, i) => (
            <div key={s.title} className="contents">
              <ActivityStepCard step={i + 1} {...s} />
              {i < HOW_IT_WORKS.length - 1 && (
                <Icon name="arrow-right" size={20} className="hidden self-center text-brand lg:block" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ---- Bài toán & sản phẩm mới nhất ---- */}
      <LatestPosts />

      {/* ---- Kêu gọi đăng ký (ẩn khi đã đăng nhập) ---- */}
      <JoinBanner />
    </PageContainer>
  )
}
