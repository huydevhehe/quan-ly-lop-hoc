import { supabase } from '../lib/supabaseClient';

export type AttendanceStatus = 'present' | 'excused' | 'unexcused';

export interface AttendanceRecord {
  status: AttendanceStatus;
  note?: string;
}

export interface SaveAttendanceInput {
  studentId: string;
  status: AttendanceStatus;
  note?: string;
}

/**
 * Lấy dữ liệu điểm danh theo lớp và số tuần (1-35)
 * Trả về Map / Record với key là student_id
 */
export async function getWeekAttendance(
  classId: string,
  weekNumber: number
): Promise<Record<string, AttendanceRecord>> {
  const { data, error } = await supabase
    .from('attendance')
    .select(`
      student_id,
      status,
      note,
      students!inner (
        class_id
      )
    `)
    .eq('students.class_id', classId)
    .eq('week_number', weekNumber);

  if (error) {
    throw new Error(`Lỗi khi tải điểm danh tuần ${weekNumber}: ${error.message}`);
  }

  const result: Record<string, AttendanceRecord> = {};
  for (const item of data || []) {
    result[item.student_id] = {
      status: item.status as AttendanceStatus,
      note: item.note || undefined,
    };
  }

  return result;
}

/**
 * Lưu / cập nhật điểm danh cả tuần cho danh sách học sinh (upsert tránh tạo dòng trùng)
 */
export async function saveWeekAttendance(
  weekNumber: number,
  records: SaveAttendanceInput[]
): Promise<void> {
  if (records.length === 0) return;

  const payload = records.map((r) => ({
    student_id: r.studentId,
    week_number: weekNumber,
    status: r.status,
    note: r.note || null,
  }));

  const { error } = await supabase
    .from('attendance')
    .upsert(payload, { onConflict: 'student_id,week_number' });

  if (error) {
    throw new Error(`Không thể lưu điểm danh tuần ${weekNumber}: ${error.message}`);
  }
}

/**
 * Xóa điểm danh của 1 học sinh trong 1 tuần (dùng khi giáo viên chọn "Để trống" - nghĩa là
 * không ghi nhận trạng thái gì, KHÔNG phải mặc định "Có mặt").
 */
export async function deleteWeekAttendance(studentId: string, weekNumber: number): Promise<void> {
  const { error } = await supabase
    .from('attendance')
    .delete()
    .eq('student_id', studentId)
    .eq('week_number', weekNumber);

  if (error) {
    throw new Error(`Không thể xóa điểm danh tuần ${weekNumber}: ${error.message}`);
  }
}

export interface EvaluationRecord {
  comment: string;
  rank: string;
}

/**
 * Lấy nhận xét/đánh giá của TẤT CẢ các tuần (1-35) trong 1 lớp CHỈ BẰNG 1 QUERY DUY NHẤT -
 * dùng khi cần nhận xét cả năm của cả lớp (vd: xuất Excel), thay vì gọi getWeekEvaluations 35
 * lần (35 round-trip riêng lẻ, rất chậm vì trình duyệt giới hạn số kết nối song song cùng lúc).
 * Trả về Map 2 lớp: student_id -> week_number -> { comment, rank }.
 */
export async function getAllWeeklyEvaluationsForClass(
  classId: string
): Promise<Record<string, Record<number, EvaluationRecord>>> {
  const { data, error } = await supabase
    .from('weekly_evaluations')
    .select(`
      student_id,
      week_number,
      comment,
      rank,
      students!inner (
        class_id
      )
    `)
    .eq('students.class_id', classId);

  if (error) {
    throw new Error(`Lỗi khi tải nhận xét cả năm: ${error.message}`);
  }

  const result: Record<string, Record<number, EvaluationRecord>> = {};
  for (const item of (data as any[]) || []) {
    if (!result[item.student_id]) result[item.student_id] = {};
    result[item.student_id][item.week_number] = {
      comment: item.comment || '',
      rank: item.rank || '',
    };
  }
  return result;
}

/**
 * Lấy nhận xét / đánh giá tuần của lớp theo số tuần (1-35)
 * Trả về Map / Record với key là student_id, value là { comment, rank }
 */
export async function getWeekEvaluations(
  classId: string,
  weekNumber: number
): Promise<Record<string, EvaluationRecord>> {
  const { data, error } = await supabase
    .from('weekly_evaluations')
    .select(`
      student_id,
      comment,
      rank,
      students!inner (
        class_id
      )
    `)
    .eq('students.class_id', classId)
    .eq('week_number', weekNumber);

  if (error) {
    throw new Error(`Lỗi khi tải nhận xét tuần ${weekNumber}: ${error.message}`);
  }

  const result: Record<string, EvaluationRecord> = {};
  for (const item of data || []) {
    if (item.comment || item.rank) {
      result[item.student_id] = { comment: item.comment || '', rank: item.rank || '' };
    }
  }

  return result;
}

/**
 * Lưu / cập nhật nhận xét + đánh giá (xếp loại) tuần cho 1 học sinh
 */
export async function saveWeekEvaluation(
  studentId: string,
  weekNumber: number,
  comment: string,
  rank: string = ''
): Promise<void> {
  const { error } = await supabase
    .from('weekly_evaluations')
    .upsert(
      {
        student_id: studentId,
        week_number: weekNumber,
        comment: comment.trim(),
        rank: rank || null,
      },
      { onConflict: 'student_id,week_number' }
    );

  if (error) {
    throw new Error(`Không thể lưu nhận xét: ${error.message}`);
  }
}

/**
 * Xóa hẳn đánh giá/nhận xét tuần của 1 học sinh (dùng khi giáo viên bấm "Xóa đánh giá" để
 * gỡ bỏ đánh giá đã chấm nhầm, khác với việc chỉ xóa trống rank/comment rồi lưu lại - trước đây
 * xóa trống rồi lưu sẽ KHÔNG xóa được dòng cũ trong weekly_evaluations, dữ liệu cũ vẫn còn).
 */
export async function deleteWeekEvaluation(studentId: string, weekNumber: number): Promise<void> {
  const { error } = await supabase
    .from('weekly_evaluations')
    .delete()
    .eq('student_id', studentId)
    .eq('week_number', weekNumber);

  if (error) {
    throw new Error(`Không thể xóa đánh giá tuần ${weekNumber}: ${error.message}`);
  }
}
