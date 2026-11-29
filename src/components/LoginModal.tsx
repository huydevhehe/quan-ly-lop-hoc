import React, { useState } from 'react';
import { X, User, Key, LogIn, Sparkles, Eye, EyeOff } from 'lucide-react';
import { UserAccount } from '../types';
import { soundManager } from '../utils/audio';
import { signInStaff } from '../services/authService';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: UserAccount[];
  currentUser: UserAccount;
  onLoginSuccess: (user: UserAccount) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  accounts: _accounts,
  currentUser,
  onLoginSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const result = await signInStaff(username, password);

      if ('error' in result) {
        setErrorMessage(result.error);
        return;
      }

      soundManager.playFanfare();
      onLoginSuccess(result.profile);
      onClose();
      setPassword('');
    } catch (err: any) {
      setErrorMessage(err.message || 'Lỗi đăng nhập hệ thống');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="anim-pop relative bg-gradient-to-b from-white to-[#eaf2ff] rounded-3xl shadow-2xl border-2 border-[#60a5fa] w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="relative flex items-center justify-between px-6 py-4 border-b-2 border-[#bfdbfe] bg-gradient-to-r from-[#93c5fd] via-[#3b82f6] to-[#1d4ed8] overflow-hidden">
          <span className="anim-float absolute top-1 left-14 text-base opacity-60 select-none pointer-events-none" style={{ animationDelay: '0.2s' }}>✨</span>
          <span className="anim-sparkle absolute bottom-1 right-14 text-sm opacity-60 select-none pointer-events-none">⭐</span>
          <div className="relative flex items-center gap-2.5">
            <div className="anim-wiggle-hover w-9 h-9 rounded-2xl bg-white/20 border-2 border-white/40 text-white flex items-center justify-center shadow-xs">
              <LogIn className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-white text-base flex items-center gap-1.5">
                <span>🔐</span> Đăng nhập hệ thống
              </h3>
              <p className="text-xs text-white/85 font-semibold">Dành cho Giáo viên &amp; Quản trị viên</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="relative p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/20 hover:rotate-90 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current status banner */}
        <div className="px-6 pt-4 pb-1">
          {currentUser.role === 'admin' || currentUser.role === 'teacher' ? (
            <div className="p-3 bg-[#eaf2ff] rounded-2xl border-2 border-[#bfdbfe] flex items-center justify-between text-xs">
              <span className="text-slate-500 font-semibold">Đang đăng nhập với:</span>
              <div className="flex items-center gap-1.5 font-bold">
                <span className="text-sm">{currentUser.avatar || '👤'}</span>
                <span className={currentUser.role === 'admin' ? 'text-rose-600' : 'text-[#6d28d9]'}>
                  {currentUser.fullName} ({currentUser.role === 'admin' ? 'Quản trị viên' : 'Giáo viên'})
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-[#eaf2ff] rounded-2xl border-2 border-[#bfdbfe] text-xs text-[#1d4ed8] font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2563eb] shrink-0" />
              <span>Nhập tên đăng nhập và mật khẩu của bạn để truy cập hệ thống.</span>
            </div>
          )}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="p-3 bg-[#fff0f3] border-2 border-[#fecdd3] rounded-2xl text-xs font-bold text-rose-700">
              {errorMessage}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              👤 Tên đăng nhập
            </label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#2563eb]" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Nhập tên đăng nhập (vd: trungkien, ngocdu)..."
                className="w-full pl-9 pr-3 py-2.5 text-xs border-2 border-[#bfdbfe] rounded-xl font-mono bg-white focus:outline-hidden focus:ring-2 focus:ring-[#60a5fa] focus:border-[#2563eb] transition-colors"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              🔑 Mật khẩu
            </label>
            <div className="relative">
              <Key className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#2563eb]" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu..."
                className="w-full pl-9 pr-10 py-2.5 text-xs border-2 border-[#bfdbfe] rounded-xl font-mono bg-white focus:outline-hidden focus:ring-2 focus:ring-[#60a5fa] focus:border-[#2563eb] transition-colors"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#2563eb] hover:text-[#1d4ed8] cursor-pointer p-0.5 transition-transform hover:scale-125"
                title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="group relative w-full py-3 px-4 bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] hover:from-[#2563eb] hover:to-[#1e3a8a] disabled:bg-blue-300 disabled:bg-none text-white rounded-2xl text-xs font-extrabold uppercase tracking-wide shadow-[0_4px_0_0_rgba(0,0,0,0.2)] active:shadow-none active:translate-y-1 transition-all cursor-pointer overflow-hidden"
          >
            <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
            <span className="relative">{isSubmitting ? 'Đang đăng nhập...' : '🚀 Đăng nhập ngay'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
