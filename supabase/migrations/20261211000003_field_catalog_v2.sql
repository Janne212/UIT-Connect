-- U-86: danh mục lĩnh vực mới, 12 lĩnh vực (thay 18 lĩnh vực của U-83, 20261211000002). Frontend: FIELD_CATALOG ở
-- src/constants/options.ts; danh sách kèm mô tả ở docs/NGHIEP-VU.md mục 16.1.
--   1. Đổi tên tại chỗ (giữ id, bài đã gắn nhãn đi theo tên mới): "Trí tuệ nhân tạo" -> "Trí tuệ nhân tạo (AI)",
--      "Kỹ thuật phần mềm" -> "Phát triển phần mềm", "Robot & Tự động hóa" -> "Robotics & Tự động hóa".
--   2. Thêm lĩnh vực còn thiếu ("Khoa học máy tính"); lĩnh vực đã có mà đang tắt thì bật lại.
--   3. Tắt (is_active = false) lĩnh vực không còn trong danh mục. Không xóa: bài cũ vẫn hiện lĩnh vực đó, nhưng
--      app.ensure_tag chỉ tìm nhãn đang bật nên bài mới / bài sửa không chọn được nữa (lỗi "không có trong danh mục").
-- Slug tính bằng app.slugify, giống cách form tìm nhãn theo tên (tagSlug ở src/lib/format.ts).
-- Công nghệ / kỹ năng (SKILL_GROUPS) không cần migration: chưa có thì app.ensure_tag tự tạo nhãn khi đăng bài.

do $$
declare
  v_catalog text[] := array[
    'Trí tuệ nhân tạo (AI)',
    'Dữ liệu & Phân tích',
    'Khoa học máy tính',
    'Phát triển phần mềm',
    'Web / Mobile',
    'An toàn thông tin',
    'Thị giác máy tính',
    'Xử lý ngôn ngữ tự nhiên',
    'Hệ nhúng & IoT',
    'Robotics & Tự động hóa',
    'Điện toán đám mây & DevOps',
    'Blockchain & Fintech'
  ];
  v_rename text[][] := array[
    array['Trí tuệ nhân tạo', 'Trí tuệ nhân tạo (AI)'],
    array['Kỹ thuật phần mềm', 'Phát triển phần mềm'],
    array['Robot & Tự động hóa', 'Robotics & Tự động hóa']
  ];
  i integer;
begin
  -- 1. Đổi tên (bỏ qua nếu tên mới đã có: chạy lại migration, hoặc ai đó đã tạo nhãn tên mới)
  for i in 1 .. array_length(v_rename, 1) loop
    update public."Tag" t
       set name = v_rename[i][2], slug = app.slugify(v_rename[i][2]), is_active = true
     where t.tag_kind = 'field' and t.slug = app.slugify(v_rename[i][1])
       and not exists (select 1 from public."Tag" x
                        where x.tag_kind = 'field' and x.slug = app.slugify(v_rename[i][2]));
  end loop;

  -- 2. Thêm lĩnh vực còn thiếu, bật lại lĩnh vực trong danh mục (tên viết đúng như danh mục)
  insert into public."Tag" (tag_kind, name, slug)
  select 'field', n, app.slugify(n) from unnest(v_catalog) as n
  on conflict (tag_kind, slug) do update set name = excluded.name, is_active = true;

  -- 3. Tắt lĩnh vực ngoài danh mục
  update public."Tag" t
     set is_active = false
   where t.tag_kind = 'field' and t.is_active
     and t.slug <> all (select app.slugify(n) from unnest(v_catalog) as n);
end $$;
