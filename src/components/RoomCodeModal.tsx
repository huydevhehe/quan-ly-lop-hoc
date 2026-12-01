import React, { useEffect, useState } from 'react';
import { X, Copy, Check, RefreshCw, Share2, Users, ShieldCheck, Pencil } from 'lucide-react';

interface RoomCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomCode: string;
  onRegenerateCode: () => void;
  onSetCustomCode?: (code: string) => Promise<void> | void;
  teacherName: string;
}

export const RoomCodeModal: React.FC<RoomCodeModalProps> = ({
  isOpen,
  onClose,
  roomCode,
  onRegenerateCode,
  onSetCustomCode,
  teacherName,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [customValue, setCustomValue] = useState(roomCode);
  const [isSavingCustom, setIsSavingCustom] = useState(false);

  // Dong bo lai gia tri o o nhap moi khi mo modal / ma phong thuc te thay doi (vd sau khi luu xong)
  useEffect(() => {
    setCustomValue(roomCode);
  }, [roomCode, isOpen]);

  if (!isOpen) return null;

  const handleSaveCustomCode = async () => {
    const trimmed = customValue.trim();
    if (!trimmed) {
      alert('Vui lòng nhập mã phòng, không được để trống.');
      return;
    }
    if (!onSetCustomCode) return;
    setIsSavingCustom(true);
    try {
      await onSetCustomCode(trimmed);
      setIsEditing(false);
    } finally {
      setIsSavingCustom(false);
    }
  };

  const joinUrl = `${window.location.origin}/join?code=${roomCode}`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(joinUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-3xl shadow-2xl border-2 border-[#bfdbfe] w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b-2 border-[#eaf2ff] bg-gradient-to-r from-[#dbeafe] to-[#eaf2ff]">
          <div className="flex items-center gap-2.5">
            <div className="anim-wiggle-hover w-9 h-9 rounded-2xl bg-gradient-to-br from-[#60a5fa] to-[#1d4ed8] text-white flex items-center justify-center shadow-[0_2px_0_0_rgba(0,0,0,0.15)]">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-[#1d4ed8] text-base">🏫 Phòng học trực tuyến</h3>
              <p className="text-xs text-slate-500 font-semibold">Dành cho học sinh kết nối trong lớp</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-blue-400 hover:text-blue-700 hover:bg-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 text-center space-y-5">
          <div>
            <span className="text-xs font-extrabold text-[#2563eb] uppercase tracking-wider">
              🔑 Mã phòng học của {teacherName}
            </span>
            <div className="mt-2 flex items-center justify-center gap-3">
              <div className="relative px-6 py-3 bg-gradient-to-br from-[#93c5fd] via-[#3b82f6] to-[#1d4ed8] border-2 border-[#93c5fd] rounded-2xl text-3xl font-mono font-extrabold text-white tracking-widest shadow-[0_4px_0_0_#1e3a8a] overflow-hidden">
                <span className="anim-float absolute top-0 left-1 text-xs opacity-60 select-none">⭐</span>
                <span className="anim-sparkle absolute bottom-0 right-1 text-xs opacity-70 select-none">✨</span>
                {roomCode}
              </div>
              <button
                onClick={handleCopyCode}
                className="anim-wiggle-hover p-3 bg-white border-2 border-[#bfdbfe] hover:border-[#60a5fa] rounded-2xl text-[#2563eb] transition-colors shadow-xs"
                title="Sao chép mã"
              >
                {copied ? <Check className="w-5 h-5 text-emerald-600" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* QR Code Representation (SVG clean QR pattern) */}
          <div className="flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#dbeafe] to-[#eaf2ff] rounded-2xl border-2 border-[#bfdbfe]">
            <div className="bg-white p-3 rounded-2xl shadow-xs border-2 border-[#bfdbfe]">
              <svg
                className="w-44 h-44 text-[#1d4ed8]"
                viewBox="0 0 100 100"
                fill="currentColor"
              >
                {/* SVG QR Code Simulation */}
                <path d="M0 0h30v30H0zm6 6h18v18H6z" />
                <path d="M10 10h10v10H10z" />
                <path d="M70 0h30v30H70zm6 6h18v18H76z" />
                <path d="M80 10h10v10H80z" />
                <path d="M0 70h30v30H0zm6 6h18v18H6z" />
                <path d="M10 80h10v10H10z" />
                {/* Random QR clusters */}
                <rect x="36" y="8" width="6" height="6" />
                <rect x="48" y="14" width="8" height="6" />
                <rect x="42" y="24" width="10" height="6" />
                <rect x="8" y="38" width="14" height="6" />
                <rect x="28" y="44" width="8" height="8" />
                <rect x="44" y="40" width="12" height="12" />
                <rect x="62" y="38" width="8" height="6" />
                <rect x="78" y="42" width="16" height="6" />
                <rect x="36" y="62" width="10" height="6" />
                <rect x="52" y="60" width="8" height="12" />
                <rect x="68" y="68" width="6" height="6" />
                <rect x="80" y="60" width="14" height="8" />
                <rect x="42" y="78" width="12" height="10" />
                <rect x="64" y="82" width="12" height="6" />
                <rect x="84" y="78" width="10" height="14" />
              </svg>
            </div>
            <p className="text-xs text-slate-500 font-semibold mt-2">
              📱 Học sinh dùng điện thoại hoặc máy tính bảng quét mã để vào phòng
            </p>
          </div>

          {/* Action Row */}
          <div className="space-y-2">
            <button
              onClick={handleCopyLink}
              className="group relative w-full py-3 px-4 bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] hover:from-[#2563eb] hover:to-[#1e3a8a] text-white rounded-2xl text-sm font-extrabold transition-all flex items-center justify-center gap-2 shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 overflow-hidden"
            >
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
              <Share2 className="relative w-4 h-4" />
              <span className="relative">{copiedLink ? '🎉 Đã sao chép link tham gia!' : 'Sao chép đường link cho học sinh'}</span>
            </button>

            <button
              onClick={onRegenerateCode}
              className="group w-full py-2 px-4 bg-white hover:bg-[#eaf2ff] text-[#1d4ed8] border-2 border-[#bfdbfe] hover:border-[#60a5fa] rounded-2xl text-xs font-bold transition-all hover:scale-[1.02] flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5 transition-transform duration-300 group-hover:rotate-180" />
              Tạo mã phòng học ngẫu nhiên mới
            </button>

            {onSetCustomCode && !isEditing && (
              <button
                onClick={() => {
                  setCustomValue(roomCode);
                  setIsEditing(true);
                }}
                className="group w-full py-2 px-4 bg-white hover:bg-[#eaf2ff] text-[#1d4ed8] border-2 border-[#bfdbfe] hover:border-[#60a5fa] rounded-2xl text-xs font-bold transition-all hover:scale-[1.02] flex items-center justify-center gap-2"
              >
                <Pencil className="w-3.5 h-3.5" />
                Tự nhập mã phòng theo ý muốn
              </button>
            )}

            {onSetCustomCode && isEditing && (
              <div className="p-3 bg-[#eaf2ff] border-2 border-[#bfdbfe] rounded-2xl space-y-2 text-left">
                <label className="block text-[11px] font-bold text-[#1d4ed8]">
                  Nhập mã phòng mới (chữ, số tuỳ ý, không giới hạn độ dài)
                </label>
                <input
                  type="text"
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value)}
                  placeholder="Ví dụ: LOP4A hoặc 123abc..."
                  className="w-full px-3 py-2 text-sm font-mono font-bold border-2 border-[#bfdbfe] rounded-xl focus:outline-hidden focus:border-[#2563eb]"
                  autoFocus
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSaveCustomCode}
                    disabled={isSavingCustom}
                    className="flex-1 py-2 bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] text-white rounded-xl text-xs font-extrabold disabled:opacity-50"
                  >
                    {isSavingCustom ? 'Đang lưu...' : 'Lưu mã này'}
                  </button>
                  <button
                    onClick={() => setIsEditing(false)}
                    className="px-3 py-2 bg-white border-2 border-[#bfdbfe] text-slate-600 rounded-xl text-xs font-bold"
                  >
                    Huỷ
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-[#047857] font-bold bg-gradient-to-r from-[#d1fae5] to-[#eafff4] border-2 border-[#a7f3d0] py-2 px-3 rounded-2xl">
            <ShieldCheck className="w-4 h-4" />
            <span>Phòng học được bảo vệ, chỉ học sinh có mã mới tham gia được</span>
          </div>
        </div>
      </div>
    </div>
  );
};
