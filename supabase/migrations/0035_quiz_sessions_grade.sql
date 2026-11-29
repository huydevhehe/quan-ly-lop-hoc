-- 0035_quiz_sessions_grade.sql
-- Bang diem hoc sinh thi hien dang lay "khoi lop" tu classes.grade (khoi co dinh cua lop),
-- KHONG PHAI khoi hoc sinh thuc su chon khi lam bai - sai hoan toan voi tai khoan dung 1
-- "Phong chung" cho ca 5 khoi, khien Bang diem loc theo khoi se khong thay bai vua nop.
-- Them cot grade luu dung khoi da chon luc thi, doc lap voi lop.
alter table public.quiz_sessions add column if not exists grade smallint;
