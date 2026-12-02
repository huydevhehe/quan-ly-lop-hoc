import { supabase } from '../lib/supabaseClient';
import { UserAccount } from '../types';

export type AuthResult = { profile: UserAccount } | { error: string };
export type StudentJoinResult = { classId: string } | { error: string };
export interface RoomClassOption {
  id: string;
  name: string;
  grade: number;
}
export type RoomClassListResult = { classes: RoomClassOption[] } | { error: string };

export const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateRandomRoomCode(): string {
  return Array.from({ length: 6 }, () => ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)]).join('');
}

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
 * Tra cứu danh sách lớp của 1 tài khoản giáo viên theo MÃ PHÒNG CHUNG của tài khoản đó
 * (không cần đăng nhập ẩn danh trước - chỉ đọc, không tạo phiên). Học sinh sẽ tự bấm chọn
 * đúng lớp mình trong danh sách này ở bước sau (xem joinClassByRoomCode).
 */
export async function listClassesByRoomCode(roomCode: string): Promise<RoomClassListResult> {
  const normalizedCode = roomCode.trim().toUpperCase();
  const { data, error } = await supabase.rpc('list_classes_by_room_code', {
    p_room_code: normalizedCode,
  });

  if (error) {
    return { error: 'Lỗi khi tra cứu mã phòng' };
  }
  if (!data || data.length === 0) {
    return { error: 'Mã phòng không đúng' };
  }

  return { classes: (data as any[]).map((c) => ({ id: c.id, name: c.name, grade: c.grade })) };
}

/**
 * Học sinh đăng nhập ẩn danh và tham gia ĐÚNG 1 lớp cụ thể đã chọn từ danh sách
 * (trả về bởi listClassesByRoomCode), vẫn phải xác thực lại bằng mã phòng chung thật của
 * tài khoản để tránh client tự đoán 1 classId không thuộc đúng giáo viên của mã đó.
 */
export async function joinClassByRoomCode(roomCode: string, classId: string): Promise<StudentJoinResult> {
  const normalizedCode = roomCode.trim().toUpperCase();

  // Đăng nhập Anonymous Auth
  const { data: authData, error: authError } = await supabase.auth.signInAnonymously();

  if (authError || !authData.user) {
    return { error: 'Không thể tạo phiên đăng nhập ẩn danh cho học sinh' };
  }

  const { data: joinedClassId, error: joinError } = await supabase.rpc('join_class_via_room_code', {
    p_room_code: normalizedCode,
    p_class_id: classId,
  });

  if (joinError || !joinedClassId) {
    await supabase.auth.signOut();
    return { error: 'Mã phòng hoặc lớp không hợp lệ' };
  }

  return { classId: joinedClassId };
}

/**
 * Lấy mã phòng chung hiện tại của tài khoản giáo viên/admin đang đăng nhập.
 */
export async function getMyRoomCode(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  const uid = session?.user?.id;
  if (!uid) return '';

  const { data, error } = await supabase
    .from('profiles')
    .select('room_code')
    .eq('id', uid)
    .maybeSingle();

  if (error || !data?.room_code) return '';
  return data.room_code;
}

/**
 * Đổi mã phòng chung của tài khoản đang đăng nhập sang 1 mã CỤ THỂ do giáo viên tự nhập
 * (không giới hạn ký tự/độ dài) - báo lỗi rõ ràng nếu trùng mã tài khoản khác thay vì âm thầm
 * ghi đè lên dữ liệu thật.
 */
export async function updateMyRoomCode(code: string): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  const uid = session?.user?.id;
  if (!uid) throw new Error('Chưa đăng nhập');

  const normalizedCode = code.trim().toUpperCase();
  const { error } = await supabase.from('profiles').update({ room_code: normalizedCode }).eq('id', uid);

  if (error) {
    if (error.code === '23505') {
      throw new Error(`Mã phòng "${normalizedCode}" đã được dùng bởi tài khoản khác, vui lòng chọn mã khác.`);
    }
    throw new Error(`Không thể đổi mã phòng: ${error.message}`);
  }

  return normalizedCode;
}

/**
 * Sinh 1 mã phòng ngẫu nhiên mới cho tài khoản đang đăng nhập (thử tối đa 5 lần nếu trùng).
 */
export async function regenerateMyRoomCode(): Promise<string> {
  let lastErr: any = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await updateMyRoomCode(generateRandomRoomCode());
    } catch (err: any) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Không thể đổi mã phòng, vui lòng thử lại.');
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
