import type { ReactNode } from 'react'
import LegalArticle, { type ArticleSection } from './legal'

export interface GuideStep {
  title: string
  description: ReactNode
}

/** Hiện danh sách "Bước 1. ...", "Bước 2. ..." trong một mục hướng dẫn */
export function GuideSteps({ steps }: { steps: GuideStep[] }) {
  return (
    <ol className="mt-2 flex flex-col gap-2">
      {steps.map((s, i) => (
        <li key={i}>
          <p className="font-semibold text-text-strong">
            Bước {i + 1}. {s.title}
          </p>
          <p className="pl-1">{s.description}</p>
        </li>
      ))}
    </ol>
  )
}

export interface GuideArticleProps {
  sections: ArticleSection[]
  faq?: ReactNode
}

/** Bài hướng dẫn (Figma: 21, 22) - dùng chung khung với trang pháp lý, thêm khối Hỏi đáp */
export default function GuideArticle({ sections, faq }: GuideArticleProps) {
  return <LegalArticle sections={sections} footer={faq} />
}
