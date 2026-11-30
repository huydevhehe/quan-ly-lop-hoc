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

// Bang mau "vui nhon x2" cho tung the - nen GRADIENT dam hon (khong con pastel nhat) + vien day
// mau sac + chu tieu de + nut CTA gradient cung tong mau.
const THEME = {
  blue: {
    bg: 'bg-gradient-to-br from-[#dbeafe] via-[#eaf2ff] to-[#c7ddff]',
    border: 'border-[#60a5fa]',
    hoverBorder: 'hover:border-[#1d4ed8]',
    title: 'text-[#1d4ed8]',
    iconBg: 'bg-gradient-to-br from-[#60a5fa] to-[#1d4ed8]',
    button: 'bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] hover:from-[#2563eb] hover:to-[#1e3a8a]',
  },
  green: {
    bg: 'bg-gradient-to-br from-[#d1fae5] via-[#eafff4] to-[#bbf7d0]',
    border: 'border-[#34d399]',
    hoverBorder: 'hover:border-[#047857]',
    title: 'text-[#047857]',
    iconBg: 'bg-gradient-to-br from-[#34d399] to-[#047857]',
    button: 'bg-gradient-to-r from-[#10b981] to-[#047857] hover:from-[#059669] hover:to-[#065f46]',
  },
  purple: {
    bg: 'bg-gradient-to-br from-[#ede9fe] via-[#f5f0ff] to-[#ddd1ff]',
    border: 'border-[#a78bfa]',
    hoverBorder: 'hover:border-[#6d28d9]',
    title: 'text-[#6d28d9]',
    iconBg: 'bg-gradient-to-br from-[#a78bfa] to-[#6d28d9]',
    button: 'bg-gradient-to-r from-[#8b5cf6] to-[#6d28d9] hover:from-[#7c3aed] hover:to-[#5b21b6]',
  },
  orange: {
    bg: 'bg-gradient-to-br from-[#fef3c7] via-[#fff7e8] to-[#fde9b0]',
    border: 'border-[#fbbf24]',
    hoverBorder: 'hover:border-[#b45309]',
    title: 'text-[#b45309]',
    iconBg: 'bg-gradient-to-br from-[#fbbf24] to-[#b45309]',
    button: 'bg-gradient-to-r from-[#f59e0b] to-[#b45309] hover:from-[#d97706] hover:to-[#92400e]',
  },
  rose: {
    bg: 'bg-gradient-to-br from-[#ffe4e9] via-[#fff0f3] to-[#fecdd7]',
    border: 'border-[#fb7185]',
    hoverBorder: 'hover:border-[#be123c]',
    title: 'text-[#be123c]',
    iconBg: 'bg-gradient-to-br from-[#fb7185] to-[#be123c]',
    button: 'bg-gradient-to-r from-[#f43f5e] to-[#be123c] hover:from-[#e11d48] hover:to-[#9f1239]',
  },
  red: {
    bg: 'bg-gradient-to-br from-[#fee2e0] via-[#fff1f0] to-[#fecaca]',
    border: 'border-[#f87171]',
    hoverBorder: 'hover:border-[#b91c1c]',
    title: 'text-[#b91c1c]',
    iconBg: 'bg-gradient-to-br from-[#f87171] to-[#b91c1c]',
    button: 'bg-gradient-to-r from-[#ef4444] to-[#b91c1c] hover:from-[#dc2626] hover:to-[#991b1b]',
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
    deco: string[];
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
      deco: ['✏️', '📘', '⭐'],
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
      deco: ['❓', '✅', '💡'],
      permissionKey: 'canViewQuiz',
    },
    {
      id: 'resources',
      title: 'Học liệu số',
      description: 'Quản lý liên kết video bài giảng theo khối lớp 1-5',
      icon: <Video className="w-6 h-6 text-white" />,
      theme: 'purple',
      emoji: '🎬',
      deco: ['📚', '🎥', '🌈'],
      permissionKey: 'canViewResources',
    },
    {
      id: 'games',
      title: 'Giải trí',
      description: 'Không gian trò chơi và hoạt động thư giãn cho lớp học',
      icon: <Gamepad2 className="w-6 h-6 text-white" />,
      theme: 'orange',
      emoji: '🎮',
      deco: ['🎲', '🏆', '🎉'],
      permissionKey: 'canViewGames',
    },
    {
      id: 'utilities',
      title: 'Tiện ích',
      description: 'Thẻ nhận xét học sinh tự động (Excel), đếm ngược thời gian, liên kết tiện ích...',
      icon: <Wrench className="w-6 h-6 text-white" />,
      theme: 'rose',
      emoji: '🧰',
      deco: ['⏱️', '🔗', '📎'],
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
      deco: ['🔐', '👤', '🔑'],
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
      <div className="relative rounded-3xl border-2 border-[#93c5fd] bg-gradient-to-br from-[#93c5fd] via-[#3b82f6] to-[#1d4ed8] shadow-[0_6px_0_0_#1e3a8a] overflow-hidden">
        {/* Hoa tiet trang tri bay bong phia sau */}
        <span className="anim-float absolute top-2 left-4 text-2xl opacity-60 select-none pointer-events-none" style={{ animationDelay: '0.2s' }}>⭐</span>
        <span className="anim-float absolute bottom-3 right-6 text-2xl opacity-60 select-none pointer-events-none" style={{ animationDelay: '0.9s' }}>✨</span>
        <span className="anim-sparkle absolute top-3 right-10 text-xl opacity-70 select-none pointer-events-none">✨</span>
        <div className="p-5 md:p-6 flex flex-col items-center justify-center text-center relative">
          <span className="text-white font-extrabold text-xs uppercase tracking-wider mb-2 drop-shadow-md">
            🔑 MÃ PHÒNG HỌC
          </span>

          <div className="flex items-center gap-2.5">
            <span className="text-3xl sm:text-4xl font-black text-white tracking-[0.2em] font-mono select-all drop-shadow-md">
              {roomCode || <span className="text-base sm:text-lg tracking-normal opacity-80">Đang tải...</span>}
            </span>
            <button
              onClick={handleCopyCode}
              className="anim-wiggle-hover p-2 sm:p-2.5 rounded-xl bg-white/25 hover:bg-white/40 border-2 border-white/50 text-white transition-colors shadow-[0_2px_0_0_rgba(0,0,0,0.2)]"
              title="Sao chép mã phòng"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Grid of Main Management Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {dashboardCards.map((card, idx) => {
          const theme = THEME[card.theme];
          return (
            <div
              key={card.id}
              onClick={() => onSelectTab(card.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectTab(card.id);
              }}
              className={`anim-pop group relative ${theme.bg} rounded-3xl p-5 border-2 ${theme.border} ${theme.hoverBorder} shadow-[0_4px_0_0_rgba(0,0,0,0.08)] hover:shadow-[0_8px_16px_-4px_rgba(0,0,0,0.18)] hover:-translate-y-1.5 hover:scale-[1.03] hover:rotate-[0.5deg] transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden`}
              style={{ animationDelay: `${idx * 60}ms` }}
            >
              {/* Vong tron mo phia sau lam diem nhan */}
              <span className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/30 blur-sm pointer-events-none transition-transform duration-300 group-hover:scale-125" />

              {/* Icon trang tri rai rac quanh the - hien ro hon khi hover, lac/troi nhe */}
              <span className="anim-float absolute top-3 right-3 text-base opacity-50 group-hover:opacity-90 transition-opacity select-none pointer-events-none" style={{ animationDelay: '0.1s' }}>
                {card.deco[0]}
              </span>
              <span className="anim-float absolute bottom-16 right-4 text-sm opacity-40 group-hover:opacity-80 transition-opacity select-none pointer-events-none" style={{ animationDelay: '0.6s' }}>
                {card.deco[1]}
              </span>
              <span className="anim-sparkle absolute bottom-16 left-4 text-sm opacity-0 group-hover:opacity-80 transition-opacity select-none pointer-events-none">
                {card.deco[2]}
              </span>

              <div className="relative">
                <div className="flex items-start justify-between">
                  {/* Rounded icon badge - gradient + lac + xoay nhe khi hover */}
                  <div
                    className={`w-16 h-16 rounded-2xl ${theme.iconBg} flex items-center justify-center shadow-[0_3px_0_0_rgba(0,0,0,0.2)] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}
                  >
                    {card.icon}
                  </div>
                  <span className="text-4xl leading-none drop-shadow-sm transition-transform duration-300 group-hover:scale-125 group-hover:rotate-12">
                    {card.emoji}
                  </span>
                </div>

                {/* Title */}
                <h3 className={`text-xl font-extrabold ${theme.title} mt-4 drop-shadow-sm`}>
                  {card.title}
                </h3>

                {/* Description */}
                <p className="text-xs text-slate-700 mt-1.5 leading-relaxed font-semibold">
                  {card.description}
                </p>
              </div>

              <button
                className={`relative mt-5 w-full py-3 rounded-xl text-white text-xs font-extrabold uppercase tracking-wide ${theme.button} shadow-[0_4px_0_0_rgba(0,0,0,0.2)] active:shadow-none active:translate-y-1 transition-all flex items-center justify-center gap-1.5 overflow-hidden`}
              >
                {/* Hieu ung anh sang luot qua khi hover */}
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                <span className="relative">Bắt đầu ngay</span>
                <ArrowRight className="relative w-3.5 h-3.5 transition-transform group-hover:translate-x-1.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
