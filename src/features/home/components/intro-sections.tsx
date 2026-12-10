import Reveal from '@/components/shared/reveal/reveal'
import FadeImage from '@/components/ui/fade-image/fade-image'
import Icon from '@/components/ui/icon/icon'
import { INTRO_SECTIONS } from '@/constants/home'

/**
 * U-43: ba khối giới thiệu nền tảng, ảnh một bên và nội dung một bên, đổi bên xen kẽ (điện thoại: ảnh trên, chữ dưới).
 * Chỉ hiện khi nền tảng còn ít dữ liệu hoặc mới lập, để trang chủ không vắng (HomeSections quyết định); vẽ ở server.
 */
export default function IntroSections() {
  return (
    <div className="flex flex-col gap-16 lg:gap-24">
      {INTRO_SECTIONS.map((s, i) => (
        <section key={s.title} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
          <Reveal className={i % 2 ? 'lg:order-last' : ''}>
            {/*
              Ảnh bồng bềnh lên xuống nhẹ (ba ảnh lệch nhịp nhau), dừng khi rê chuột. Rê chuột: khung ảnh nhấc lên,
              ảnh phóng nhẹ bên trong, bóng màu dưới khung đậm và loang ra. Tắt khi bật "giảm chuyển động".
              (Trước có quầng màu lệch sang một bên làm ảnh trông bị lệch khỏi khung: đã bỏ.)
            */}
            <div
              style={{ animationDelay: `${i * -2.3}s` }}
              className="group relative isolate animate-float hover:[animation-play-state:paused] motion-reduce:animate-none"
            >
              <span
                aria-hidden
                className="absolute inset-x-10 top-10 -bottom-3 -z-10 rounded-[32px] bg-brand/30 opacity-60 blur-2xl transition-[opacity,translate,scale] duration-500 ease-smooth group-hover:translate-y-4 group-hover:scale-x-110 group-hover:opacity-100 dark:bg-brand/45"
              />
              <div className="aspect-[16/11] overflow-hidden rounded-[24px] shadow-card ring-1 ring-line transition-[translate,scale,box-shadow] duration-500 ease-smooth group-hover:-translate-y-2 group-hover:scale-[1.015] group-hover:shadow-[0_28px_56px_-24px_rgb(29_78_216/0.55)] motion-reduce:group-hover:translate-y-0 motion-reduce:group-hover:scale-100">
                <FadeImage
                  src={s.image}
                  alt={s.imageAlt}
                  className="size-full object-cover transition-[scale] duration-700 ease-smooth group-hover:scale-105 motion-reduce:group-hover:scale-100"
                />
              </div>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <p className="flex items-center gap-1.5 text-caption font-semibold tracking-[0.4px] text-brand uppercase">
              <span className="font-heading text-subtitle text-brand/40 tabular-nums">0{i + 1}</span>
              <span aria-hidden className="h-px w-2.5 bg-brand/40" />
              {s.eyebrow}
            </p>
            <h2 className="mt-3 text-[24px] leading-[32px] sm:text-title sm:leading-[38px]">{s.title}</h2>
            <p className="mt-4 max-w-xl text-subtitle font-normal text-text-2">{s.description}</p>
            <ul className="mt-6 flex flex-col gap-3">
              {s.points.map((p) => (
                <li key={p} className="flex items-start gap-3 text-body text-text-strong">
                  <Icon name="check-circle" size={18} className="mt-px shrink-0 text-brand" />
                  {p}
                </li>
              ))}
            </ul>
          </Reveal>
        </section>
      ))}
    </div>
  )
}
