-- =====================================================================================
-- UIT CONNECT — bỏ bảng "ItemMember" (D-09). Quyết định ngày 10/12/2026.
--
-- Từ L-18 (20261207000004) tác giả sản phẩm = thành viên đang hoạt động của nhóm (sản phẩm cá nhân: người đăng), RPC
-- không ghi "ItemMember" nữa và không còn code nào đọc bảng (bảng trống ở mọi bộ dữ liệu mock). Xóa bảng kèm index,
-- policy (im_read, im_insert, im_update, im_delete), trigger trg_itemmember_check và hàm trigger.
-- =====================================================================================

drop table if exists public."ItemMember";
drop function if exists app.tg_itemmember_check();
