import React, { useState } from 'react';
import {
  Users,
  GraduationCap,
  Video,
  Gamepad2,
  Wrench,
  Copy,
  Check,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { ActiveTab, StudentPermissions, UserAccount } from '../types';

interface HomeDashboardProps {
  onSelectTab: (tab: ActiveTab) => void;
  roomCode: string;
  onOpenRoomModal: () => void;
  teacherName: string;
  onOpenDownloadGuide: () => void;
  currentUser?: UserAccount;
  isAdmin?: boolean;
  permissions?: StudentPermissions;
  onOpenLogin?: () => void;
  onSwitchToStudentPortal?: () => void;
}

// Bang mau "vui nhon" cho tung the - nen pastel + vien + chu tieu de + nut CTA cung tong mau.
const THEME = {
  blue: {
    bg: 'bg-[#eaf2ff]',
    border: 'border-[#bfdbfe]',
    hoverBorder: 'hover:border-[#60a5fa]',
    title: 'text-[#1d4ed8]',
    iconBg: 'bg-[#1d4ed8]',
    button: 'bg-[#2563eb] hover:bg-[#1d4ed8]',
  },
  green: {
    bg: 'bg-[#eafff4]',
    border: 'border-[#a7f3d0]',
    hoverBorder: 'hover:border-[#34d399]',
    title: 'text-[#047857]',
    iconBg: 'bg-[#047857]',
    button: 'bg-[#059669] hover:bg-[#047857]',
  },
  purple: {
    bg: 'bg-[#f5f0ff]',
    border: 'border-[#ddd6fe]',
    hoverBorder: 'hover:border-[#a78bfa]',
    title: 'text-[#6d28d9]',
    iconBg: 'bg-[#6d28d9]',
    button: 'bg-[#7c3aed] hover:bg-[#6d28d9]',
  },
  orange: {
    bg: 'bg-[#fff7e8]',
    border: 'border-[#fde68a]',
    hoverBorder: 'hover:border-[#fbbf24]',
    title: 'text-[#b45309]',
    iconBg: 'bg-[#b45309]',
    button: 'bg-[#d97706] hover:bg-[#b45309]',
  },
  rose: {
    bg: 'bg-[#fff0f3]',
    border: 'border-[#fecdd3]',
    hoverBorder: 'hover:border-[#fb7185]',
    title: 'text-[#be123c]',
    iconBg: 'bg-[#be123c]',
    button: 'bg-[#e11d48] hover:bg-[#be123c]',
  },
  red: {
    bg: 'bg-[#fff1f0]',
    border: 'border-[#fecaca]',
    hoverBorder: 'hover:border-[#f87171]',
    title: 'text-[#b91c1c]',
    iconBg: 'bg-[#b91c1c]',
    button: 'bg-[#dc2626] hover:bg-[#b91c1c]',
  },
} as const;

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  onSelectTab,
  roomCode,
  teacherName,
  currentUser,
  isAdmin = true,
  permissions,
  onOpenLogin,
}) => {
  const [copied, setCopied] = useState(false);
  // Tài khoản nhân sự thật (admin hoặc giáo viên được gán lớp) — khác với học sinh ẩn danh.
  // isAdmin chỉ đúng cho admin, nên không thể dùng riêng nó để phân biệt "nhân viên" và "học sinh".
  const isStaff = currentUser?.role === 'admin' || currentUser?.role === 'teacher';

  const handleCopyCode = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const allCards: {
    id: ActiveTab;
    title: string;
    description: string;
    icon: React.ReactNode;
    theme: keyof typeof THEME;
    emoji: string;
    permissionKey: keyof StudentPermissions;
  }[] = [
    {
      id: 'classroom',
      title: 'Quản lý lớp học',
      description: isStaff
        ? 'Quản lý học sinh, điểm danh, phát biểu và điểm thi đua'
        : 'Xem danh sách thi đua, số sao tích lũy và điểm danh của lớp',
      icon: <Users className="w-6 h-6 text-white" />,
      theme: 'blue',
      emoji: '🏫',
      permissionKey: 'canViewClassroom',
    },
    {
      id: 'quiz',
      title: 'Câu hỏi trắc nghiệm',
      description: isStaff
        ? 'Quản lý ngân hàng câu hỏi trắc nghiệm Tin học'
        : 'Làm bài thi thử trắc nghiệm ôn tập kiến thức Tin học',
      icon: <GraduationCap className="w-6 h-6 text-white" />,
      theme: 'green',
      emoji: '🧠',
      permissionKey: 'canViewQuiz',
    },
    {
      id: 'resources',
      title: 'Học liệu số',
      description: 'Quản lý liên kết video bài giảng theo khối lớp 1-5',
      icon: <Video className="w-6 h-6 text-white" />,
      theme: 'purple',
      emoji: '🎬',
      permissionKey: 'canViewResources',
    },
    {
      id: 'games',
      title: 'Giải trí',
      description: 'Không gian trò chơi và hoạt động thư giãn cho lớp học',
      icon: <Gamepad2 className="w-6 h-6 text-white" />,
      theme: 'orange',
      emoji: '🎮',
      permissionKey: 'canViewGames',
    },
    {
      id: 'utilities',
      title: 'Tiện ích',
      description: 'Thẻ nhận xét học sinh tự động (Excel), đếm ngược thời gian, liên kết tiện ích...',
      icon: <Wrench className="w-6 h-6 text-white" />,
      theme: 'rose',
      emoji: '🧰',
      permissionKey: 'canViewUtilities',
    },
  ];

  if (isAdmin) {
    allCards.push({
      id: 'admin',
      title: 'Quản trị & Phân quyền',
      description: 'Tạo tài khoản người dùng, chỉ định quyền xem cho học sinh',
      icon: <ShieldCheck className="w-6 h-6 text-white" />,
      theme: 'red',
      emoji: '🛡️',
      permissionKey: 'canViewUtilities',
    });
  }

  const dashboardCards = allCards.filter(
    (c) => isAdmin || !permissions || permissions[c.permissionKey]
  );

  return (
    <div className="w-full max-w-6xl mx-auto space-y-7">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-slate-500 text-sm font-bold mb-0.5">Xin chào, 👋</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <span>{isStaff ? teacherName : (currentUser?.fullName || 'Học sinh')}</span>
            {!isStaff && (
              <span className="text-xs font-bold text-blue-700 bg-blue-100 border-2 border-blue-300 px-2.5 py-0.5 rounded-full">
                Học sinh
              </span>
            )}
          </h1>
          <p className="text-slate-500 text-sm font-medium">
            {isStaff
              ? 'Chọn khu vực cần quản lý để bắt đầu công việc trong lớp nhé!'
              : 'Chào mừng em đến với hệ thống học tập. Chọn 1 khu vực bên dưới để bắt đầu nào!'}
          </p>
        </div>

        {!isStaff && onOpenLogin && (
          <button
            onClick={onOpenLogin}
            className="self-start sm:self-auto px-4 py-2.5 bg-white hover:bg-rose-50 text-rose-600 border-2 border-rose-200 rounded-2xl text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Đăng nhập Giáo viên quản trị</span>
          </button>
        )}
      </div>

      {/* Main Room Code Banner */}
      <div className="relative rounded-3xl border-4 border-[#bfdbfe] bg-gradient-to-br from-[#60a5fa] to-[#2563eb] shadow-[0_6px_0_0_#1d4ed8] overflow-hidden">
        <div className="p-5 md:p-6 flex flex-col items-center justify-center text-center relative">
          <span className="text-white/90 font-extrabold text-xs uppercase tracking-wider mb-2 drop-shadow-sm">
            🔑 MÃ PHÒNG HỌC
          </span>

          <div className="flex items-center gap-2.5">
            <span className="text-3xl sm:text-4xl font-black text-white tracking-[0.2em] font-mono select-all drop-shadow-sm">
              {roomCode}
            </span>
            <button
              onClick={handleCopyCode}
              className="p-2 sm:p-2.5 rounded-xl bg-white/20 hover:bg-white/30 border-2 border-white/40 text-white transition-colors"
              title="Sao chép mã phòng"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Grid of Main Management Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {dashboardCards.map((card) => {
          const theme = THEME[card.theme];
          return (
            <div
              key={card.id}
              onClick={() => onSelectTab(card.id)}
              className={`group relative ${theme.bg} rounded-3xl p-5 border-3 ${theme.border} ${theme.hoverBorder} shadow-[0_4px_0_0_rgba(0,0,0,0.06)] hover:shadow-[0_6px_0_0_rgba(0,0,0,0.08)] hover:-translate-y-0.5 transition-all duration-150 cursor-pointer flex flex-col justify-between`}
              style={{ borderWidth: 3 }}
            >
              <div>
                <div className="flex items-start justify-between">
                  {/* Rounded icon badge */}
                  <div
                    className={`w-14 h-14 rounded-2xl ${theme.iconBg} flex items-center justify-center shadow-sm transition-transform duration-150 group-hover:scale-110 group-hover:rotate-3`}
                  >
                    {card.icon}
                  </div>
                  <span className="text-3xl leading-none">{card.emoji}</span>
                </div>

                {/* Title */}
                <h3 className={`text-lg font-extrabold ${theme.title} mt-4`}>
                  {card.title}
                </h3>

                {/* Description */}
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed font-medium">
                  {card.description}
                </p>
              </div>

              <button
                className={`mt-5 w-full py-2.5 rounded-xl text-white text-xs font-extrabold uppercase tracking-wide ${theme.button} shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all flex items-center justify-center gap-1.5`}
              >
                <span>Bắt đầu ngay</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
