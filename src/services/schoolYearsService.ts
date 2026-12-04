import { supabase } from '../lib/supabaseClient';

export interface SchoolYearItem {
  id: string;
  name: string;
  isActive: boolean;
}

/**
 * Lấy danh sách năm học thật trên server (bảng school_years)
 */
export async function listSchoolYears(): Promise<SchoolYearItem[]> {
  const { data, error } = await supabase
    .from('school_years')
    .select('id, name, is_active')
    .order('name', { ascending: false });

  if (error) {
    throw new Error(`Lỗi khi lấy danh sách năm học: ${error.message}`);
  }

  return (data || [])
    // "Chưa gán năm học" là nhãn MẶC ĐỊNH ở client cho lớp chưa có school_year_id (xem
    // classesService.ts) - không phải năm học thật. Một vài tài khoản (do bấm nhầm trước
    // đây) lại có 1 dòng THẬT trong bảng school_years trùng tên này, khiến app tưởng tài
    // khoản đã có "năm học thật" trong khi thực chất đó vẫn là nhãn rác. Lọc bỏ ở đây để
    // mọi nơi gọi listSchoolYears() đều không bị nhầm.
    .filter((y: any) => y.name?.trim() !== 'Chưa gán năm học')
    .map((y: any) => ({
      id: y.id,
      name: y.name,
      isActive: Boolean(y.is_active),
    }));
}

/**
 * Tạo mới một năm học (chỉ Quản trị viên được tạo theo luật RLS)
 */
export async function createSchoolYear(name: string): Promise<SchoolYearItem> {
  if (name.trim() === 'Chưa gán năm học') {
    throw new Error('"Chưa gán năm học" là nhãn hệ thống dùng riêng, không thể đặt làm tên năm học thật.');
  }
  const { data, error } = await supabase
    .from('school_years')
    .insert({ name: name.trim() })
    .select('id, name, is_active')
    .single();

  if (error || !data) {
    throw new Error(`Không thể tạo năm học mới: ${error?.message || 'Lỗi không xác định'}`);
  }

  return {
    id: data.id,
    name: data.name,
    isActive: Boolean(data.is_active),
  };
}

/**
 * Xóa hẳn 1 năm học thật khỏi bảng school_years (chỉ Quản trị viên được xóa theo luật RLS).
 * Lớp học thuộc năm này không bị xóa theo (school_year_id chỉ ON DELETE SET NULL), nên phải
 * tự xóa/di chuyển lớp của năm học đó TRƯỚC khi gọi hàm này nếu muốn xóa cả lớp.
 */
export async function deleteSchoolYear(id: string): Promise<void> {
  const { error } = await supabase.from('school_years').delete().eq('id', id);
  if (error) {
    throw new Error(`Không thể xóa năm học: ${error.message}`);
  }
}
