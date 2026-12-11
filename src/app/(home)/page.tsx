import { existsSync } from 'node:fs'
import path from 'node:path'
import PageContainer from '@/components/shared/page-container/page-container'
import Reveal from '@/components/shared/reveal/reveal'
import { HERO, PARTNERS } from '@/constants/home'
import { HeroActions, JoinBanner } from '@/features/home/components/home-cta'
import HomeSections from '@/features/home/components/home-sections'
import HomeStats from '@/features/home/components/home-stats'
import HowItWorks from '@/features/home/components/how-it-works'
import IntroSections from '@/features/home/components/intro-sections'
import LatestPosts from '@/features/home/components/latest-posts'
import HeroSlider from '@/features/home/components/hero-slider'

/** Trang giới thiệu (Figma: 1. Trang giới thiệu (Khách)) */
/** Logo doanh nghiệp đã có file trong public/ (chưa có thì thẻ đối tác hiện chữ viết tắt) */
function partnerLogos() {
  return PARTNERS.flatMap((p) =>
    p.logoUrl && existsSync(path.join(process.cwd(), 'public', p.logoUrl)) ? [p.logoUrl] : [],
  )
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
          {/* U-41: con số tính từ dữ liệu; nền tảng còn ít dữ liệu thì thay bằng 3 cam kết */}
          <HomeStats className="animate-rise-in [animation-delay:260ms]" />
        </div>
      </section>

      {/*
        U-41: đối tác, dự án đã hoàn thành, cảm nhận, thành tích, năng lực theo khoa đổi theo lượng dữ liệu; "Cách
        hoạt động" lên ngay dưới phần đầu khi nền tảng còn ít dữ liệu (xem HomeSections). U-43: lúc đó thêm ba khối
        giới thiệu (ảnh + nội dung) ngay dưới phần đầu
      */}
      <HomeSections logos={partnerLogos()} intro={<IntroSections />} howItWorks={<HowItWorks />} />

      {/* ---- Bài toán & sản phẩm mới nhất ---- */}
      <Reveal>
        <LatestPosts />
      </Reveal>

      {/* ---- Kêu gọi đăng ký (ẩn khi đã đăng nhập) ---- */}
      <JoinBanner />
    </PageContainer>
  )
}
