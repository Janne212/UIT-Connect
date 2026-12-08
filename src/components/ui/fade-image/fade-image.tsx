'use client'

import { useEffect, useRef, type ImgHTMLAttributes } from 'react'

/**
 * U-35: ảnh hiện dần khi tải xong thay vì bật ra (CSS ở globals.css: img[data-fade]:not([data-loaded]) ẩn,
 * chỉ khi html[data-motion]). Ảnh đã có sẵn trong bộ nhớ đệm (tải xong trước khi React gắn vào) cũng được đánh dấu.
 * Lỗi tải cũng coi như xong để không giữ ảnh ẩn mãi.
 */
export default function FadeImage({ className = '', onLoad, onError, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const ref = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const img = ref.current
    if (!img) return
    if (img.complete) img.setAttribute('data-loaded', '')
    else img.removeAttribute('data-loaded')
  }, [props.src])

  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img
      ref={ref}
      data-fade=""
      {...props}
      onLoad={(e) => {
        e.currentTarget.setAttribute('data-loaded', '')
        onLoad?.(e)
      }}
      onError={(e) => {
        e.currentTarget.setAttribute('data-loaded', '')
        onError?.(e)
      }}
      className={`transition-[opacity,filter] duration-700 ease-smooth ${className}`}
    />
  )
}
