-- 0034_students_dob_gender.sql
-- UI cho sua Ngay sinh / Gioi tinh cua hoc sinh da co tu truoc nhung chua bao gio luu that
-- duoc (bang students chua tung co 2 cot nay) - them that de tinh nang hoat dong dung nhu
-- giao dien the hien, tranh kieu "nhin nhu luu duoc nhung thuc ra khong".
alter table public.students add column if not exists dob date;
alter table public.students add column if not exists gender text check (gender in ('Nam', 'Nữ'));
