import React, { useState, useEffect, useRef } from 'react';
import {
  Home,
  BookOpen,
  GraduationCap,
  Video,
  Gamepad2,
  Wrench,
  ChevronDown,
  LogOut,
  Copy,
  Check,
  QrCode,
  X,
  ShieldCheck,
  Key,
  BarChart3,
  Edit,
  Trash2,
  Plus,
  RefreshCw,
  DatabaseBackup,
} from 'lucide-react';
import { ActiveTab, StudentPermissions, UserAccount } from '../types';
import { listMyClasses, updateClass } from '../services/classesService';
import { listSchoolYears } from '../services/schoolYearsService';

// Mau sac vui nhon x2 theo tung muc dieu huong, dong bo voi THEME cua HomeDashboard.tsx:
// gradient dam hon cho trang thai active, mau hover rieng cho trang thai idle (thay vi
// hover:bg-slate-50 chung chung), va 1 emoji trang tri nho cho tung muc.
const NAV_COLORS: Record<string, { activeBg: string; activeText: string; iconIdle: string; hoverBg: string; deco: string }> = {
  home: { activeBg: 'bg-gradient-to-r from-[#dbeafe] to-[#eaf2ff]', activeText: 'text-[#1d4ed8]', iconIdle: 'text-[#2563eb]', hoverBg: 'hover:bg-[#eaf2ff]', deco: '🏠' },
  classroom: { activeBg: 'bg-gradient-to-r from-[#dbeafe] to-[#eaf2ff]', activeText: 'text-[#1d4ed8]', iconIdle: 'text-[#2563eb]', hoverBg: 'hover:bg-[#eaf2ff]', deco: '📘' },
  reports: { activeBg: 'bg-gradient-to-r from-[#dbeafe] to-[#eaf2ff]', activeText: 'text-[#1d4ed8]', iconIdle: 'text-[#2563eb]', hoverBg: 'hover:bg-[#eaf2ff]', deco: '📊' },
  quiz: { activeBg: 'bg-gradient-to-r from-[#d1fae5] to-[#eafff4]', activeText: 'text-[#047857]', iconIdle: 'text-[#059669]', hoverBg: 'hover:bg-[#eafff4]', deco: '🧠' },
  resources: { activeBg: 'bg-gradient-to-r from-[#ede9fe] to-[#f5f0ff]', activeText: 'text-[#6d28d9]', iconIdle: 'text-[#7c3aed]', hoverBg: 'hover:bg-[#f5f0ff]', deco: '🎬' },
  games: { activeBg: 'bg-gradient-to-r from-[#fef3c7] to-[#fff7e8]', activeText: 'text-[#b45309]', iconIdle: 'text-[#d97706]', hoverBg: 'hover:bg-[#fff7e8]', deco: '🎮' },
  utilities: { activeBg: 'bg-gradient-to-r from-[#ffe4e9] to-[#fff0f3]', activeText: 'text-[#be123c]', iconIdle: 'text-[#e11d48]', hoverBg: 'hover:bg-[#fff0f3]', deco: '🧰' },
  admin: { activeBg: 'bg-gradient-to-r from-[#fee2e0] to-[#fff1f0]', activeText: 'text-[#b91c1c]', iconIdle: 'text-[#dc2626]', hoverBg: 'hover:bg-[#fff1f0]', deco: '🛡️' },
};

interface SidebarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  roomCode: string;
  onOpenRoomModal: () => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
  teacherName: string;
  username: string;
  selectedYear: string;
  setSelectedYear: (year: string) => void;
  onOpenDownloadGuide: () => void;
  currentUser: UserAccount;
  isAdmin: boolean;
  permissions: StudentPermissions;
  onOpenLogin: () => void;
  onLogout?: () => void;
  selectedClassId?: string;
  onSelectClass?: (classId: string, subTab?: 'week' | 'student' | 'grade') => void;
  targetSubTab?: 'week' | 'student' | 'grade';
  onSwitchToStudentPortal?: () => void;
  onEditClass?: (classId: string) => void;
  onDeleteClass?: (classId: string) => void;
  onDeleteYear?: (year: string) => void;
  onOpenBackup?: () => void;
  isCloudConnected?: boolean;
  isSyncingCloud?: boolean;
  onManualSyncCloud?: () => void;
}


export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  roomCode,
  onOpenRoomModal,
  isMobileOpen,
  setIsMobileOpen,
  selectedYear,
  setSelectedYear,
  onOpenDownloadGuide,
  currentUser,
  isAdmin,
  permissions,
  onOpenLogin,
  onLogout,
  selectedClassId,
  onSelectClass,
  targetSubTab = 'week',
  onSwitchToStudentPortal,
  onEditClass,
  onDeleteClass,
  onDeleteYear,
  onOpenBackup,
  isCloudConnected = true,
  isSyncingCloud = false,
  onManualSyncCloud,
}) => {
  const [copied, setCopied] = useState(false);
  const [isYearDropdownOpen, setIsYearDropdownOpen] = useState(true);

  // Read years & classes from local storage to keep sidebar updated dynamically
  const [sidebarYears, setSidebarYears] = useState<string[]>(['2026-2027', '2025-2026']);
  const [sidebarClasses, setSidebarClasses] = useState<Array<{ id: string; year: string; name: string; grade: string }>>([]);
  // True khi tai khoan nay DA TUNG tao >=1 nam hoc that tren server (bang school_years) - dung
  // de quyet dinh an "Chua gan nam hoc" (xem hasRealSchoolYear ben duoi), KHAC voi sidebarYears
  // vi sidebarYears co gia tri mac dinh gia luc chua tai xong, de hasRealSchoolYear bi sai.
  const [hasServerYear, setHasServerYear] = useState(false);

  // Tranh goi updateClass lap lai nhieu lan (useEffect nay chay lai moi khi doi tab/nam hoc)
  const autoAssignedOrphanRef = useRef(false);

  useEffect(() => {
    const updateSidebarData = () => {
      Promise.all([
        listMyClasses(),
        listSchoolYears().catch(() => []),
      ])
        .then(async ([classes, schoolYears]) => {
          const serverYears = (schoolYears || []).map((y) => y.name);
          setHasServerYear(serverYears.length > 0);
          // Tu dong gan cac lop "mo coi" (chua co nam hoc that) vao nam hoc THAT dang active,
          // ngay khi tai khoan da tung tao >=1 nam hoc that - theo dung yeu cau: "Chua gan nam
          // hoc" chi duoc hien khi acc CHUA TUNG tao nam hoc nao; da tao roi thi phai tu dong
          // gan het vao roi an muc nay di, khong de giao vien thay 1 lua chon thua gay roi mat.
          const orphanClasses = classes.filter((c) => !c.academicYear || c.academicYear === 'Chưa gán năm học');
          if (serverYears.length > 0 && orphanClasses.length > 0 && !autoAssignedOrphanRef.current) {
            autoAssignedOrphanRef.current = true;
            const activeYear = schoolYears.find((y) => y.isActive) || schoolYears[0];
            try {
              await Promise.all(orphanClasses.map((c) => updateClass(c.id, { schoolYearId: activeYear.id })));
              updateSidebarData();
              return;
            } catch {
              autoAssignedOrphanRef.current = false;
            }
          }

          const mapped = classes.map((c) => ({
            id: c.id,
            year: c.academicYear || '2026-2027',
            name: c.name,
            grade: String(c.grade),
          }));
          setSidebarClasses(mapped);
          const classYears = mapped.map((c) => c.year);
          const years = Array.from(new Set([...classYears, ...serverYears]));
          if (years.length > 0) {
            setSidebarYears(years);
            // Nếu năm học đang chọn không khớp năm nào có lớp thật, tự chuyển về năm thật đầu tiên
            if (!years.includes(selectedYear)) {
              setSelectedYear(years[0]);
            }
          }
        })
        .catch(() => {});
    };

    updateSidebarData();
    window.addEventListener('storage', updateSidebarData);
    window.addEventListener('qllh_data_updated', updateSidebarData);
    return () => {
      window.removeEventListener('storage', updateSidebarData);
      window.removeEventListener('qllh_data_updated', updateSidebarData);
    };
  }, [activeTab, selectedYear, currentUser?.id, currentUser?.username]);

  const userFilteredClasses = sidebarClasses;
  // "Chua gan nam hoc" CHI hien trong o chon nam hoc khi tai khoan nay CHUA TUNG tao nam hoc
  // that nao - da tao >=1 nam hoc that thi an muc nay di luon (lop mo coi da duoc useEffect o
  // tren tu dong gan vao nam hoc that roi, khong con can giu lai lua chon nay nua).
  const visibleSidebarYears = sidebarYears.filter((y) => y !== 'Chưa gán năm học' || !hasServerYear);
  const classesInCurrentYear = userFilteredClasses
    .filter((c) => c.year === selectedYear)
    .sort((a, b) => {
      const gradeDiff = (parseInt(a.grade.replace(/[^0-9]/g, ''), 10) || 0) - (parseInt(b.grade.replace(/[^0-9]/g, ''), 10) || 0);
      if (gradeDiff !== 0) return gradeDiff;
      return a.name.localeCompare(b.name, 'vi', { numeric: true });
    });

  const handleCopyCode = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const rawNavItems: {
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    isDropdown?: boolean;
    permissionKey?: keyof StudentPermissions;
  }[] = [
    { id: 'home', label: 'Trang chủ', icon: <Home className="w-5 h-5" /> },
    {
      id: 'classroom',
      label: 'Năm học',
      icon: <BookOpen className="w-5 h-5" />,
      isDropdown: true,
      permissionKey: 'canViewClassroom',
    },
    { id: 'reports', label: 'Báo cáo', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'quiz', label: 'Trắc nghiệm', icon: <GraduationCap className="w-5 h-5" />, permissionKey: 'canViewQuiz' },
    { id: 'resources', label: 'Học liệu số', icon: <Video className="w-5 h-5" />, permissionKey: 'canViewResources' },
    { id: 'games', label: 'Giải trí', icon: <Gamepad2 className="w-5 h-5" />, permissionKey: 'canViewGames' },
    { id: 'utilities', label: 'Tiện ích', icon: <Wrench className="w-5 h-5" />, permissionKey: 'canViewUtilities' },
  ];

  if (isAdmin) {
    rawNavItems.push({
      id: 'admin',
      label: 'Quản trị & Phân quyền',
      icon: <ShieldCheck className="w-5 h-5 text-rose-500" />,
    });
  }

  // Filter based on roles and teacher permissions
  const navItems = rawNavItems.filter((item) => {
    if (isAdmin) return true;
    if (currentUser.role === 'teacher') {
      if (item.id === 'admin') return false;
      if (item.id === 'home' || (item.id as string) === 'reports') return true;
      if (item.permissionKey) return permissions[item.permissionKey];
      return true;
    }
    if (item.id === 'home' || (item.id as string) === 'reports') return true;
    if (item.permissionKey) return permissions[item.permissionKey];
    return false;
  });

  const handleNavClick = (item: (typeof navItems)[0]) => {
    if (item.isDropdown) {
      if (onSelectClass) onSelectClass('', 'week');
      setActiveTab('classroom');
      setIsYearDropdownOpen(!isYearDropdownOpen);
    } else if ((item.id as string) === 'reports') {
      setActiveTab('reports');
      setIsMobileOpen(false);
    } else {
      setActiveTab(item.id);
      setIsMobileOpen(false);
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-[260px] bg-white border-r-2 border-[#bfdbfe] flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand / Logo Header */}
        <div className="h-16 px-5 flex items-center justify-between border-b-2 border-[#eaf2ff] shrink-0 bg-gradient-to-r from-[#eaf2ff] to-white">
          <div
            onClick={() => {
              setActiveTab('home');
              setIsMobileOpen(false);
            }}
            className="flex items-center gap-1.5 cursor-pointer select-none group"
          >
            <span className="anim-wiggle-hover text-2xl inline-block">🎒</span>
            <span className="text-2xl font-black tracking-tight bg-gradient-to-r from-[#2563eb] to-[#7c3aed] bg-clip-text text-transparent">
              QLLH
            </span>
          </div>

          <button
            onClick={() => setIsMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-xl text-blue-700 hover:bg-blue-50 transition-colors"
            title="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>

          <button
            onClick={() => setActiveTab('classroom')}
            className="hidden lg:block px-2.5 py-1.5 rounded-xl text-xs font-bold text-blue-600 hover:text-blue-800 hover:bg-blue-50 transition-colors whitespace-nowrap"
            title="Quản lý học sinh"
          >
            Quản lý học sinh
          </button>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const navColor = NAV_COLORS[item.id as string] || NAV_COLORS.home;

            return (
              <div key={item.label}>
                <button
                  onClick={() => handleNavClick(item)}
                  className={`group w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all duration-200 ${
                    isActive
                      ? `${navColor.activeBg} ${navColor.activeText} font-black shadow-[0_2px_0_0_rgba(0,0,0,0.06)] border-2 border-current/20 scale-[1.02]`
                      : `text-slate-700 hover:text-slate-900 ${navColor.hoverBg} hover:scale-[1.02] hover:shadow-sm`
                  }`}
                >
                  <span className={`transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6 ${isActive ? navColor.activeText : navColor.iconIdle}`}>
                    {item.icon}
                  </span>
                  <span className="truncate flex-1 text-left">{item.label}</span>
                  <span className="text-xs opacity-0 group-hover:opacity-100 transition-opacity">{navColor.deco}</span>
                  {item.isDropdown && (
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${
                        isYearDropdownOpen ? `rotate-180 ${navColor.activeText}` : 'text-slate-400'
                      }`}
                    />
                  )}
                </button>

                {/* Submenu for Năm học (matching reference code structure) */}
                {item.isDropdown && isYearDropdownOpen && (
                  <div className="pl-4 pr-1 py-2.5 space-y-2.5 text-xs bg-gradient-to-br from-[#dbeafe] to-[#eaf2ff] rounded-2xl my-1 border-2 border-[#bfdbfe]">
                    {/* Year select row */}
                    <div className="flex justify-between items-center text-xs font-black text-[#1d4ed8] px-2 pt-1">
                      <select
                        value={selectedYear}
                        onChange={(e) => {
                          setSelectedYear(e.target.value);
                          localStorage.setItem('qllh_current_year', e.target.value);
                          setActiveTab('classroom');
                        }}
                        className="bg-transparent outline-none cursor-pointer text-[#1d4ed8] text-xs font-black"
                      >
                        {visibleSidebarYears.map((y) => (
                          <option key={y} value={y}>
                            {y.replace('-', '–')}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-[#1d4ed8] font-black bg-white px-2 py-0.5 rounded-full border-2 border-[#bfdbfe]">
                          {classesInCurrentYear.length}
                        </span>
                        {isAdmin && sidebarYears.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onDeleteYear) onDeleteYear(selectedYear);
                              setActiveTab('classroom');
                            }}
                            className="p-1 text-blue-400 hover:text-rose-600 transition cursor-pointer"
                            title="Xóa năm học này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Quick class select dropdown with prominent blue border */}
                    <div className="border-2 border-[#2563eb] rounded-2xl p-1 bg-white relative shadow-sm transition-all duration-200 mx-1">
                      <select
                        value={selectedClassId || ''}
                        onChange={(e) => {
                          if (e.target.value && onSelectClass) {
                            onSelectClass(e.target.value, 'week');
                            setActiveTab('classroom');
                            setIsMobileOpen(false);
                          }
                        }}
                        className="w-full py-1.5 px-3 text-[13px] font-bold outline-none text-[#2563eb] bg-transparent cursor-pointer appearance-none truncate pr-6"
                      >
                        <option value="">🏫 Chọn lớp nhanh...</option>
                        {classesInCurrentYear.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} · Khối {c.grade}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 absolute top-3 right-3 text-[#2563eb] pointer-events-none" />
                    </div>

                    {classesInCurrentYear.length === 0 && (
                      <div className="px-1 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectClass) onSelectClass('', 'week');
                            setActiveTab('classroom');
                            setIsMobileOpen(false);
                          }}
                          className="w-full py-2 px-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Tạo lớp mới</span>
                        </button>
                      </div>
                    )}

                    {/* Sửa lớp & Xóa lớp button pills */}
                    {selectedClassId && (
                      <div className="flex items-center gap-1.5 px-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (onEditClass && selectedClassId) {
                              onEditClass(selectedClassId);
                            }
                            setActiveTab('classroom');
                            setIsMobileOpen(false);
                          }}
                          className="flex-1 py-1 px-2 bg-white hover:bg-blue-50 border-2 border-[#bfdbfe] hover:border-[#60a5fa] rounded-xl text-[11px] font-bold text-[#1d4ed8] transition shadow-xs cursor-pointer text-center flex items-center justify-center gap-1"
                        >
                          <Edit className="w-3 h-3" />
                          <span>Sửa lớp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onDeleteClass && selectedClassId) {
                              onDeleteClass(selectedClassId);
                            }
                            setActiveTab('classroom');
                            setIsMobileOpen(false);
                          }}
                          className="flex-1 py-1 px-2 bg-white hover:bg-rose-50 border-2 border-rose-200 hover:border-rose-400 rounded-xl text-[11px] font-bold text-rose-600 transition shadow-xs cursor-pointer text-center flex items-center justify-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Xóa lớp</span>
                        </button>
                      </div>
                    )}

                    {/* Sub-tabs when class is selected (Tuần, Học sinh, Điểm) */}
                    {selectedClassId && (
                      <div className="space-y-1 pt-1 px-1">
                        <button
                          onClick={() => {
                            if (onSelectClass) onSelectClass(selectedClassId, 'week');
                            setActiveTab('classroom');
                            setIsMobileOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                            activeTab === 'classroom' && targetSubTab === 'week'
                              ? 'bg-white text-[#1d4ed8] font-black shadow-xs border-2 border-[#bfdbfe]'
                              : 'text-slate-700 hover:bg-white/60'
                          }`}
                        >
                          <span>📅</span>
                          <span>Tuần</span>
                        </button>
                        <button
                          onClick={() => {
                            if (onSelectClass) onSelectClass(selectedClassId, 'student');
                            setActiveTab('classroom');
                            setIsMobileOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                            activeTab === 'classroom' && targetSubTab === 'student'
                              ? 'bg-white text-[#1d4ed8] font-black shadow-xs border-2 border-[#bfdbfe]'
                              : 'text-slate-700 hover:bg-white/60'
                          }`}
                        >
                          <span>🧑‍🎓</span>
                          <span>Học sinh</span>
                        </button>
                        <button
                          onClick={() => {
                            if (onSelectClass) onSelectClass(selectedClassId, 'grade');
                            setActiveTab('classroom');
                            setIsMobileOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                            activeTab === 'classroom' && targetSubTab === 'grade'
                              ? 'bg-white text-[#1d4ed8] font-black shadow-xs border-2 border-[#bfdbfe]'
                              : 'text-slate-700 hover:bg-white/60'
                          }`}
                        >
                          <span>🏆</span>
                          <span>Điểm</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

        </div>

        {/* Bottom Section: Mã phòng học & User info */}
        <div className="p-4 border-t-2 border-[#eaf2ff] bg-white space-y-2.5">
          {/* Backup toan bo du lieu - phong khi can khoi phuc lai tu may khac hoac lo mat du lieu */}
          {onOpenBackup && (
            <button
              type="button"
              onClick={onOpenBackup}
              className="group w-full p-2.5 rounded-2xl bg-gradient-to-r from-[#d1fae5] to-[#eafff4] border-2 border-[#a7f3d0] hover:border-[#34d399] hover:scale-[1.02] text-[#047857] transition-all duration-200 shadow-xs flex items-center justify-center gap-2 text-xs font-bold cursor-pointer"
              title="Tải về 1 file sao lưu toàn bộ dữ liệu (lớp, học sinh, điểm, điểm danh...) hoặc khôi phục từ file đã lưu"
            >
              <DatabaseBackup className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-rotate-6" />
              <span>💾 Sao lưu / Khôi phục dữ liệu</span>
            </button>
          )}

          {/* Room Code Box */}
          <div
            onClick={onOpenRoomModal}
            className="relative p-3 bg-gradient-to-br from-[#93c5fd] via-[#3b82f6] to-[#1d4ed8] rounded-2xl border-2 border-[#93c5fd] shadow-sm hover:shadow-lg hover:scale-[1.02] transition-all duration-200 cursor-pointer group overflow-hidden"
          >
            <span className="anim-float absolute top-1 right-8 text-sm opacity-60 pointer-events-none select-none">⭐</span>
            <span className="anim-sparkle absolute bottom-1 left-2 text-xs opacity-0 group-hover:opacity-70 transition-opacity pointer-events-none select-none">✨</span>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/90">
                🔑 MÃ PHÒNG HỌC
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="anim-wiggle-hover p-1 rounded-lg text-white/90 hover:bg-white/20 transition-colors"
                  title="Sao chép mã phòng"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <QrCode className="anim-wiggle-hover w-3.5 h-3.5 text-white/90" />
              </div>
            </div>

            <div className="mt-1 flex items-center justify-between">
              <span className="text-xl font-extrabold text-white tracking-wider font-mono drop-shadow-sm">
                {roomCode || 'Đang tải...'}
              </span>
              <span className="text-[10px] text-emerald-700 font-black bg-white px-1.5 py-0.5 rounded-full">
                ● Đang mở
              </span>
            </div>

            {onSwitchToStudentPortal && (
              <button
                type="button"
                onClick={onSwitchToStudentPortal}
                className="mt-2.5 w-full py-1.5 px-2 bg-white hover:bg-blue-50 text-[#1d4ed8] rounded-xl text-xs font-extrabold shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <span>👁️ Xem Cổng Học sinh</span>
              </button>
            )}
          </div>


          {/* Nút Đăng xuất thay thế chữ thông tin tài khoản */}
          <div className="pt-1 px-1">
            <button
              type="button"
              onClick={onLogout || onOpenLogin}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-[#ffe4e9] to-[#fff0f3] hover:from-rose-100 hover:to-rose-100 text-rose-700 border-2 border-[#fecdd3] hover:border-rose-400 shadow-xs hover:shadow-sm hover:scale-[1.02] transition-all duration-200 cursor-pointer group"
              title="Đăng xuất và mở trang đăng nhập"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 select-none bg-gradient-to-br from-rose-200 to-rose-300 text-rose-700 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
                  {currentUser.avatar || '👨‍🏫'}
                </div>
                <span className="text-xs font-bold text-slate-800 group-hover:text-rose-700 transition-colors">
                  Đăng xuất
                </span>
              </div>
              <LogOut className="w-4 h-4 text-rose-600 group-hover:translate-x-1 transition-transform duration-200" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
