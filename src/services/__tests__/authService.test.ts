import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock supabaseClient trước khi import authService
vi.mock('../../lib/supabaseClient', () => {
  return {
    supabase: {
      auth: {
        signInWithPassword: vi.fn(),
        signInAnonymously: vi.fn(),
        signOut: vi.fn(),
        getSession: vi.fn(),
      },
      from: vi.fn(),
      rpc: vi.fn(),
    },
  };
});

import { supabase } from '../../lib/supabaseClient';
import { signInStaff, listClassesByRoomCode, joinClassByRoomCode, signOut, getCurrentSession } from '../authService';

describe('authService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('signInStaff tra loi khi sai mat khau', async () => {
    (supabase.auth.signInWithPassword as any).mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials' },
    });

    const result = await signInStaff('gv1@qllh.local', 'sai-mat-khau');
    expect('error' in result).toBe(true);
    if ('error' in result) {
      expect(result.error).toBe('Sai tên đăng nhập hoặc mật khẩu');
    }
  });

  it('listClassesByRoomCode tra loi khi ma phong khong ton tai', async () => {
    // Mock RPC tra cứu danh sách lớp trả về mảng rỗng (không tìm thấy phòng)
    (supabase.rpc as any).mockResolvedValue({ data: [], error: null });

    const result = await listClassesByRoomCode('MA-KHONG-TON-TAI');
    expect('error' in result).toBe(true);
    if ('error' in result) {
      expect(result.error).toBe('Mã phòng không đúng');
    }
  });

  it('signInStaff thanh cong tra ve UserAccount', async () => {
    (supabase.auth.signInWithPassword as any).mockResolvedValue({
      data: { user: { id: 'gv-uid-1' }, session: {} },
      error: null,
    });

    const singleMock = vi.fn().mockResolvedValue({
      data: {
        id: 'gv-uid-1',
        email: 'gv1@qllh.local',
        full_name: 'Thầy Giáo A',
        role: 'teacher',
        avatar: '',
      },
      error: null,
    });
    const eqMock = vi.fn().mockReturnValue({ single: singleMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    (supabase.from as any).mockReturnValue({ select: selectMock });

    const result = await signInStaff('gv1@qllh.local', 'mat-khau-dung');
    expect('profile' in result).toBe(true);
    if ('profile' in result) {
      expect(result.profile.role).toBe('teacher');
      expect(result.profile.fullName).toBe('Thầy Giáo A');
    }
  });

  it('listClassesByRoomCode thanh cong tra ve danh sach lop', async () => {
    (supabase.rpc as any).mockResolvedValue({
      data: [{ id: 'class-uuid-999', name: '3/1', grade: 3 }],
      error: null,
    });

    const result = await listClassesByRoomCode('ROOM5A');
    expect('classes' in result).toBe(true);
    if ('classes' in result) {
      expect(result.classes).toEqual([{ id: 'class-uuid-999', name: '3/1', grade: 3 }]);
    }
  });

  it('joinClassByRoomCode thanh cong tra ve classId', async () => {
    (supabase.auth.signInAnonymously as any).mockResolvedValue({
      data: { user: { id: 'anon-uid-456' } },
      error: null,
    });

    (supabase.rpc as any).mockResolvedValue({ data: 'class-uuid-999', error: null });

    const result = await joinClassByRoomCode('ROOM5A', 'class-uuid-999');
    expect('classId' in result).toBe(true);
    if ('classId' in result) {
      expect(result.classId).toBe('class-uuid-999');
    }
    expect(supabase.rpc).toHaveBeenCalledWith('join_class_via_room_code', {
      p_room_code: 'ROOM5A',
      p_class_id: 'class-uuid-999',
    });
  });
});
