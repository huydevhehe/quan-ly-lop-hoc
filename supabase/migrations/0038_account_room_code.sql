-- 0038_account_room_code.sql
-- Theo yeu cau: doi tu "moi lop 1 ma phong rieng" sang "1 ma phong CHUNG CO DINH cho ca tai
-- khoan giao vien" (khong doi tru khi giao vien tu bam doi ma). Hoc sinh nhap dung 1 ma nay,
-- roi tu chon dung lop trong danh sach cac lop cua giao vien do (khong con dung ma rieng tung
-- lop nua). Ma cu tren tung lop (classes.room_code) GIU NGUYEN trong DB de khong mat du lieu,
-- nhung KHONG CON duoc client dung de dang nhap/tra cuu nua.

alter table public.profiles add column if not exists room_code text unique;

-- Sinh ma ngau nhien 6 ky tu (giong dinh dang ma lop cu) cho moi tai khoan giao vien/admin
-- CHUA co ma, dam bao khong trung nhau va khong trung voi ma lop cu (classes.room_code) de
-- tranh nham lan neu sau nay con cho nao con doi chieu ca 2 nguon.
do $$
declare
  rec record;
  new_code text;
  charset text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  for rec in select id from public.profiles where role in ('teacher','admin') and room_code is null loop
    loop
      new_code := '';
      for i in 1..6 loop
        new_code := new_code || substr(charset, 1 + floor(random() * length(charset))::int, 1);
      end loop;
      exit when not exists (select 1 from public.profiles where room_code = new_code)
            and not exists (select 1 from public.classes where room_code = new_code);
    end loop;
    update public.profiles set room_code = new_code where id = rec.id;
  end loop;
end $$;

-- RPC: liet ke cac lop cua 1 tai khoan giao vien theo MA PHONG CHUNG cua tai khoan do -
-- SECURITY DEFINER vi hoc sinh anon chua co room_sessions nao luc nay nen khong the SELECT
-- thang vao bang classes (giong ly do cua find_class_id_by_room_code o 0016). Chi tra ve
-- id/name/grade - khong lo du lieu nhay cam khac cua lop.
create or replace function public.list_classes_by_room_code(p_room_code text)
returns table(id uuid, name text, grade smallint)
language sql
security definer
set search_path = public
stable
as $$
  select c.id, c.name, c.grade
  from public.classes c
  join public.profiles p on p.id = c.created_by
  where p.room_code = upper(trim(p_room_code))
  order by c.grade, c.name;
$$;

grant execute on function public.list_classes_by_room_code(text) to anon;

-- RPC: hoc sinh xac nhan join DUNG 1 lop cu the da chon tu danh sach tren - van phai dung ma
-- phong CHUNG that de xac thuc (tranh client tu doan 1 classId linh tinh khong thuoc giao vien
-- co ma phong do). Tao/cap nhat room_sessions cho phien anon hien tai.
create or replace function public.join_class_via_room_code(p_room_code text, p_class_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class_id uuid;
begin
  select c.id into v_class_id
  from public.classes c
  join public.profiles p on p.id = c.created_by
  where p.room_code = upper(trim(p_room_code)) and c.id = p_class_id;

  if v_class_id is null then
    raise exception 'Mã phòng hoặc lớp không hợp lệ';
  end if;

  insert into public.room_sessions (auth_uid, class_id)
  values (auth.uid(), v_class_id)
  on conflict (auth_uid) do update set class_id = excluded.class_id, joined_at = now();

  return v_class_id;
end;
$$;

grant execute on function public.join_class_via_room_code(text, uuid) to anon;
