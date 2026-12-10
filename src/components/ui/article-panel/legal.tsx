import type { ReactNode } from 'react'

export interface ArticleSection {
  id: string
  /** Ví dụ "01. Phạm vi áp dụng" */
  title: string
  content: ReactNode
}

export interface LegalArticleProps {
  sections: ArticleSection[]
  /** Nội dung thêm ở cuối (ví dụ khối Câu hỏi thường gặp) */
  footer?: ReactNode
  className?: string
}

/** Bài viết dài chia mục (Figma: 23. Chính sách quyền riêng tư, 24. Điều khoản dịch vụ) */
export default function LegalArticle({ sections, footer, className = '' }: LegalArticleProps) {
  return (
    <article className={`min-w-0 rounded-card bg-white px-6 py-8 shadow-card sm:px-10 ${className}`}>
      {sections.map((s, i) => (
        <section
          key={s.id}
          id={s.id}
          // U-36: chừa chỗ cho header dính khi trình duyệt tự cuộn tới #mục (mở link có #, không có JS)
          className={`scroll-mt-[calc(var(--header-h)+20px)] ${i > 0 ? 'mt-8 border-t border-line-2 pt-8' : ''}`}
        >
          <h2 className="text-heading">{s.title}</h2>
          <div className="prose-uc mt-3 text-article text-text-2">{s.content}</div>
        </section>
      ))}
      {footer}
    </article>
  )
}
