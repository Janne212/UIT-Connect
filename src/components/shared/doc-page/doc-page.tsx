import Link from 'next/link'
import type { ReactNode } from 'react'
import PageContainer from '@/components/shared/page-container/page-container'
import FAQAccordionItem from '@/components/ui/accordion/FAQ-accordion-item'
import LegalArticle from '@/components/ui/article-panel/legal'
import { GuideSteps } from '@/components/ui/article-panel/guide'
import SupportBanner from '@/components/ui/cta-banner/support'
import PageSectionHeader from '@/components/ui/pagehero/section'
import GuideNaviPanel from '@/components/ui/side-navi-panel/guide-navi-panel'
import type { Block, DocSection, Faq } from '@/constants/legal'

function Bold({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/(\*\*[^*]+\*\*)/g)
        .map((p, i) =>
          p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>,
        )}
    </>
  )
}

function renderBlock(b: Block, i: number): ReactNode {
  if (typeof b === 'string') {
    return (
      <p key={i} className="whitespace-pre-line">
        <Bold text={b} />
      </p>
    )
  }
  if ('list' in b) {
    return (
      <ul key={i}>
        {b.list.map((li) => (
          <li key={li}>{li}</li>
        ))}
      </ul>
    )
  }
  return <GuideSteps key={i} steps={b.steps.map(([title, description]) => ({ title, description }))} />
}

export interface DocPageProps {
  title: string
  sections: DocSection[]
  faq?: Faq[]
  /** Khối nhỏ dưới mục lục */
  asideCard: { title: string; text: string; link?: { label: string; href: string } }
  /** Hiện banner "Bạn vẫn cần hỗ trợ?" cuối trang (trang Hướng dẫn) */
  supportBanner?: boolean
}

/** Khung trang tài liệu dài: Hướng dẫn SV/DN, Chính sách quyền riêng tư, Điều khoản dịch vụ (Figma: 21–24) */
export default function DocPage({ title, sections, faq, asideCard, supportBanner }: DocPageProps) {
  const faqId = 'ho-tro'
  const nav = [
    ...sections.map((s) => ({ id: s.id, label: s.nav })),
    ...(faq ? [{ id: faqId, label: 'Hỗ trợ & Giải đáp' }] : []),
  ]
  return (
    <PageContainer className="flex flex-col gap-8">
      <PageSectionHeader title={title} size="display" />
      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <GuideNaviPanel title={faq ? 'Hướng dẫn' : 'Nội dung'} items={nav}>
          <div className="rounded-card bg-brand-soft/60 p-5">
            <p className="font-heading text-subtitle font-bold text-ink">{asideCard.title}</p>
            <p className="mt-2 text-small text-text-2">{asideCard.text}</p>
            {asideCard.link && (
              <Link
                href={asideCard.link.href}
                className="mt-3 inline-block text-small font-semibold text-brand hover:underline"
              >
                {asideCard.link.label}
              </Link>
            )}
          </div>
        </GuideNaviPanel>
        <LegalArticle
          sections={sections.map((s) => ({ id: s.id, title: s.title, content: s.blocks.map(renderBlock) }))}
          footer={
            faq && (
              <section
                id={faqId}
                className="mt-8 scroll-mt-[calc(var(--header-h)+20px)] border-t border-line-2 pt-8"
              >
                <h2 className="text-[21px] leading-7">
                  {String(sections.length + 1).padStart(2, '0')}. Hỗ trợ & Giải đáp
                </h2>
                <div className="mt-4 flex flex-col gap-3">
                  {faq.map((f, i) => (
                    <FAQAccordionItem
                      key={f.question}
                      question={`${i + 1}. ${f.question}`}
                      answer={f.answer}
                      defaultOpen={i < 2}
                    />
                  ))}
                </div>
              </section>
            )
          }
        />
      </div>
      {supportBanner && <SupportBanner />}
    </PageContainer>
  )
}
