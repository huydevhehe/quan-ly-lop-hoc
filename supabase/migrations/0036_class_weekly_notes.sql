-- 0036_class_weekly_notes.sql
-- Nhan xet CHUNG cho CA LOP trong 1 tuan (vd "Lop hoc ngoan, lam bai tot") - khac voi
-- weekly_evaluations von la danh gia TUNG HOC SINH rieng le. Giao vien hieu lam o box
-- "Danh gia Tuan" truoc day la cho ca lop nhung thuc ra chi dan sang khung tim 1 hoc sinh.

create table if not exists public.class_weekly_notes (
    id uuid primary key default gen_random_uuid(),
    class_id uuid not null references public.classes(id) on delete cascade,
    week_number smallint not null check (week_number between 1 and 35),
    note text not null default '',
    updated_at timestamptz not null default now(),
    unique (class_id, week_number)
);

alter table public.class_weekly_notes enable row level security;
create index if not exists idx_class_weekly_notes_class_id on public.class_weekly_notes(class_id);

create policy "class_weekly_notes_select" on public.class_weekly_notes
    for select
    to authenticated
    using (public.is_class_owner(class_id));

create policy "class_weekly_notes_insert" on public.class_weekly_notes
    for insert
    to authenticated
    with check (public.is_class_owner(class_id));

create policy "class_weekly_notes_update" on public.class_weekly_notes
    for update
    to authenticated
    using (public.is_class_owner(class_id))
    with check (public.is_class_owner(class_id));

create policy "class_weekly_notes_delete" on public.class_weekly_notes
    for delete
    to authenticated
    using (public.is_class_owner(class_id));
