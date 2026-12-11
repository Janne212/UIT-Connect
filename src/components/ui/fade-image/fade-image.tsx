'use client'

import { useEffect, useRef, useState, type ImgHTMLAttributes } from 'react'
import Icon from '../icon/icon'
import { checkImage } from '@/lib/image'

export interface FadeImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  /** U-39: ảnh dùng thay khi ảnh chính không tải được (vd ảnh bìa mặc định theo lĩnh vực) */
  fallbackSrc?: string
  /** U-39: chữ trên khối thay thế khi không tải được ảnh nào (mặc định = alt), vd "Ảnh bìa", "Logo FPT" */
  label?: string
}

/**
 * U-35: ảnh hiện dần khi tải xong thay vì bật ra (CSS ở globals.css: img[data-fade]:not([data-loaded]) ẩn,
 * chỉ khi html[data-motion]). Ảnh đã có sẵn trong bộ nhớ đệm (tải xong trước khi React gắn vào) cũng được đánh dấu.
 * U-39: trong lúc tải, khung chứa có thể hiện vệt sáng chạy qua (CardCover: has-[>img:not([data-loaded])]:skeleton).
 * Ảnh lỗi (mạng yếu, tệp bị xóa) thì thử fallbackSrc; vẫn lỗi thì hiện khối thay thế: biểu tượng ảnh hỏng + tên ảnh,
 * thay cho biểu tượng ảnh vỡ của trình duyệt.
 */
export default function FadeImage({
  className = '',
  onLoad,
  onError,
  fallbackSrc,
  label,
  src,
  alt,
  ...props
}: FadeImageProps) {
  const ref = useRef<HTMLImageElement>(null)
  // các địa chỉ đã lỗi: dùng lần lượt src -> fallbackSrc -> khối thay thế
  const [failed, setFailed] = useState<string[]>([])
  const current = [src, fallbackSrc].find(
    (s): s is string => typeof s === 'string' && !!s && !failed.includes(s),
  )

  useEffect(() => {
    const img = ref.current
    if (!img || !current) return
    if (!img.complete) {
      img.removeAttribute('data-loaded')
      return
    }
    // ảnh xong trước khi React gắn sự kiện (lúc tải trang): xem checkImage
    return checkImage(
      img,
      () => img.setAttribute('data-loaded', ''),
      () => setFailed((f) => [...f, current]),
    )
  }, [current])

  const text = label ?? alt
  if (!current) {
    return (
      <span
        role={text ? 'img' : undefined}
        aria-label={text || undefined}
        aria-hidden={text ? undefined : true}
        className={`flex flex-col items-center justify-center gap-1.5 bg-brand-softer p-3 text-center text-text-3 ${className}`}
      >
        <Icon name="image-off" size={22} />
        {text && <span className="line-clamp-2 text-caption font-semibold">{text}</span>}
      </span>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      data-fade=""
      {...props}
      src={current}
      alt={alt}
      onLoad={(e) => {
        e.currentTarget.setAttribute('data-loaded', '')
        onLoad?.(e)
      }}
      onError={(e) => {
        setFailed((f) => [...f, current])
        onError?.(e)
      }}
      className={`transition-[opacity,filter] duration-700 ease-smooth ${className}`}
    />
  )
}
