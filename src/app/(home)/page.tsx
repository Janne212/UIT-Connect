import { existsSync } from 'node:fs'
import path from 'node:path'
import PageContainer from '@/components/shared/page-container/page-container'
import Reveal from '@/components/shared/reveal/reveal'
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

/**
 * U-35: hiệu ứng kiểu trang Apple. Phần đầu trang hiện lần lượt khi mở trang (CSS animate-rise-in, không cần chờ
 * JavaScript); các khối bên dưới hiện dần khi cuộn tới (Reveal), thẻ trong lưới hiện lần lượt.
 */
export default function HomePage() {
  return (
    <PageContainer className="flex flex-col gap-20">
      {/* ---- Hero: khung trắng hình chữ L, số liệu nằm dưới khung ảnh (giống Figma) ---- */}
      <section className="grid gap-x-0 lg:grid-cols-2 lg:grid-rows-[auto_auto]">
        {/*
          U-25: khung chữ dùng chung hàng với khung ảnh (subgrid). Hàng 1: tag ngang mép trên ảnh, đoạn mô tả ngang
          mép dưới ảnh. Hàng 2: hai nút, ngang hàng số liệu.
          U-32: hai nút nằm giữa đoạn mô tả và mép dưới khung (khoảng trống trên, dưới bằng nhau, ngang hàng các con
          số); trước đây nút sát đoạn mô tả, để trống một khoảng lớn ở dưới.
        */}
        <div className="flex flex-col rounded-t-[24px] bg-white/90 p-6 shadow-card sm:p-10 lg:row-span-2 lg:grid lg:grid-rows-subgrid lg:rounded-l-[24px] lg:rounded-tr-none lg:rounded-br-[24px] lg:py-0 lg:pr-6">
          <div className="flex flex-col lg:justify-between lg:py-6">
            {/* U-29: nền xanh đậm chữ trắng, nổi trên khung (trước: chữ xanh trên nền xanh ngọc nhạt) */}
            <span className="inline-flex h-7 animate-rise-in items-center gap-2 self-start rounded-pill bg-gradient-to-r from-brand to-[#3b82f6] px-3.5 text-[11px] leading-none font-bold tracking-[0.4px] whitespace-nowrap text-on-brand uppercase shadow-[0_6px_16px_-6px_rgb(29_78_216/0.6)] dark:from-[#2b4fc7] dark:to-[#3b6cf0]">
              <span
                aria-hidden
                className="size-1.5 animate-pulse rounded-full bg-accent motion-reduce:animate-none"
              />
              {HERO.eyebrow}
            </span>
            <div className="animate-rise-in [animation-delay:90ms]">
              <h1 className="mt-6 text-[30px] leading-[40px] sm:text-hero sm:leading-[56px]">
                {HERO.lines.map((l) => (
                  <span key={l} className="block">
                    {l}
                  </span>
                ))}
              </h1>
              <p className="mt-5 max-w-[440px] text-subtitle font-normal text-text-2">{HERO.description}</p>
            </div>
          </div>
          <div className="lg:flex lg:items-center lg:pb-6">
            <HeroActions className="mt-8 animate-rise-in [animation-delay:200ms] lg:mt-0" />
          </div>
        </div>
        <div className="bg-white/90 px-6 pb-6 shadow-card sm:px-10 lg:rounded-tr-[24px] lg:rounded-br-[24px] lg:p-6 lg:shadow-[8px_-4px_16px_rgba(29,78,216,0.04)]">
          <div className="aspect-[16/10] animate-rise-in [animation-delay:140ms] lg:aspect-auto lg:h-[300px]">
            <HeroSlider />
          </div>
        </div>
        <div className="relative rounded-b-[24px] bg-white/90 px-6 pt-2 pb-6 shadow-card sm:px-10 lg:rounded-none lg:bg-transparent lg:pt-6 lg:pr-2 lg:pb-0 lg:pl-6 lg:shadow-none">
          {/* Góc bo lõm nơi khung chữ và khung ảnh gặp nhau (giống Figma) */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 hidden size-6 bg-[radial-gradient(circle_at_100%_100%,transparent_23.5px,color-mix(in_srgb,var(--color-white)_90%,transparent)_24px)] lg:block"
          />
          <PlatformStats items={PLATFORM_STATS} className="animate-rise-in [animation-delay:260ms]" />
        </div>
      </section>

      {/* ---- Đối tác ---- */}
      <Reveal>
        <section id="tin-tuc">
          <h2 className="mb-6 text-section">Doanh nghiệp đã hợp tác với UIT</h2>
          <PartnerStrip partners={partnersWithLogos()} />
        </section>
      </Reveal>

      {/* ---- Dự án đã hoàn thành ---- */}
      <Reveal>
        <Carousel
          label="Dự án hợp tác đã hoàn thành"
          title={<h2 className="text-section">Dự án hợp tác đã hoàn thành</h2>}
        >
          {SHOWCASE_PROJECTS.map((p) => (
            <ProjectShowcaseCard key={p.title} {...p} />
          ))}
        </Carousel>
      </Reveal>

      {/* ---- Nhận xét (U-27: trình chiếu có nút mũi tên như "Dự án hợp tác đã hoàn thành") ---- */}
      <Reveal>
        <Carousel
          label="Doanh nghiệp nói gì về sinh viên UIT"
          title={<h2 className="text-section">Doanh nghiệp nói gì về sinh viên UIT?</h2>}
        >
          {TESTIMONIALS.map((t) => (
            <TestimonialCard key={t.name} {...t} />
          ))}
        </Carousel>
      </Reveal>

      {/* ---- Năng lực sinh viên ---- */}
      <section className="-mx-4 rounded-[28px] bg-gradient-to-br from-brand-softer via-white/60 to-[#e6faf4] px-4 dark:to-[#0f2a2a] py-14 sm:-mx-8 sm:px-8">
        <Reveal>
          <h2 className="mb-6 text-section">Thành tích đã ghi nhận</h2>
          <Marquee label="Thành tích đã ghi nhận" duration={60}>
            {ACHIEVEMENTS.map((a) => (
              <div key={a.title} className="w-[300px] sm:w-[340px]">
                <AchievementCard {...a} />
              </div>
            ))}
          </Marquee>
        </Reveal>

        <Reveal>
          <h2 className="mt-16 mb-6 text-section">Năng lực theo từng khoa</h2>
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
              <p className="font-heading text-[44px] leading-[52px] font-bold">340+</p>
              <p className="mt-1 text-subtitle font-medium">sản phẩm đã qua vòng duyệt của giảng viên</p>
              <p className="mt-4 text-body text-on-brand/85">
                Bấm vào từng khoa để mở website chính thức của khoa và xem thêm hoạt động, chương trình đào
                tạo.
              </p>
            </div>
          </Reveal>
          {FACULTIES.map((f, i) => (
            <Reveal key={f.code} delay={80 + (i % 3) * 90} className="grid">
              <FacultyCard {...f} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---- Cách hoạt động ---- */}
      <section id="cach-hoat-dong" className="scroll-mt-24">
        <Reveal>
          <h2 className="mb-6 text-section">Cách hoạt động</h2>
        </Reveal>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] lg:gap-3">
          {HOW_IT_WORKS.map((s, i) => (
            <div key={s.title} className="contents">
              <Reveal delay={i * 120} className="grid">
                <ActivityStepCard step={i + 1} {...s} />
              </Reveal>
              {i < HOW_IT_WORKS.length - 1 && (
                <Reveal delay={i * 120 + 60} className="hidden self-center lg:block">
                  <Icon name="arrow-right" size={20} className="text-brand" />
                </Reveal>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ---- Bài toán & sản phẩm mới nhất ---- */}
      <Reveal>
        <LatestPosts />
      </Reveal>

      {/* ---- Kêu gọi đăng ký (ẩn khi đã đăng nhập) ---- */}
      <JoinBanner />
    </PageContainer>
  )
}
