import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Users,
  Key,
  Eye,
  EyeOff,
  UserPlus,
  Lock,
  Unlock,
  Trash2,
  Check,
  AlertCircle,
  Save,
  Wrench,
  BookOpen,
  GraduationCap,
  Video,
  Gamepad2,
  Sparkles,
  RefreshCw,
  Database,
  Cloud,
  CloudUpload,
  CloudDownload,
  Flame,
  Pencil,
} from 'lucide-react';
import { Classroom, School, Student, StudentPermissions, UserAccount, UserRole } from '../types';
import { adminService } from '../services/adminService';
import { listSchools, createSchool, renameSchool } from '../services/schoolsService';
import { studentPermissionsService } from '../services/studentPermissionsService';
import { soundManager } from '../utils/audio';

// Tài khoản tạo bằng tên đăng nhập ngắn (không gõ email) được tự động ghép đuôi
// "@qllh.edu.vn" phía sau để thỏa mãn Supabase Auth; ẩn đuôi giả này khi hiển thị
// cho người dùng, chỉ giữ nguyên các email thật (gmail, v.v.) mà giáo viên tự gõ.
const AUTO_EMAIL_SUFFIX = '@qllh.edu.vn';
const displayUsername = (username: string): string =>
  username.toLowerCase().endsWith(AUTO_EMAIL_SUFFIX)
    ? username.slice(0, -AUTO_EMAIL_SUFFIX.length)
    : username;

interface AdminPanelProps {
  accounts: UserAccount[];
  setAccounts: React.Dispatch<React.SetStateAction<UserAccount[]>>;
  permissions: StudentPermissions;
  setPermissions: React.Dispatch<React.SetStateAction<StudentPermissions>>;
  classrooms: Classroom[];
  students: Student[];
  currentUserId: string;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  accounts,
  setAccounts,
  permissions,
  setPermissions,
  classrooms,
  students,
  currentUserId,
}) => {
  const [activeTab, setActiveTab] = useState<'permissions' | 'accounts' | 'schools' | 'security'>('permissions');
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [saveToast, setSaveToast] = useState(false);

  // Danh sách trường (multi-tenant): admin tạo trường, gán giáo viên vào trường
  const [schools, setSchools] = useState<School[]>([]);
  const [newSchoolName, setNewSchoolName] = useState('');
  const [renamingSchoolId, setRenamingSchoolId] = useState<string | null>(null);
  const [renamingSchoolName, setRenamingSchoolName] = useState('');

  const refreshSchools = async () => {
    try {
      const list = await listSchools();
      setSchools(list);
    } catch {}
  };

  useEffect(() => {
    refreshSchools();
  }, []);

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSchoolName.trim()) return;
    try {
      await createSchool(newSchoolName.trim());
      setNewSchoolName('');
      await refreshSchools();
      soundManager.playStarSound();
    } catch (err: any) {
      alert(`Không thể tạo trường: ${err.message || 'Lỗi không xác định'}`);
    }
  };

  const handleStartRenameSchool = (s: School) => {
    setRenamingSchoolId(s.id);
    setRenamingSchoolName(s.name);
  };

  const handleSaveRenameSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingSchoolId || !renamingSchoolName.trim()) return;
    try {
      await renameSchool(renamingSchoolId, renamingSchoolName.trim());
      setRenamingSchoolId(null);
      await refreshSchools();
      soundManager.playTick();
    } catch (err: any) {
      alert(`Không thể đổi tên trường: ${err.message || 'Lỗi không xác định'}`);
    }
  };

  // Cuộn về đầu trang khi đổi tab con: nếu đang cuộn xuống, thanh header dính (sticky) phía trên
  // sẽ che mất hàng nút chuyển tab và học sinh/giáo viên không bấm lại được.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  useEffect(() => {
    adminService.listStaff().then((staffList) => {
      if (staffList.length > 0) {
        setAccounts(staffList);
      }
    }).catch(() => {});
  }, []);

  // New account form
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('123456');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('teacher');
  const [newSchoolId, setNewSchoolId] = useState('');
  const [newRoomCode, setNewRoomCode] = useState('');

  useEffect(() => {
    if (!newSchoolId && schools.length > 0) {
      setNewSchoolId(schools[0].id);
    }
  }, [schools, newSchoolId]);

  // Edit account state & form
  const [editingAccount, setEditingAccount] = useState<UserAccount | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('teacher');
  const [editSchoolId, setEditSchoolId] = useState('');

  // Change admin password state
  const [adminOldPassword, setAdminOldPassword] = useState('');
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [passwordChangeMsg, setPasswordChangeMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const handleTogglePermission = (key: keyof StudentPermissions) => {
    setPermissions((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      localStorage.setItem('qllh_student_permissions', JSON.stringify(updated));
      studentPermissionsService
        .updatePermissions({ [key]: updated[key] })
        .catch((err) => alert(err.message || 'Không thể lưu cấu hình phân quyền, vui lòng thử lại.'));
      return updated;
    });
    setSaveToast(true);
    soundManager.playTick();
    setTimeout(() => setSaveToast(false), 2000);
  };

  const refreshStaffList = async () => {
    try {
      const staffList = await adminService.listStaff();
      setAccounts(staffList);
    } catch {}
  };

  const handleToggleAccountStatus = async (id: string) => {
    const target = accounts.find((a) => a.id === id);
    if (!target) return;
    if (id === currentUserId) {
      alert('Không thể tự khóa tài khoản đang đăng nhập!');
      return;
    }
    const nextLocked = target.status === 'active';
    const result = await adminService.setStaffLocked(id, nextLocked);
    if (result.error) {
      alert(`Không thể ${nextLocked ? 'khóa' : 'mở'} tài khoản: ${result.error}`);
      return;
    }
    await refreshStaffList();
    soundManager.playTick();
  };

  const handleDeleteAccount = async (id: string) => {
    if (id === currentUserId) {
      alert('Không thể xóa tài khoản đang đăng nhập!');
      return;
    }
    const target = accounts.find((a) => a.id === id);
    if (!window.confirm(`Bạn có chắc chắn muốn xóa tài khoản "${target?.fullName || id}" (${displayUsername(target?.username || '')}) không? Hành động này không thể hoàn tác.`)) {
      return;
    }
    const result = await adminService.deleteStaffAccount(id);
    if (result.error) {
      alert(`Không thể xóa tài khoản: ${result.error}`);
      return;
    }
    await refreshStaffList();
    soundManager.playTick();
  };

  const handleStartEditAccount = (acc: UserAccount) => {
    setEditingAccount(acc);
    setEditUsername(displayUsername(acc.username));
    setEditFullName(acc.fullName);
    setEditPassword('');
    setEditRole(acc.role);
    setEditSchoolId(acc.schoolId || '');
  };

  const handleSaveEditAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount || !editFullName.trim()) return;

    try {
      await adminService.updateStaffProfile(editingAccount.id, {
        fullName: editFullName.trim(),
        role: editRole === 'admin' || editRole === 'teacher' ? editRole : undefined,
        schoolId: editRole === 'teacher' ? editSchoolId || null : null,
      });

      if (editPassword.trim()) {
        if (editPassword.trim().length < 6) {
          alert('Mật khẩu mới phải có ít nhất 6 ký tự!');
          return;
        }
        const pwdResult = await adminService.resetStaffPassword(editingAccount.id, editPassword.trim());
        if (pwdResult.error) {
          alert(`Đã lưu tên/vai trò, nhưng không đổi được mật khẩu: ${pwdResult.error}`);
        }
      }
    } catch (err: any) {
      alert(`Không thể lưu thay đổi: ${err.message || 'Lỗi không xác định'}`);
      return;
    }

    await refreshStaffList();
    setEditingAccount(null);
    soundManager.playFanfare();
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newFullName.trim()) return;

    const email = newUsername.includes('@') ? newUsername.trim() : `${newUsername.trim().toLowerCase()}@qllh.edu.vn`;

    if (accounts.some((a) => displayUsername(a.username).toLowerCase() === newUsername.trim().toLowerCase())) {
      alert('Tên đăng nhập này đã tồn tại! Vui lòng chọn tên khác.');
      return;
    }

    const pwd = newPassword.trim() || '123456';
    if (pwd.length < 6) {
      alert('Mật khẩu phải có ít nhất 6 ký tự!');
      return;
    }
    const result = await adminService.createStaffAccount(
      email,
      pwd,
      newFullName.trim(),
      newRole === 'admin' ? 'admin' : 'teacher',
      newRole === 'teacher' ? newSchoolId || undefined : undefined,
      newRole === 'teacher' ? newRoomCode.trim() || undefined : undefined
    );

    if ('error' in result) {
      alert(`Không thể tạo tài khoản: ${result.error}`);
      return;
    }

    await refreshStaffList();
    setShowAddAccountModal(false);
    setNewUsername('');
    setNewFullName('');
    setNewPassword('123456');
    setNewRoomCode('');
    soundManager.playStarSound();
    if (result.roomCodeError) {
      alert(result.roomCodeError);
    }
  };


  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const myAccount = accounts.find((a) => a.id === currentUserId);
    if (!myAccount) return;

    if (adminNewPassword.length < 6) {
      setPasswordChangeMsg({ text: 'Mật khẩu mới phải có ít nhất 6 ký tự!', type: 'error' });
      return;
    }
    if (adminNewPassword !== adminConfirmPassword) {
      setPasswordChangeMsg({ text: 'Xác nhận mật khẩu mới không khớp!', type: 'error' });
      return;
    }

    const result = await adminService.changeOwnPassword(myAccount.username, adminOldPassword, adminNewPassword);
    if (result.error) {
      setPasswordChangeMsg({ text: result.error, type: 'error' });
      return;
    }

    setPasswordChangeMsg({ text: 'Đổi mật khẩu thành công!', type: 'success' });
    setAdminOldPassword('');
    setAdminNewPassword('');
    setAdminConfirmPassword('');
    soundManager.playStarSound();
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-br from-[#fee2e0] via-[#fff1f0] to-[#fecaca] p-5 rounded-3xl border-2 border-[#f87171] shadow-[0_4px_0_0_rgba(0,0,0,0.06)]">
        <span className="anim-float absolute top-2 right-24 text-xl opacity-50 select-none pointer-events-none" style={{ animationDelay: '0.3s' }}>🔐</span>
        <span className="anim-sparkle absolute bottom-3 right-10 text-base opacity-50 select-none pointer-events-none">✨</span>
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white bg-gradient-to-r from-[#ef4444] to-[#b91c1c] px-2.5 py-1 rounded-full shadow-[0_2px_0_0_rgba(0,0,0,0.2)]">
              🔥 Khu vực Quản trị tối cao
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500 font-medium">Chỉ tài khoản Quản trị viên có quyền</span>
          </div>
          <h2 className="text-2xl font-extrabold text-[#b91c1c] mt-1.5 flex items-center gap-2">
            <span className="anim-wiggle-hover inline-block">🛡️</span> Bảng Quản trị & Phân quyền
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Tạo tài khoản giáo viên, phân quyền truy cập các mục cho Giáo viên
          </p>
        </div>

        {/* Tab selector */}
        <div className="relative flex items-center flex-wrap gap-1.5 bg-white/70 p-1.5 rounded-2xl border-2 border-[#fecaca]">
          <button
            onClick={() => setActiveTab('permissions')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all hover:scale-105 ${
              activeTab === 'permissions' ? 'bg-gradient-to-r from-[#ef4444] to-[#dc2626] text-white shadow-[0_2px_0_0_rgba(0,0,0,0.15)]' : 'text-slate-600 hover:bg-rose-50'
            }`}
          >
            🎚️ Quyền xem
          </button>
          <button
            onClick={() => setActiveTab('accounts')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all hover:scale-105 ${
              activeTab === 'accounts' ? 'bg-gradient-to-r from-[#3b82f6] to-[#2563eb] text-white shadow-[0_2px_0_0_rgba(0,0,0,0.15)]' : 'text-slate-600 hover:bg-blue-50'
            }`}
          >
            👥 Tài khoản ({accounts.length})
          </button>
          <button
            onClick={() => setActiveTab('schools')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all hover:scale-105 ${
              activeTab === 'schools' ? 'bg-gradient-to-r from-[#8b5cf6] to-[#7c3aed] text-white shadow-[0_2px_0_0_rgba(0,0,0,0.15)]' : 'text-slate-600 hover:bg-purple-50'
            }`}
          >
            🏫 Trường ({schools.length})
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all hover:scale-105 ${
              activeTab === 'security' ? 'bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-white shadow-[0_2px_0_0_rgba(0,0,0,0.15)]' : 'text-slate-600 hover:bg-amber-50'
            }`}
          >
            🔑 Đổi mật khẩu
          </button>
        </div>
      </div>

      {saveToast && (
        <div className="p-3 bg-emerald-50 border-2 border-emerald-200 rounded-2xl text-xs font-bold text-emerald-700 flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>✅ Đã lưu cài đặt phân quyền cho Giáo viên thành công! Thay đổi có hiệu lực ngay lập tức.</span>
        </div>
      )}

      {/* TAB 1: PERMISSION MATRIX CHO GIÁO VIÊN */}
      {activeTab === 'permissions' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#fecaca] shadow-[0_4px_0_0_rgba(0,0,0,0.05)] space-y-6">
          <div>
            <span className="text-xs font-extrabold text-[#b91c1c] uppercase tracking-wider">
              🎚️ MA TRẬN PHÂN QUYỀN TRUY CẬP GIÁO VIÊN
            </span>
            <h3 className="text-xl font-extrabold text-slate-900 mt-1">
              Chỉ định các mục Giáo viên được phép xem và sử dụng khi truy cập
            </h3>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Khi tài khoản Giáo viên đăng nhập, các mục bạn TẮT ở đây sẽ bị ẩn khỏi thanh menu. Quản trị viên <strong>luôn có toàn quyền truy cập tất cả các mục</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Permission item 1 */}
            <div className="p-4 sm:p-5 flex items-center justify-between rounded-2xl bg-gradient-to-br from-[#dbeafe] to-[#eaf2ff] border-2 border-[#bfdbfe] hover:border-[#60a5fa] hover:scale-[1.015] hover:shadow-md transition-all">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#1d4ed8] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-[#1d4ed8] text-sm">
                    🏫 Quản lý lớp học & Bảng sao thi đua
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5 font-medium">
                    Cho phép giáo viên truy cập danh sách lớp, sơ đồ lớp học, điểm danh, cộng/trừ sao thi đua và quản lý điểm số.
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleTogglePermission('canViewClassroom')}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ml-2 ${
                  permissions.canViewClassroom ? 'bg-[#2563eb]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    permissions.canViewClassroom ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Permission item 2 */}
            <div className="p-4 sm:p-5 flex items-center justify-between rounded-2xl bg-gradient-to-br from-[#d1fae5] to-[#eafff4] border-2 border-[#a7f3d0] hover:border-[#34d399] hover:scale-[1.015] hover:shadow-md transition-all">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#047857] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-[#047857] text-sm">
                    🧠 Câu hỏi trắc nghiệm Tin học
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5 font-medium">
                    Cho phép giáo viên quản lý ngân hàng câu hỏi, trình chiếu bài tập trên lớp và theo dõi lịch sử kết quả làm bài của học sinh.
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleTogglePermission('canViewQuiz')}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ml-2 ${
                  permissions.canViewQuiz ? 'bg-[#059669]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    permissions.canViewQuiz ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Permission item 3 */}
            <div className="p-4 sm:p-5 flex items-center justify-between rounded-2xl bg-gradient-to-br from-[#ede9fe] to-[#f5f0ff] border-2 border-[#ddd6fe] hover:border-[#a78bfa] hover:scale-[1.015] hover:shadow-md transition-all">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#6d28d9] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Video className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-[#6d28d9] text-sm">
                    🎬 Học liệu số (Video bài giảng Khối 1 - 5)
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5 font-medium">
                    Cho phép giáo viên truy cập thư viện video bài giảng điện tử và tải tài liệu/phiếu bài tập giảng dạy.
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleTogglePermission('canViewResources')}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ml-2 ${
                  permissions.canViewResources ? 'bg-[#7c3aed]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    permissions.canViewResources ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Permission item 4 */}
            <div className="p-4 sm:p-5 flex items-center justify-between rounded-2xl bg-gradient-to-br from-[#fef3c7] to-[#fff7e8] border-2 border-[#fde68a] hover:border-[#fbbf24] hover:scale-[1.015] hover:shadow-md transition-all">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#b45309] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Gamepad2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-[#b45309] text-sm">
                    🎮 Khu giải trí & Trò chơi lớp học
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5 font-medium">
                    Cho phép giáo viên mở vòng quay may mắn, hộp quà bí mật và các trò chơi vận động giải trí cho học sinh trên lớp.
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleTogglePermission('canViewGames')}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ml-2 ${
                  permissions.canViewGames ? 'bg-[#d97706]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    permissions.canViewGames ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Permission item 5 */}
            <div className="p-4 sm:p-5 flex items-center justify-between rounded-2xl bg-gradient-to-br from-[#ffe4e9] to-[#fff0f3] border-2 border-[#fecdd3] hover:border-[#fb7185] hover:scale-[1.015] hover:shadow-md transition-all sm:col-span-2">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#be123c] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Wrench className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-[#be123c] text-sm">
                    🧰 Tiện ích giảng dạy (Đồng hồ chiếu bảng & Liên kết tiện ích)
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5 font-medium">
                    Cho phép giáo viên sử dụng tiện ích đồng hồ đếm ngược chiếu bảng và lưu liên kết trang web tiện ích/tài liệu.
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleTogglePermission('canViewUtilities')}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ml-2 ${
                  permissions.canViewUtilities ? 'bg-[#e11d48]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    permissions.canViewUtilities ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ACCOUNTS MANAGEMENT */}
      {activeTab === 'accounts' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#bfdbfe] shadow-[0_4px_0_0_rgba(0,0,0,0.05)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-extrabold text-[#1d4ed8] uppercase tracking-wider">
                👥 DANH SÁCH TÀI KHOẢN NGƯỜI DÙNG
              </span>
              <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                Tạo và quản lý tài khoản Giáo viên & Quản trị viên
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 font-medium">
                Cấp tài khoản có tên đăng nhập và mật khẩu riêng cho các thầy cô bộ môn
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowAddAccountModal(true)}
                className="px-4 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-xl text-xs font-extrabold shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all flex items-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>➕ Thêm tài khoản Giáo viên</span>
              </button>
            </div>
          </div>

          {/* Accounts Table */}
          <div className="border-2 border-[#bfdbfe] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#eaf2ff] border-b-2 border-[#bfdbfe] text-[#1d4ed8] font-extrabold uppercase tracking-wider">
                    <th className="py-3 px-4">Tên đăng nhập</th>
                    <th className="py-3 px-4">Họ và tên</th>
                    <th className="py-3 px-4">Vai trò</th>
                    <th className="py-3 px-4">Trường</th>
                    <th className="py-3 px-4 text-center">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accounts.map((acc) => (
                    <tr key={acc.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                        {displayUsername(acc.username)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="text-base select-none">{acc.avatar || '👤'}</span>
                          <span className="font-semibold text-slate-900">{acc.fullName}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 border-2 ${
                            acc.role === 'admin'
                              ? 'bg-[#fff1f0] text-[#b91c1c] border-[#fecaca]'
                              : acc.role === 'teacher'
                              ? 'bg-[#f5f0ff] text-[#6d28d9] border-[#ddd6fe]'
                              : 'bg-[#eaf2ff] text-[#1d4ed8] border-[#bfdbfe]'
                          }`}
                        >
                          {acc.role === 'admin'
                            ? '🛡️ Quản trị viên'
                            : acc.role === 'teacher'
                            ? '👨‍🏫 Giáo viên'
                            : 'Học sinh'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-medium">
                        {acc.role === 'teacher'
                          ? schools.find((s) => s.id === acc.schoolId)?.name || (
                              <span className="text-slate-400 italic">Chưa gán</span>
                            )
                          : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => handleToggleAccountStatus(acc.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer border-2 ${
                            acc.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {acc.status === 'active' ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                          <span>{acc.status === 'active' ? 'Đang mở' : 'Đã khóa'}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleStartEditAccount(acc)}
                            className="p-1.5 text-blue-600 hover:text-white hover:bg-blue-600 rounded-xl transition-colors cursor-pointer"
                            title="Sửa tài khoản này"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {acc.id !== currentUserId && acc.id !== 'u_admin' && (
                            <button
                              onClick={() => handleDeleteAccount(acc.id)}
                              className="p-1.5 text-slate-400 hover:text-white hover:bg-rose-600 rounded-xl transition-colors cursor-pointer"
                              title="Xóa tài khoản này"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: QUẢN LÝ TRƯỜNG (multi-tenant) */}
      {activeTab === 'schools' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#ddd6fe] shadow-[0_4px_0_0_rgba(0,0,0,0.05)] space-y-6 max-w-2xl mx-auto">
          <div>
            <span className="text-xs font-extrabold text-[#6d28d9] uppercase tracking-wider">
              🏫 QUẢN LÝ TRƯỜNG
            </span>
            <h3 className="text-xl font-extrabold text-slate-900 mt-1">Các trường trong hệ thống</h3>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">
              Mỗi giáo viên thuộc 1 trường và chỉ thấy lớp/học sinh của trường mình. Quản trị viên
              (bạn) luôn thấy toàn bộ dữ liệu của mọi trường.
            </p>
          </div>

          <form onSubmit={handleCreateSchool} className="flex items-center gap-2">
            <input
              type="text"
              value={newSchoolName}
              onChange={(e) => setNewSchoolName(e.target.value)}
              placeholder="Tên trường mới..."
              className="flex-1 px-3.5 py-2.5 text-sm border-2 border-[#ddd6fe] rounded-xl focus:outline-hidden focus:border-[#a78bfa]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-[#7c3aed] text-white text-xs font-extrabold rounded-xl hover:bg-[#6d28d9] shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all"
            >
              ➕ Thêm trường
            </button>
          </form>

          <div className="border-2 border-[#ddd6fe] rounded-2xl divide-y divide-[#ede9fe] overflow-hidden">
            {schools.length === 0 ? (
              <p className="py-6 px-4 text-center text-slate-400 text-xs font-medium">Chưa có trường nào.</p>
            ) : (
              schools.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-3 px-4 bg-[#f5f0ff]/40 hover:bg-[#f5f0ff] transition-colors">
                  {renamingSchoolId === s.id ? (
                    <form onSubmit={handleSaveRenameSchool} className="flex items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={renamingSchoolName}
                        onChange={(e) => setRenamingSchoolName(e.target.value)}
                        autoFocus
                        className="flex-1 px-2.5 py-1.5 text-sm border-2 border-[#ddd6fe] rounded-lg"
                      />
                      <button type="submit" className="px-2.5 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg">
                        Lưu
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingSchoolId(null)}
                        className="px-2.5 py-1.5 bg-slate-100 text-slate-600 text-xs font-bold rounded-lg"
                      >
                        Hủy
                      </button>
                    </form>
                  ) : (
                    <>
                      <span className="font-extrabold text-[#6d28d9] text-sm">🏫 {s.name}</span>
                      <button
                        onClick={() => handleStartRenameSchool(s)}
                        className="p-1.5 text-slate-400 hover:text-white hover:bg-[#7c3aed] rounded-xl transition-colors"
                        title="Đổi tên trường"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ADMIN SECURITY */}
      {activeTab === 'security' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#fde68a] shadow-[0_4px_0_0_rgba(0,0,0,0.05)] max-w-xl mx-auto space-y-6">
          <div className="text-center space-y-1">
            <div className="w-14 h-14 bg-[#b45309] text-white rounded-2xl flex items-center justify-center mx-auto mb-2 shadow-sm">
              <Key className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-extrabold text-[#b45309]">🔑 Đổi mật khẩu Quản trị viên</h3>
            <p className="text-xs text-slate-500 font-medium">
              Bảo vệ tài khoản Quản trị viên khi chia sẻ trang web cho học sinh
            </p>
          </div>

          {passwordChangeMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border-2 ${
                passwordChangeMsg.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {passwordChangeMsg.type === 'success' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600" />
              )}
              <span>{passwordChangeMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleChangeAdminPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Mật khẩu hiện tại
              </label>
              <input
                type="password"
                value={adminOldPassword}
                onChange={(e) => setAdminOldPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs border-2 border-[#fde68a] rounded-xl focus:outline-hidden focus:border-[#fbbf24]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Mật khẩu mới của bạn
              </label>
              <input
                type="password"
                value={adminNewPassword}
                onChange={(e) => setAdminNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs border-2 border-[#fde68a] rounded-xl focus:outline-hidden focus:border-[#fbbf24]"
                placeholder="Nhập ít nhất 3 ký tự..."
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Xác nhận lại mật khẩu mới
              </label>
              <input
                type="password"
                value={adminConfirmPassword}
                onChange={(e) => setAdminConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs border-2 border-[#fde68a] rounded-xl focus:outline-hidden focus:border-[#fbbf24]"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-[#d97706] hover:bg-[#b45309] text-white rounded-xl text-xs font-extrabold shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all"
            >
              🔑 Cập nhật mật khẩu Quản trị
            </button>
          </form>
        </div>
      )}

      {/* Add Account Modal */}
      {showAddAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-xl border-2 border-[#bfdbfe] w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b-2 border-slate-100">
              <h3 className="font-extrabold text-[#1d4ed8] text-base flex items-center gap-2">
                <UserPlus className="w-5 h-5" />
                <span>➕ Thêm tài khoản người dùng mới</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddAccountModal(false)}
                className="text-slate-400 hover:text-white hover:bg-slate-400 p-1.5 rounded-xl transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tên đăng nhập <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: gv_ngoc, gv_minh, hs005..."
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs border-2 border-slate-200 rounded-xl font-mono focus:outline-hidden focus:border-[#60a5fa]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Họ và tên người dùng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Cô Nguyễn Hồng Ngọc"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs border-2 border-slate-200 rounded-xl focus:outline-hidden focus:border-[#60a5fa]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mật khẩu ban đầu <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs border-2 border-slate-200 rounded-xl font-mono focus:outline-hidden focus:border-[#60a5fa]"
                  required
                />
                <span className="text-[11px] text-slate-400 mt-0.5 block">
                  Gửi mật khẩu này cho giáo viên để họ tự đăng nhập; có thể đổi lại sau trong mục Sửa tài khoản.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phân quyền & Vai trò <span className="text-rose-500">*</span>
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full px-3.5 py-2.5 text-xs border-2 border-slate-200 rounded-xl bg-white font-medium"
                >
                  <option value="teacher">👨‍🏫 Giáo viên (Quản lý lớp, trắc nghiệm, bài giảng, tiện ích)</option>
                  <option value="admin">🛡️ Quản trị viên (Toàn quyền hệ thống & phân quyền)</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1 leading-normal">
                  {newRole === 'admin' && 'Quản trị viên có toàn quyền kiểm soát thẻ Quản trị tối cao, sửa/xóa tài khoản và cấu hình hệ thống.'}
                  {newRole === 'teacher' && 'Giáo viên chỉ được thao tác các nội dung giảng dạy: Lớp học, Điểm danh, Trắc nghiệm, Học liệu, Trò chơi, Tiện ích theo phân quyền. Không được vào thẻ Quản trị.'}
                </p>
              </div>

              {newRole === 'teacher' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Thuộc trường <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={newSchoolId}
                    onChange={(e) => setNewSchoolId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs border-2 border-slate-200 rounded-xl bg-white font-medium"
                    required
                  >
                    {schools.length === 0 && <option value="">Chưa có trường nào</option>}
                    {schools.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Giáo viên chỉ thấy lớp/học sinh của trường này. Tạo trường mới ở thẻ "Quản lý trường".
                  </p>
                </div>
              )}

              {newRole === 'teacher' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mã phòng học (tuỳ chọn)
                  </label>
                  <input
                    type="text"
                    placeholder="Để trống sẽ tự tạo mã ngẫu nhiên, hoặc tự nhập mã tuỳ ý (không giới hạn ký tự/số)"
                    value={newRoomCode}
                    onChange={(e) => setNewRoomCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs border-2 border-slate-200 rounded-xl font-mono focus:outline-hidden focus:border-[#60a5fa]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Giáo viên sẽ có sẵn mã phòng chung này ngay từ lúc tạo tài khoản (dùng cho mọi lớp của giáo viên), có thể đổi lại sau trong mục Mã phòng học.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t-2 border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddAccountModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="group relative px-5 py-2.5 text-xs font-extrabold bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] text-white rounded-xl hover:from-[#2563eb] hover:to-[#1e3a8a] transition-all shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 cursor-pointer overflow-hidden"
                >
                  <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                  <span className="relative">🚀 Tạo tài khoản ngay</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Account Modal */}
      {editingAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-xl border-2 border-[#bfdbfe] w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b-2 border-slate-100">
              <h3 className="font-extrabold text-[#1d4ed8] text-base flex items-center gap-2">
                <Pencil className="w-5 h-5" />
                <span>✏️ Chỉnh sửa tài khoản người dùng</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="text-slate-400 hover:text-white hover:bg-slate-400 p-1.5 rounded-xl transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditAccount} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tên đăng nhập (email)
                </label>
                <input
                  type="text"
                  value={editUsername}
                  disabled
                  className="w-full px-3.5 py-2.5 text-xs border-2 border-slate-200 rounded-xl font-mono bg-slate-50 text-slate-400 cursor-not-allowed"
                />
                <p className="text-[10px] text-slate-400 mt-1">Không đổi được email đăng nhập ở đây.</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Họ và tên người dùng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs border-2 border-slate-200 rounded-xl focus:outline-hidden focus:border-[#60a5fa]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Đặt mật khẩu mới
                </label>
                <input
                  type="text"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Để trống nếu không đổi mật khẩu..."
                  className="w-full px-3.5 py-2.5 text-xs border-2 border-slate-200 rounded-xl font-mono focus:outline-hidden focus:border-[#60a5fa]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Vai trò
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2.5 text-xs border-2 border-slate-200 rounded-xl bg-white font-medium"
                >
                  <option value="teacher">👨‍🏫 Giáo viên</option>
                  <option value="admin">🛡️ Quản trị viên</option>
                </select>
              </div>

              {editRole === 'teacher' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Thuộc trường
                  </label>
                  <select
                    value={editSchoolId}
                    onChange={(e) => setEditSchoolId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs border-2 border-slate-200 rounded-xl bg-white font-medium"
                  >
                    <option value="">-- Chưa gán trường --</option>
                    {schools.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t-2 border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-extrabold bg-[#2563eb] text-white rounded-xl hover:bg-[#1d4ed8] transition-all shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 cursor-pointer"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

