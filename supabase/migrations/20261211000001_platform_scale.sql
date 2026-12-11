-- =====================================================================================
-- UIT CONNECT — giao diện theo lượng dữ liệu của nền tảng (U-41 phần Supabase, U-64). Yêu cầu ngày 11/12/2026.
--
-- Trang chủ (trang giới thiệu cho khách) và trang Bài toán / Sản phẩm có ba giao diện, chọn theo số dòng của bảng
-- "Post" (mọi loại bài, mọi trạng thái duyệt; không tính bài đã xóa mềm vì người dùng coi là đã xóa):
--   empty (mới lập) = chưa có dòng nào
--   few   (ít)      = dưới SystemSetting.home_few_posts (20) dòng
--   many  (nhiều)   = từ home_few_posts dòng trở lên
-- Trước đây chế độ Supabase luôn dùng số liệu cố định (src/constants/home.ts), chế độ dữ liệu mẫu dùng mốc 10 bài đã
-- duyệt.
--
-- Khách không đọc được bài chưa duyệt và kết nối (RLS), nên hai RPC chạy SECURITY DEFINER và chỉ trả số đếm cùng các
-- trường trang chủ cần (không trả email, số điện thoại, đề xuất, tệp):
--   platform_scale(): mức dữ liệu (trang Bài toán / Sản phẩm)
--   home_overview():  mức dữ liệu, 4 con số, số sản phẩm theo khoa, doanh nghiệp đã hợp tác, dự án tiêu biểu
-- Kết quả của kết nối đã hoàn thành vốn hiện công khai ở hồ sơ sinh viên / nhóm (U-52), trang chủ dùng cùng nội dung.
-- =====================================================================================

insert into public."SystemSetting" (setting_key, value, description) values
  ('home_few_posts', '20',
   'U-41: bảng Post (không tính bài đã xóa mềm) dưới số dòng này thì trang chủ, trang Bài toán / Sản phẩm dùng giao diện "ít dữ liệu"; chưa có dòng nào = "mới lập"')
on conflict (setting_key) do nothing;

-- Mức dữ liệu. Chỉ đếm tới home_few_posts dòng (đủ để phân biệt ba mức), nên nhanh cả khi có hàng chục nghìn bài.
-- Gọi trong hàm SECURITY DEFINER (đếm cả bài khách không đọc được).
create or replace function app.platform_scale() returns text
language sql stable
set search_path = public
as $$
  with s as (select greatest(app.setting_int('home_few_posts', 20), 1) as few),
       c as (select count(*) as n
               from (select 1 from public."Post" p where p.deleted_at is null limit (select few from s)) x)
  select case when c.n = 0 then 'empty' when c.n < s.few then 'few' else 'many' end
  from c, s
$$;
revoke all on function app.platform_scale() from public;

create or replace function public.platform_scale() returns text
language sql stable security definer
set search_path = public
as $$ select app.platform_scale() $$;
revoke all on function public.platform_scale() from public;
grant execute on function public.platform_scale() to anon, authenticated;

-- Số liệu của trang chủ (cùng cách tính với chế độ dữ liệu mẫu, src/api/home.ts):
--   problems:    bài toán công khai (đã duyệt, không ẩn, không xóa) còn mở: chưa có kết nối, hạn từ hôm nay (giờ VN)
--   products:    sản phẩm công khai
--   connections: kết nối đã chấp nhận (đang thực hiện + đã hoàn thành)
--   faculty_products: số sản phẩm công khai theo mã khoa trong bảng "Faculty"
--   partners:    doanh nghiệp có kết nối đã chấp nhận (nhiều kết nối đứng trước, tối đa 24): lĩnh vực chính (lĩnh vực
--                gặp nhiều nhất ở bài toán của các kết nối, không có thì ở bài toán của doanh nghiệp), số kết nối, số
--                kết nối hoàn thành, kết quả của kết nối hoàn thành gần nhất
--   showcase:    dự án tiêu biểu = kết nối đã hoàn thành được doanh nghiệp chấm 5 sao hoặc được giảng viên chọn
--                (is_showcase); mới nhất trước, tối đa 12, bỏ kết nối của bài đã xóa
create or replace function public.home_overview() returns jsonb
language sql stable security definer
set search_path = public
as $$
  -- sản phẩm công khai theo khoa (khoa trống: chỉ tính vào tổng số sản phẩm)
  with items as (
    select f.code, count(*) as n
    from public."PortfolioItem" it
    join public."Post" p on p.id = it.id
    left join public."Faculty" f on f.id = it.faculty_id
    where p.review_status = 'approved' and p.hidden_at is null and p.deleted_at is null
    group by f.code
  ),
  accepted as (
    select cr.id, cr.company_id, cr.problem_id, cr.status, cr.outcome_summary,
           coalesce(cr.ended_at, cr.updated_at) as done_at
    from public."ConnectionRequest" cr
    where cr.status in ('in_progress', 'completed')
  ),
  partner as (
    select c.id, c.name, c.logo_url, nullif(btrim(c.extra ->> 'short_name'), '') as short_name,
           coalesce(c.partner_since_year::text, to_char(c.created_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY')) as since,
           count(*) as connections,
           count(*) filter (where a.status = 'completed') as completed,
           (array_agg(btrim(a.outcome_summary) order by a.done_at desc)
              filter (where a.status = 'completed' and nullif(btrim(a.outcome_summary), '') is not null))[1] as highlight
    from accepted a
    join public."Company" c on c.id = a.company_id
    group by c.id
    order by count(*) desc, c.name
    limit 24
  ),
  showcase as (
    select c.name as company, nullif(btrim(c.extra ->> 'short_name'), '') as short_name,
           coalesce(pp.title, ip.title, 'Kết nối') as title,
           coalesce(nullif(btrim(cr.outcome_summary), ''), nullif(btrim(cr.deliverable_name), ''), pp.summary, ip.summary, '')
             as description,
           greatest(1, round(extract(epoch from coalesce(cr.ended_at, cr.updated_at) - coalesce(cr.started_at, cr.created_at))
                             / 604800))::int as weeks,
           it.cover_image_url as cover_url,
           coalesce(cr.ended_at, cr.updated_at) as done_at
    from public."ConnectionRequest" cr
    join public."Company" c on c.id = cr.company_id
    left join public."Post" pp on pp.id = cr.problem_id
    left join public."Post" ip on ip.id = cr.item_id
    left join public."PortfolioItem" it on it.id = cr.item_id
    where cr.status = 'completed'
      and pp.deleted_at is null and ip.deleted_at is null
      and (cr.is_showcase or exists (select 1 from public."ConnectionReview" rv
                                      where rv.connection_id = cr.id and rv.reviewer_side = 'company' and rv.rating = 5))
    order by coalesce(cr.ended_at, cr.updated_at) desc
    limit 12
  )
  select jsonb_build_object(
    'scale', app.platform_scale(),
    'problems', (select count(*) from public."BusinessProblem" bp
                  join public."Post" p on p.id = bp.id
                  where bp.solve_status = 'open' and bp.deadline_on >= app.today_vn()
                    and p.review_status = 'approved' and p.hidden_at is null and p.deleted_at is null),
    'products', (select coalesce(sum(n), 0) from items),
    'connections', (select count(*) from accepted),
    'faculty_products', (select coalesce(jsonb_object_agg(code, n), '{}'::jsonb) from items where code is not null),
    'partners', (select coalesce(jsonb_agg(jsonb_build_object(
                     'name', p.name, 'short_name', p.short_name, 'logo_url', p.logo_url, 'since', p.since,
                     'field', coalesce(cf.name, pf.name), 'connections', p.connections, 'completed', p.completed,
                     'highlight', p.highlight)
                   order by p.connections desc, p.name), '[]'::jsonb)
                   from partner p
                   -- lĩnh vực chính: thẻ lĩnh vực đầu tiên của từng bài toán, lấy giá trị gặp nhiều nhất
                   left join lateral (
                     select t.name
                     from accepted a
                     cross join lateral (select tg.name from public."PostTag" pt join public."Tag" tg on tg.id = pt.tag_id
                                          where pt.post_id = a.problem_id and tg.tag_kind = 'field'
                                          order by pt.sort_order, tg.id limit 1) t
                     where a.company_id = p.id
                     group by t.name order by count(*) desc, t.name limit 1
                   ) cf on true
                   left join lateral (
                     select t.name
                     from public."BusinessProblem" bp
                     join public."Post" bpp on bpp.id = bp.id
                       and bpp.review_status = 'approved' and bpp.hidden_at is null and bpp.deleted_at is null
                     cross join lateral (select tg.name from public."PostTag" pt join public."Tag" tg on tg.id = pt.tag_id
                                          where pt.post_id = bp.id and tg.tag_kind = 'field'
                                          order by pt.sort_order, tg.id limit 1) t
                     where bp.company_id = p.id and cf.name is null
                     group by t.name order by count(*) desc, t.name limit 1
                   ) pf on true),
    'showcase', (select coalesce(jsonb_agg(jsonb_build_object(
                     'company', s.company, 'short_name', s.short_name, 'title', s.title, 'description', s.description,
                     'weeks', s.weeks, 'cover_url', s.cover_url)
                   order by s.done_at desc), '[]'::jsonb)
                   from showcase s)
  )
$$;
revoke all on function public.home_overview() from public;
grant execute on function public.home_overview() to anon, authenticated;
