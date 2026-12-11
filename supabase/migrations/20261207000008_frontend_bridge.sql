-- =====================================================================================
-- UIT CONNECT — giai đoạn 2, bước 8: chỗ chỉnh nhỏ để nối giao diện với backend
--
-- 1. "Kết quả nổi bật" của sản phẩm: form frontend nhập chữ tự do, mỗi dòng một ý (FLOW mục 9); dữ liệu mock có
--    thêm các ô số liệu (giá trị + nhãn). Ràng buộc cũ ck_content_metric bắt mọi dòng highlight phải có
--    metric_value nên không lưu được dòng chữ tự do. Nay: highlight có thể có hoặc không có metric_value; các loại
--    nội dung khác (yêu cầu, bàn giao, quyền lợi) vẫn không được có metric_value.
--    (Phần "trường nào bắt buộc" của L-28 vẫn tạm hoãn.)
-- =====================================================================================

alter table public."PostContentItem" drop constraint if exists ck_content_metric;
alter table public."PostContentItem"
  add constraint ck_content_metric check (metric_value is null or content_kind = 'highlight');
