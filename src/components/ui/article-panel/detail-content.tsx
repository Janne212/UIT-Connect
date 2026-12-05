import type { ReactNode } from 'react'

export interface DetailSection {
  title: string
  content: ReactNode
}

export interface DetailContentPanelProps {
  sections: DetailSection[]
  className?: string
}

/** Khối nội dung đánh số "1. Mô tả vấn đề", "2. Yêu cầu..." trong trang chi tiết (Figma: 8, 9) */
export default function DetailContentPanel({ sections, className = '' }: DetailContentPanelProps) {
  return (
    <article
      className={`min-w-0 rounded-card border border-line bg-white px-6 py-6 shadow-card sm:px-8 ${className}`}
    >
      {sections.map((s, i) => (
        <section key={s.title} className={i > 0 ? 'mt-6' : ''}>
          <h2 className="text-heading">
            {i + 1}. {s.title}
          </h2>
          <div className="prose-uc mt-3 text-body leading-[1.7] text-text-2">{s.content}</div>
        </section>
      ))}
    </article>
  )
}
