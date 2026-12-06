import PageContainer from '@/components/shared/page-container/page-container'
import ActivityStepCard from '@/components/ui/activity-step-card/activity-step-card'
import AchievementCard from '@/components/ui/card/achievement'
import FacultyCard from '@/components/ui/card/faculty'
import TestimonialCard from '@/components/ui/card/testimonial'
import ProjectShowcaseCard from '@/components/ui/content-card/project-showcase'
import Icon from '@/components/ui/icon/icon'
import PlatformStats from '@/components/ui/stats-grp/platform'
import {
  ACHIEVEMENTS,
  FACULTIES,
  HERO,
  HOW_IT_WORKS,
  PLATFORM_STATS,
  SHOWCASE_PROJECTS,
  TESTIMONIALS,
} from '@/constants/home'
import { HeroActions, JoinBanner } from '@/features/home/components/home-cta'
import LatestPosts from '@/features/home/components/latest-posts'
import PartnerStrip from '@/features/home/components/partner-strip'

/** Trang giới thiệu (Figma: 1. Trang giới thiệu (Khách)) */
export default function HomePage() {
  return (
    <PageContainer className="flex flex-col gap-20">
      {/* ---- Hero ---- */}
      <section className="relative">
        <div className="grid items-stretch gap-6 rounded-[28px] bg-white/90 p-8 shadow-card lg:grid-cols-[1fr_1fr] lg:p-12">
          <div className="flex flex-col justify-center">
            <span className="self-start rounded-pill bg-brand-soft px-3 py-1 text-micro font-bold tracking-wide text-brand uppercase">
              {HERO.eyebrow}
            </span>
            <h1 className="mt-8 text-[36px] leading-[46px] sm:text-hero sm:leading-[68px]">
              {HERO.lines.map((l) => (
                <span key={l} className="block">
                  {l}
                </span>
              ))}
            </h1>
            <p className="mt-6 max-w-[460px] text-subtitle font-normal text-text-2">{HERO.description}</p>
            <HeroActions />
          </div>
          <div className="relative min-h-[260px] overflow-hidden rounded-card border border-brand/50 bg-cover-placeholder">
            {/* Khung trình chiếu (Figma để trống, chờ ảnh thật) */}
            <div className="absolute inset-6 flex flex-col justify-end gap-3">
              <div className="w-3/4 rounded-card bg-white/90 p-4 shadow-pop">
                <p className="text-caption font-semibold text-brand">Kết nối mới</p>
                <p className="mt-1 text-body font-semibold text-ink">FPT Software × Nhóm NestTech</p>
                <p className="text-caption text-text-3">Tối ưu hệ thống gợi ý sản phẩm</p>
              </div>
              <div className="ml-auto w-2/3 rounded-card bg-white/90 p-4 shadow-pop">
                <p className="flex items-center gap-1.5 text-caption font-semibold text-success">
                  <Icon name="check-circle" size={14} /> Hoàn thành
                </p>
                <p className="mt-1 text-body font-semibold text-ink">Recall@20 tăng 18%</p>
              </div>
            </div>
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
              <span className="h-1.5 w-4 rounded-pill bg-white" />
              <span className="size-1.5 rounded-full bg-white/60" />
              <span className="size-1.5 rounded-full bg-white/60" />
            </div>
          </div>
        </div>
        <div className="mt-6 lg:ml-[52%]">
          <PlatformStats items={PLATFORM_STATS} />
        </div>
      </section>

      {/* ---- Đối tác ---- */}
      <section id="tin-tuc">
        <h2 className="mb-8 text-section">Doanh nghiệp đã hợp tác với UIT</h2>
        <PartnerStrip />
      </section>

      {/* ---- Dự án đã hoàn thành ---- */}
      <section>
        <h2 className="mb-6 text-section">Dự án hợp tác đã hoàn thành</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SHOWCASE_PROJECTS.map((p) => (
            <ProjectShowcaseCard key={p.title} {...p} />
          ))}
        </div>
      </section>

      {/* ---- Nhận xét ---- */}
      <section>
        <h2 className="mb-6 text-section">Doanh nghiệp nói gì về sinh viên UIT?</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <TestimonialCard key={t.name} {...t} />
          ))}
        </div>
      </section>

      {/* ---- Năng lực sinh viên ---- */}
      <section className="-mx-4 rounded-[28px] bg-gradient-to-br from-brand-softer via-white/60 to-[#e6faf4] px-4 py-14 sm:-mx-8 sm:px-8">
        <span className="rounded-pill bg-brand-soft px-3 py-1 text-micro font-bold tracking-wide text-brand uppercase">
          Năng lực sinh viên UIT
        </span>
        <h2 className="mt-4 mb-6 text-section">Thành tích đã ghi nhận</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((a) => (
            <AchievementCard key={a.title} {...a} />
          ))}
        </div>

        <h2 className="mt-16 mb-6 text-section">Năng lực theo từng khoa</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FACULTIES.map((f) => (
            <FacultyCard key={f.code} {...f} />
          ))}
          <div className="flex flex-col justify-center rounded-card border border-line bg-brand-softer p-6">
            <p className="font-heading text-title font-bold text-brand">340+</p>
            <p className="mt-1 text-body text-text-2">sản phẩm đã qua vòng duyệt của giảng viên</p>
          </div>
        </div>
      </section>

      {/* ---- Cách hoạt động ---- */}
      <section id="cach-hoat-dong" className="scroll-mt-24">
        <h2 className="mb-6 text-section">Cách hoạt động</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] lg:items-center lg:gap-3">
          {HOW_IT_WORKS.map((s, i) => (
            <div key={s.title} className="contents">
              <ActivityStepCard step={i + 1} {...s} />
              {i < HOW_IT_WORKS.length - 1 && (
                <Icon name="arrow-right" size={20} className="hidden text-brand lg:block" />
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
