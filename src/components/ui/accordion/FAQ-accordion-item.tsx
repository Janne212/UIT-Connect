'use client'

import { useId, useState } from 'react'

export interface FAQAccordionItemProps {
  question: string
  answer: string
  defaultOpen?: boolean
}

/**
 * Một câu hỏi thường gặp, bấm để mở / đóng (Figma: mục "Hỗ trợ & Giải đáp").
 * U-35: phần trả lời mở / đóng mượt (cao dần + hiện dần) thay vì bật ra (trước dùng <details>, không tạo hiệu ứng
 * được). Khi đóng, phần trả lời không nhận focus / không được đọc (inert).
 */
export default function FAQAccordionItem({ question, answer, defaultOpen = false }: FAQAccordionItemProps) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <div
      className={`overflow-hidden rounded-control border bg-white transition-colors hover:border-brand-soft ${
        open ? 'border-brand-soft' : 'border-line'
      }`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left text-subtitle font-semibold text-text"
      >
        <span>{question}</span>
        <svg
          aria-hidden="true"
          className={`size-4 shrink-0 text-text-3 transition-transform duration-300 ease-smooth ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div
        id={id}
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-[420ms] ease-smooth ${
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            className={`border-t border-line-2 px-5 py-4 text-body leading-[1.7] text-text-2 transition-opacity duration-300 ${
              open ? 'opacity-100 delay-100' : 'opacity-0'
            }`}
          >
            {answer}
          </div>
        </div>
      </div>
    </div>
  )
}
