export interface FAQAccordionItemProps {
  question: string
  answer: string
  defaultOpen?: boolean
}

/** Một câu hỏi thường gặp, bấm để mở / đóng (Figma: mục "Hỗ trợ & Giải đáp") */
export default function FAQAccordionItem({ question, answer, defaultOpen = false }: FAQAccordionItemProps) {
  return (
    <details
      className="group overflow-hidden rounded-control border border-line bg-white transition-colors open:border-brand-soft hover:border-brand-soft"
      open={defaultOpen}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-subtitle font-semibold text-text [&::-webkit-details-marker]:hidden">
        <span>{question}</span>
        <svg
          aria-hidden="true"
          className="size-4 shrink-0 text-text-3 transition-transform duration-200 group-open:rotate-180"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="border-t border-line-2 px-5 py-4 text-body leading-[1.7] text-text-2">{answer}</div>
    </details>
  )
}
