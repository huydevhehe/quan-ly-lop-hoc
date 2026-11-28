import { supabase } from '../lib/supabaseClient';
import { UserAccount } from '../types';

export type AuthResult = { profile: UserAccount } | { error: string };
export type StudentJoinResult = { classId: string } | { error: string };

export const AUTO_EMAIL_SUFFIX = '@qllh.edu.vn';

/**
 * Cắt bỏ đuôi nội bộ @qllh.edu.vn nếu có để chỉ giữ lại tên đăng nhập thuần túy (trungkien, ngocdu).
 * Nếu người dùng cố tình nhập email thật (ví dụ @gmail.com) thì giữ nguyên.
 */
export function normalizeStaffUsername(raw: string): string {
  if (!raw) return '';
  if (raw.toLowerCase().endsWith(AUTO_EMAIL_SUFFIX)) {
    return raw.slice(0, -AUTO_EMAIL_SUFFIX.length);
  }
  return raw;
}

/**
 * Xử lý chuỗi đăng nhập: nếu người dùng gõ email (@gmail...) thì giữ nguyên;
 * nếu gõ tên đăng nhập ngắn thì ghép ngầm đuôi @qllh.edu.vn để Supabase Auth hiểu.
 */
export function resolveStaffLoginEmail(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  return `${trimmed.toLowerCase()}${AUTO_EMAIL_SUFFIX}`;
}

/**
 * Đăng nhập dành cho Giáo viên / Quản trị viên bằng tên đăng nhập hoặc email & mật khẩu
 */
export async function signInStaff(usernameOrEmail: string, password: string): Promise<AuthResult> {
  const emailToUse = resolveStaffLoginEmail(usernameOrEmail);
  const trimmedPassword = password.trim();

  // Thử đăng nhập bằng password trước, nếu thất bại thử tiếp với trimmedPassword (chống dính dấu cách thừa do copy/gõ)
  let authData: any = null;
  let authError: any = null;

  const res1 = await supabase.auth.signInWithPassword({
    email: emailToUse,
    password,
  });

  if (res1.error && password !== trimmedPassword) {
    const res2 = await supabase.auth.signInWithPassword({
      email: emailToUse,
      password: trimmedPassword,
    });
    authData = res2.data;
    authError = res2.error;
  } else {
    authData = res1.data;
    authError = res1.error;
  }

  if (authError || !authData?.user) {
    return { error: 'Sai tên đăng nhập hoặc mật khẩu' };
  }

  // Lấy profile tương ứng từ database (bảng profiles)
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, avatar')
    .eq('id', authData.user.id)
    .single();

  if (profileError || !profile) {
    return { error: 'Không tìm thấy hồ sơ người dùng trong hệ thống' };
  }

  const rawUsername = profile.email || usernameOrEmail;
  const mappedUser: UserAccount = {
    id: profile.id,
    username: normalizeStaffUsername(rawUsername),
    fullName: profile.full_name || 'Người dùng',
    role: profile.role as 'admin' | 'teacher',
    status: 'active',
    avatar: profile.avatar || undefined,
    createdAt: new Date().toISOString(),
  };

  return { profile: mappedUser };
}

/**
 * Học sinh đăng nhập ẩn danh và tham gia lớp học thông qua mã phòng (roomCode)
 */
export async function signInStudentWithRoomCode(
  roomCode: string,
  _studentDisplayName?: string
): Promise<StudentJoinResult> {
  const normalizedCode = roomCode.trim().toUpperCase();

  // Đăng nhập Anonymous Auth
  const { data: authData, error: authError } = await supabase.auth.signInAnonymously();

  if (authError || !authData.user) {
    return { error: 'Không thể tạo phiên đăng nhập ẩn danh cho học sinh' };
  }

  // Tra cứu xem có lớp nào khớp với room_code không. Dùng RPC SECURITY DEFINER
  // (find_class_id_by_room_code) thay vì SELECT thẳng vào bảng classes, vì RLS
  // "classes_anon_select" chỉ cho phép xem lớp SAU KHI đã có room_sessions —
  // ở bước tra cứu này thì chưa có, nên SELECT trực tiếp sẽ luôn bị chặn.
  const { data: classId, error: classError } = await supabase.rpc('find_class_id_by_room_code', {
    p_room_code: normalizedCode,
  });

  if (classError || !classId) {
    // Không tìm thấy phòng -> Hủy phiên anon vừa tạo để tránh rác
    await supabase.auth.signOut();
    return { error: 'Mã phòng không đúng' };
  }

  // Lưu phiên vào bảng room_sessions
  const { error: sessionError } = await supabase.from('room_sessions').insert({
    auth_uid: authData.user.id,
    class_id: classId,
  });

  if (sessionError) {
    await supabase.auth.signOut();
    return { error: 'Lỗi khi lưu phiên vào phòng học' };
  }

  return { classId };
}

/**
 * Đăng xuất khỏi hệ thống
 */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

/**
 * Khôi phục phiên đăng nhập thật (nếu có) khi tải lại trang.
 * Trả về null nếu chưa đăng nhập, hoặc đang đăng nhập ẩn danh (học sinh).
 */
export async function restoreSession(): Promise<UserAccount | null> {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session?.user || session.user.is_anonymous) {
    return null;
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, avatar')
    .eq('id', session.user.id)
    .single();

  if (error || !profile || (profile.role !== 'admin' && profile.role !== 'teacher')) {
    return null;
  }

  const rawUsername = profile.email || session.user.email || '';
  return {
    id: profile.id,
    username: normalizeStaffUsername(rawUsername),
    fullName: profile.full_name || 'Người dùng',
    role: profile.role,
    status: 'active',
    avatar: profile.avatar || undefined,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Lấy vai trò phiên hiện tại
 */
export async function getCurrentSession(): Promise<{ role: 'admin' | 'teacher' | 'student' | null }> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) {
    return { role: null };
  }

  if (session.user.is_anonymous) {
    return { role: 'student' };
  }

  // Tra cứu profile để biết admin hay teacher
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', session.user.id)
    .single();

  if (profile?.role === 'admin' || profile?.role === 'teacher') {
    return { role: profile.role };
  }

  return { role: 'teacher' };
}
