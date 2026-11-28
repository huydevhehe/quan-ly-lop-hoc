-- 0034_drop_resources_school_id_not_null.sql
-- Cho phep resources (hoc lieu so, tien ich) khong bat buoc co school_id,
-- vi theo migration 0033 tai nguyen duoc quan ly va cach ly truc tiep theo created_by (auth.uid()).

alter table public.resources alter column school_id drop not null;
