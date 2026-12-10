/**
 * U-39: ảnh tải xong hoặc lỗi trước khi React gắn onLoad / onError (lúc tải trang, ảnh có sẵn trong bộ nhớ đệm) thì
 * hai sự kiện đó không chạy, nên khối thay thế cho ảnh lỗi không bao giờ hiện. Gọi trong useEffect sau khi gắn:
 * - ảnh chưa xong: không làm gì, onLoad / onError của React sẽ chạy;
 * - đo được kích thước: gọi onLoad;
 * - không đo được (ảnh lỗi, hoặc SVG không ghi kích thước): tải lại bằng một ảnh phụ (lấy từ bộ nhớ đệm) để biết chắc.
 * Trả hàm dọn cho useEffect.
 */
export function checkImage(img: HTMLImageElement, onLoad: (() => void) | undefined, onError: () => void) {
  if (!img.complete) return
  if (img.naturalWidth > 0) {
    onLoad?.()
    return
  }
  const probe = new Image()
  probe.onload = () => onLoad?.()
  probe.onerror = () => onError()
  probe.src = img.currentSrc || img.src
  return () => {
    probe.onload = null
    probe.onerror = null
  }
}
