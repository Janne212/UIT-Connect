-- =============================================================================
-- S-06: danh sách Sản phẩm sinh viên trống khi đã đăng nhập (bộ mock large)
--
-- Lỗi:
--   * Policy ghi ptags_write, pci_write, im_write, ctag_write (migration 0002) khai báo FOR ALL nên
--     cũng là policy ĐỌC (permissive, nối OR với policy *_read). Khi người dùng đã đăng nhập đọc bảng
--     con, Postgres gọi app.owns_post() / app.owns_company() cho TỪNG dòng trước khi tới policy đọc.
--     Danh sách sản phẩm nhúng PostTag của mọi bài khớp điều kiện (khoảng 34.000 bài, 154.000 dòng
--     tag với SEED=large): 33,7 giây > statement_timeout 8 giây của role authenticated -> lớp nối trả
--     "Có lỗi xảy ra", trang /products và khối sản phẩm ở trang chủ trống. Khách (anon) không chịu
--     các policy này nên vẫn thấy danh sách (2,5 giây).
--   * Danh sách sản phẩm lọc post_type theo 3 giá trị (project, product, paper) nên không dùng được
--     thứ tự của ix_post_catalog (post_type, published_at): Postgres dựng phần nhúng cho mọi bài rồi
--     mới sắp xếp, kể cả với khách.
--
-- Cách sửa (không đổi quyền):
--   1. Tách 4 policy FOR ALL thành INSERT / UPDATE / DELETE với đúng biểu thức cũ. Quyền ghi giữ
--      nguyên; quyền đọc chỉ còn policy *_read: ptags_read / pci_read / im_read đọc qua RLS của Post
--      (đã gồm người đăng, thành viên nhóm của sản phẩm, GV / admin), ctag_read = true.
--   2. Index theo thời gian đăng và lượt xem trên tập bài công khai, để danh sách lấy theo thứ tự rồi
--      dừng sau một trang (sắp xếp Mới nhất / Cũ nhất / Xem nhiều).
-- =============================================================================

-- ---------------------------------------------------------------- 1. Tách policy ghi khỏi policy đọc
drop policy if exists ptags_write on public."PostTag";
drop policy if exists ptags_insert on public."PostTag";
drop policy if exists ptags_update on public."PostTag";
drop policy if exists ptags_delete on public."PostTag";
create policy ptags_insert on public."PostTag" for insert to authenticated
  with check (app.owns_post(post_id) or app.is_staff());
create policy ptags_update on public."PostTag" for update to authenticated
  using (app.owns_post(post_id) or app.is_staff()) with check (app.owns_post(post_id) or app.is_staff());
create policy ptags_delete on public."PostTag" for delete to authenticated
  using (app.owns_post(post_id) or app.is_staff());

drop policy if exists pci_write on public."PostContentItem";
drop policy if exists pci_insert on public."PostContentItem";
drop policy if exists pci_update on public."PostContentItem";
drop policy if exists pci_delete on public."PostContentItem";
create policy pci_insert on public."PostContentItem" for insert to authenticated
  with check (app.owns_post(post_id) or app.is_staff());
create policy pci_update on public."PostContentItem" for update to authenticated
  using (app.owns_post(post_id) or app.is_staff()) with check (app.owns_post(post_id) or app.is_staff());
create policy pci_delete on public."PostContentItem" for delete to authenticated
  using (app.owns_post(post_id) or app.is_staff());

drop policy if exists im_write on public."ItemMember";
drop policy if exists im_insert on public."ItemMember";
drop policy if exists im_update on public."ItemMember";
drop policy if exists im_delete on public."ItemMember";
create policy im_insert on public."ItemMember" for insert to authenticated
  with check (app.owns_post(item_id) or app.is_team_leader(team_id));
create policy im_update on public."ItemMember" for update to authenticated
  using (app.owns_post(item_id) or app.is_team_leader(team_id))
  with check (app.owns_post(item_id) or app.is_team_leader(team_id));
create policy im_delete on public."ItemMember" for delete to authenticated
  using (app.owns_post(item_id) or app.is_team_leader(team_id));

drop policy if exists ctag_write on public."CompanyTag";
drop policy if exists ctag_insert on public."CompanyTag";
drop policy if exists ctag_update on public."CompanyTag";
drop policy if exists ctag_delete on public."CompanyTag";
create policy ctag_insert on public."CompanyTag" for insert to authenticated
  with check (app.owns_company(company_id));
create policy ctag_update on public."CompanyTag" for update to authenticated
  using (app.owns_company(company_id)) with check (app.owns_company(company_id));
create policy ctag_delete on public."CompanyTag" for delete to authenticated
  using (app.owns_company(company_id));

-- ---------------------------------------------------------------- 2. Index cho danh sách công khai
-- Cùng điều kiện với ix_post_catalog (danh mục công khai), không có post_type ở đầu: danh sách sản phẩm
-- (3 loại bài) đọc theo thứ tự rồi lọc post_type, dừng khi đủ một trang.
create index if not exists ix_post_catalog_time on public."Post" (published_at desc)
  where review_status = 'approved' and hidden_at is null and deleted_at is null;
create index if not exists ix_post_catalog_views on public."Post" (view_count desc, published_at desc)
  where review_status = 'approved' and hidden_at is null and deleted_at is null;
