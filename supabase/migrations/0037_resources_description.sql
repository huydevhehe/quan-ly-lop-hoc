-- 0037_resources_description.sql
-- Them mo ta/ghi chu cho tai nguyen (game/link/video) de giao vien giai thich cho hoc sinh
-- biet day la gi truoc khi bam vao choi/xem (vd "Game luyen go 10 ngon, choi 5 phut moi ngay").

alter table public.resources add column if not exists description text;
