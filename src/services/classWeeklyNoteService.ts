import { supabase } from '../lib/supabaseClient';

/**
 * Nhận xét CHUNG cho cả lớp trong 1 tuần (khác với đánh giá từng học sinh riêng lẻ).
 */
export async function getClassWeeklyNote(classId: string, weekNumber: number): Promise<string> {
  const { data, error } = await supabase
    .from('class_weekly_notes')
    .select('note')
    .eq('class_id', classId)
    .eq('week_number', weekNumber)
    .maybeSingle();

  if (error) {
    throw new Error(`Lỗi khi tải nhận xét tuần của lớp: ${error.message}`);
  }
  return data?.note || '';
}

export async function saveClassWeeklyNote(classId: string, weekNumber: number, note: string): Promise<void> {
  const { error } = await supabase
    .from('class_weekly_notes')
    .upsert(
      { class_id: classId, week_number: weekNumber, note: note.trim(), updated_at: new Date().toISOString() },
      { onConflict: 'class_id,week_number' }
    );

  if (error) {
    throw new Error(`Không thể lưu nhận xét tuần của lớp: ${error.message}`);
  }
}

export async function deleteClassWeeklyNote(classId: string, weekNumber: number): Promise<void> {
  const { error } = await supabase
    .from('class_weekly_notes')
    .delete()
    .eq('class_id', classId)
    .eq('week_number', weekNumber);

  if (error) {
    throw new Error(`Không thể xóa nhận xét tuần của lớp: ${error.message}`);
  }
}
