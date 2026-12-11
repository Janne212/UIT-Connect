-- U-83: mở rộng danh mục lĩnh vực cho form đăng bài toán / sản phẩm và bộ lọc (frontend: FIELDS ở
-- src/constants/options.ts; danh sách đầy đủ ở docs/NGHIEP-VU.md mục 16.1).
-- Lĩnh vực là danh mục cố định: app.replace_post_children chặn tên lĩnh vực không có trong bảng "Tag"
-- ('Lĩnh vực "…" không có trong danh mục'), nên lĩnh vực mới phải thêm bằng migration. Giữ nguyên 6 lĩnh vực cũ
-- (dữ liệu và seed đang dùng). Công nghệ / kỹ năng không cần thêm: chưa có thì app.ensure_tag tự tạo nhãn.
-- Slug tính bằng app.slugify, giống cách form tìm nhãn theo tên.

insert into public."Tag" (tag_kind, name, slug)
select 'field', n, app.slugify(n)
  from unnest(array[
    'Xử lý ngôn ngữ tự nhiên',
    'Điện toán đám mây & DevOps',
    'Mạng máy tính & Viễn thông',
    'Kỹ thuật phần mềm',
    'Hệ thống thông tin doanh nghiệp',
    'Thương mại điện tử',
    'Blockchain & Fintech',
    'Thiết kế UI/UX',
    'Game & Đồ họa máy tính',
    'Robot & Tự động hóa',
    'Công nghệ giáo dục',
    'Y tế số'
  ]) as n
on conflict (tag_kind, slug) do nothing;
