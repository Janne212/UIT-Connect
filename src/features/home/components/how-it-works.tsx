import Reveal from '@/components/shared/reveal/reveal'
import ActivityStepCard from '@/components/ui/activity-step-card/activity-step-card'
import Icon from '@/components/ui/icon/icon'
import { HOW_IT_WORKS } from '@/constants/home'

/**
 * Khối "Cách hoạt động" của trang chủ (nút "Tìm hiểu thêm" ở hero cuộn tới #cach-hoat-dong).
 * U-41: tách khỏi page.tsx để HomeSections đặt ngay dưới phần đầu khi nền tảng còn ít dữ liệu.
 */
export default function HowItWorks() {
  return (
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
  )
}
