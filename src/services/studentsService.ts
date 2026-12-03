import { supabase } from '../lib/supabaseClient';
import { Student } from '../types';

export interface StudentInput {
  code: string;
  name: string;
  gender?: 'Nam' | 'Nữ' | string;
  dob?: string;
  avatar?: string;
}

/**
 * Lấy danh sách học sinh theo lớp
 */
export async function listStudentsByClass(classId: string): Promise<Student[]> {
  const { data, error } = await supabase
    .from('students')
    .select('id, class_id, student_code, full_name, avatar, dob, gender, created_at, order_index')
    .eq('class_id', classId)
    .order('order_index', { ascending: true });

  if (error) {
    throw new Error(`Lỗi khi lấy danh sách học sinh: ${error.message}`);
  }

  return (data || []).map((s: any) => ({
    id: s.id,
    classId: s.class_id,
    code: s.student_code,
    name: s.full_name,
    // KHONG fabricate gioi tinh "Nam" gia dinh khi chua nhap - cung 1 loi y het dob ben duoi:
    // hoc sinh CHUA CO gioi tinh that thi de trong ('') de giao vien biet con thieu, tranh viec
    // sao luu/xuat Excel lai vo tinh ghi "Nam" bia dat vao nhu la du lieu that.
    gender: (s.gender as 'Nam' | 'Nữ') || '',
    // KHONG fabricate ngay sinh gia dinh - hoc sinh chua co ngay sinh that thi de trong, tranh
    // hien thi 1 ngay bia dat khien giao vien tuong day la du lieu that (xem upsertStudents).
    dob: s.dob || '',
    avatar: s.avatar || '',
    attendance: 'present',
    stars: 0,
    speeches: 0,
    orderIndex: s.order_index ?? undefined,
  }));
}

/**
 * Thêm danh sách học sinh vào lớp.
 * Giữ nguyên lỗi vi phạm Unique Constraint của Postgres nếu mã học sinh trùng lặp trong cùng một lớp.
 */
export async function upsertStudents(classId: string, students: StudentInput[]): Promise<Student[]> {
  if (students.length === 0) return [];

  // Tiep tuc danh so order_index tu vi tri lon nhat da co trong lop, giu dung
  // thu tu cac dong trong file Excel import (khong sap xep lai theo ma hoc sinh).
  const { data: maxRow } = await supabase
    .from('students')
    .select('order_index')
    .eq('class_id', classId)
    .order('order_index', { ascending: false })
    .limit(1)
    .maybeSingle();
  const startIndex = (maxRow?.order_index || 0) + 1;

  const payload = students.map((s, idx) => ({
    class_id: classId,
    student_code: s.code.trim(),
    full_name: s.name.trim(),
    avatar: s.avatar || null,
    dob: s.dob || null,
    gender: s.gender || null,
    order_index: startIndex + idx,
  }));

  const { data, error } = await supabase
    .from('students')
    .insert(payload)
    .select();

  if (error) {
    throw new Error(error.message);
  }

  return (data || [])
    .map((s: any) => ({
      id: s.id,
      classId: s.class_id,
      code: s.student_code,
      name: s.full_name,
      gender: (s.gender as 'Nam' | 'Nữ') || '',
      dob: s.dob || '',
      avatar: s.avatar || '',
      attendance: 'present' as const,
      stars: 0,
      speeches: 0,
      orderIndex: s.order_index ?? undefined,
    }))
    .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
}

/**
 * Cập nhật 1 học sinh đã tồn tại (sửa mã, tên, ngày sinh, giới tính).
 * Khác với upsertStudents (chỉ insert) - hàm này UPDATE đúng dòng theo id, không tạo bản ghi mới.
 */
export async function updateStudent(id: string, fields: Partial<StudentInput>): Promise<void> {
  const payload: Record<string, any> = {};
  if (fields.code !== undefined) payload.student_code = fields.code.trim();
  if (fields.name !== undefined) payload.full_name = fields.name.trim();
  if (fields.gender !== undefined) payload.gender = fields.gender;
  // Cot dob la kieu date trong Postgres - chuoi rong "" (khi hoc sinh chua co ngay sinh) bi
  // tu choi voi loi "invalid input syntax for type date" thay vi null, phai doi thanh null.
  if (fields.dob !== undefined) payload.dob = fields.dob || null;
  if (fields.avatar !== undefined) payload.avatar = fields.avatar;

  const { error } = await supabase
    .from('students')
    .update(payload)
    .eq('id', id);

  if (error) {
    throw new Error(`Không thể cập nhật học sinh: ${error.message}`);
  }
}

/**
 * Xóa học sinh theo ID
 */
export async function deleteStudent(id: string): Promise<void> {
  const { error } = await supabase
    .from('students')
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(`Không thể xóa học sinh: ${error.message}`);
  }
}
