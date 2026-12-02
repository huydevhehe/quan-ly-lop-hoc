import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  LogIn,
  Play,
  RotateCcw,
  Sparkles,
  Clock,
  ChevronRight,
  ChevronLeft,
  Trophy,
  Award,
  Video,
  Gamepad2,
  ArrowRight,
  X,
  AlertTriangle,
  GraduationCap,
  ExternalLink,
  Brain,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { QuizSubmission, Classroom, Resource, Student } from '../types';
import { soundManager } from '../utils/audio';
import { listClassesByRoomCode, joinClassByRoomCode, RoomClassOption } from '../services/authService';
import { startExamSession, submitExamSession, ExamQuestion } from '../services/examService';
import { listTopics, QuizTopicItem } from '../services/quizService';
import { listResources } from '../services/resourcesService';
import { listStudentsByClass } from '../services/studentsService';
import { getRoomClassInfo } from '../services/classesService';

interface StudentPortalProps {
  roomCode: string;
  teacherUsername?: string;
  classrooms: Classroom[];
  onOpenTeacherLogin: () => void;
  onRecordSubmission?: (sub: QuizSubmission) => void;
}

// Bang mau "vui nhon x2" dung chung cho toan Student Portal (dong bo voi HomeDashboard THEME).
const THEME = {
  blue: {
    bg: 'bg-gradient-to-br from-[#dbeafe] via-[#eaf2ff] to-[#c7ddff]',
    border: 'border-[#60a5fa]',
    hoverBorder: 'hover:border-[#1d4ed8]',
    title: 'text-[#1d4ed8]',
    button: 'bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] hover:from-[#2563eb] hover:to-[#1e3a8a]',
  },
  purple: {
    bg: 'bg-gradient-to-br from-[#ede9fe] via-[#f5f0ff] to-[#ddd1ff]',
    border: 'border-[#a78bfa]',
    hoverBorder: 'hover:border-[#6d28d9]',
    title: 'text-[#6d28d9]',
    button: 'bg-gradient-to-r from-[#8b5cf6] to-[#6d28d9] hover:from-[#7c3aed] hover:to-[#5b21b6]',
  },
  orange: {
    bg: 'bg-gradient-to-br from-[#fef3c7] via-[#fff7e8] to-[#fde9b0]',
    border: 'border-[#fbbf24]',
    hoverBorder: 'hover:border-[#b45309]',
    title: 'text-[#b45309]',
    button: 'bg-gradient-to-r from-[#f59e0b] to-[#b45309] hover:from-[#d97706] hover:to-[#92400e]',
  },
} as const;

const GRADE_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#e11d48'];

const TOPIC_PICKER_THEMES = [
  { bg: 'bg-gradient-to-br from-[#dbeafe] to-[#eaf2ff]', border: 'border-[#bfdbfe] hover:border-[#3b82f6]', text: 'text-[#1d4ed8]', icon: '📘' },
  { bg: 'bg-gradient-to-br from-[#d1fae5] to-[#eafff4]', border: 'border-[#a7f3d0] hover:border-[#10b981]', text: 'text-[#047857]', icon: '🧩' },
  { bg: 'bg-gradient-to-br from-[#fef3c7] to-[#fffbeb]', border: 'border-[#fde68a] hover:border-[#f59e0b]', text: 'text-[#b45309]', icon: '🎯' },
  { bg: 'bg-gradient-to-br from-[#fce7f3] to-[#fff0f7]', border: 'border-[#fbcfe8] hover:border-[#ec4899]', text: 'text-[#be185d]', icon: '🚀' },
  { bg: 'bg-gradient-to-br from-[#ede9fe] to-[#f5f3ff]', border: 'border-[#ddd6fe] hover:border-[#8b5cf6]', text: 'text-[#6d28d9]', icon: '🎲' },
];

export const StudentPortal: React.FC<StudentPortalProps> = ({
  roomCode,
  teacherUsername = 'Giáo viên',
  classrooms,
  onOpenTeacherLogin,
  onRecordSubmission,
}) => {
  // Navigation inside Student Portal:
  // 'code_entry' -> Image 1 (Landing code entry)
  // 'pick_class' -> Ma phong chung cua ca tai khoan giao vien hop le, hoc sinh tu chon dung
  //                 lop cua minh trong danh sach cac lop cua giao vien do
  // 'hub' -> Image 2 (Grade selection & hero card)
  // 'quiz_active' -> Doing the quiz
  // 'quiz_result' -> Quiz completed screen
  const [currentView, setCurrentView] = useState<'code_entry' | 'pick_class' | 'hub' | 'quiz_active' | 'quiz_result'>('code_entry');

  // Input code state
  const [enteredCode, setEnteredCode] = useState('');
  const [codeError, setCodeError] = useState('');
  // Danh sach lop cua giao vien ung voi ma phong CHUNG vua nhap dung - hien o man "pick_class"
  // de hoc sinh tu bam chon dung lop minh, thay vi ma phong tro thang vao 1 lop cu the nhu truoc.
  const [classOptions, setClassOptions] = useState<RoomClassOption[]>([]);
  const [isJoiningClass, setIsJoiningClass] = useState(false);
  const [joinError, setJoinError] = useState('');

  // Lớp thật đã xác nhận qua mã phòng (dùng để lấy đúng danh sách học sinh thật của lớp)
  const [joinedClassId, setJoinedClassId] = useState<string | null>(null);
  const [rosterStudents, setRosterStudents] = useState<Student[]>([]);
  // Ten lop that + nam hoc cua phong vua vao, de hien ro "Lop 3/2 - Nam hoc 2026-2027" thay vi
  // chi ghi chung chung "Khoi 3" - tranh nham lan khi 1 giao vien co nhieu lop cung khoi (3/1,
  // 3/2, 3/3...) va hoc sinh/giao vien khong biet dang xem/lam bai dung lop nao.
  const [joinedClassInfo, setJoinedClassInfo] = useState<{ name: string; grade: number; schoolYearName?: string } | null>(null);
  const [isPreparingExam, setIsPreparingExam] = useState(false);

  // Selected grade in Hub (Khối 1 to 5)
  const [selectedGrade, setSelectedGrade] = useState<number>(4);

  // Student Info Modal for starting quiz
  const [isNameModalOpen, setIsNameModalOpen] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [pendingTopicIds, setPendingTopicIds] = useState<string[]>([]);
  // Thí sinh tự do: không có trong danh sách lớp, tự gõ tên + tên trường
  const [isFreeEntry, setIsFreeEntry] = useState(false);
  const [freeStudentName, setFreeStudentName] = useState('');
  const [freeSchoolName, setFreeSchoolName] = useState('');

  // Chọn chủ đề thi (chế độ "mở" - khi khối chưa bị giáo viên khóa 1 chủ đề cụ thể)
  const [isTopicPickerOpen, setIsTopicPickerOpen] = useState(false);
  const [pickableTopics, setPickableTopics] = useState<QuizTopicItem[]>([]);

  // Quiz Taking state
  const [activeQuizList, setActiveQuizList] = useState<ExamQuestion[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [studentAnswers, setStudentAnswers] = useState<Record<number, number>>({});
  const [timeRemaining, setTimeRemaining] = useState(900); // 15 mins = 900s
  const [startTime, setStartTime] = useState<number>(0);
  const [latestSubmission, setLatestSubmission] = useState<QuizSubmission | null>(null);
  const [isSubmittingExam, setIsSubmittingExam] = useState(false);

  // Digital resources & game preview modal
  const [activeResourceModal, setActiveResourceModal] = useState<Resource | null>(null);
  const [isGameModalOpen, setIsGameModalOpen] = useState(false);
  const [isResourcesListOpen, setIsResourcesListOpen] = useState(false);
  const [activeGamesList, setActiveGamesList] = useState<Resource[]>([]);
  const [activeLinksList, setActiveLinksList] = useState<Resource[]>([]);
  const [activeVideosList, setActiveVideosList] = useState<Resource[]>([]);

  useEffect(() => {
    if (isGameModalOpen) {
      listResources('game')
        .then((data) => setActiveGamesList(data.filter((g) => g.isActive !== false)))
        .catch(() => {});
    }
  }, [isGameModalOpen]);

  useEffect(() => {
    if (isResourcesListOpen) {
      listResources('link')
        .then((data) => setActiveLinksList(data.filter((l) => l.isActive !== false)))
        .catch(() => {});
      listResources('video', selectedGrade)
        .then((data) => setActiveVideosList(data.filter((v) => v.isActive !== false)))
        .catch(() => {});
    }
  }, [isResourcesListOpen, selectedGrade]);

  // Validate room code (ma phong CHUNG cua ca tai khoan giao vien) - chi tra ve danh sach
  // lop de hoc sinh tu chon o man ke tiep, CHUA join lop nao ca.
  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeError('');

    const trimmed = enteredCode.trim().toUpperCase();
    if (!trimmed) {
      setCodeError('Vui lòng nhập mã lớp học từ Giáo viên của em!');
      return;
    }

    try {
      const result = await listClassesByRoomCode(trimmed);
      if ('error' in result) {
        soundManager.playTick();
        setCodeError(result.error || `Mã lớp "${trimmed}" chưa chính xác.`);
        return;
      }

      setClassOptions(result.classes);
      setJoinError('');
      setCurrentView('pick_class');
    } catch (err: any) {
      soundManager.playTick();
      setCodeError(err.message || 'Lỗi khi tra cứu mã phòng');
    }
  };

  // Hoc sinh bam chon DUNG 1 lop cua minh trong danh sach - luc nay moi thuc su dang nhap an
  // danh + tao room_session cho dung lop do.
  const handleSelectClass = async (classId: string) => {
    setIsJoiningClass(true);
    setJoinError('');
    try {
      const result = await joinClassByRoomCode(enteredCode.trim().toUpperCase(), classId);
      if ('error' in result) {
        soundManager.playTick();
        setJoinError(result.error || 'Không thể vào lớp này, vui lòng thử lại.');
        return;
      }

      setJoinedClassId(result.classId);
      // Tải danh sách học sinh thật của đúng lớp này để học sinh chọn tên khi làm bài
      listStudentsByClass(result.classId)
        .then(setRosterStudents)
        .catch(() => setRosterStudents([]));
      // Tải tên lớp thật + năm học để hiển thị rõ ràng (vd "Lớp 3/2 - Năm học 2026-2027")
      getRoomClassInfo(result.classId)
        .then(setJoinedClassInfo)
        .catch(() => setJoinedClassInfo(null));

      soundManager.playFanfare();
      confetti({
        particleCount: 40,
        spread: 60,
        origin: { y: 0.6 }
      });
      setCurrentView('hub');
    } catch (err: any) {
      soundManager.playTick();
      setJoinError(err.message || 'Lỗi khi tham gia phòng học');
    } finally {
      setIsJoiningClass(false);
    }
  };

  // Open Name Input Modal: kiểm tra trước xem khối này có chủ đề thi nào đang kích hoạt không.
  // Quy tắc (theo C7):
  // - Nếu khối có 1 chủ đề đang bị giáo viên "khóa" (isForced) -> bỏ qua bước chọn,
  //   tự động vào thẳng chủ đề đó, các chủ đề active khác bị ẩn.
  // - Nếu không có chủ đề nào bị khóa -> cho học sinh tự chọn đúng 1 trong các chủ đề
  //   đang active (không gộp pool nhiều chủ đề nữa).
  const handlePrepareQuiz = async () => {
    setIsPreparingExam(true);
    try {
      const allTopics = await listTopics();
      const activeTopicsOfGrade = allTopics.filter(
        (t) => t.grade === selectedGrade && t.isActive
      );

      if (activeTopicsOfGrade.length === 0) {
        alert(`Hiện tại chưa có đề thi trắc nghiệm cho Khối ${selectedGrade}. Thầy cô có thể bật đề trong phần quản trị!`);
        return;
      }

      const forcedTopic = activeTopicsOfGrade.find((t) => t.isForced);
      if (forcedTopic) {
        setPendingTopicIds([forcedTopic.id]);
        soundManager.playStarSound();
        setIsNameModalOpen(true);
        return;
      }

      // Chế độ "mở": hiện danh sách chủ đề active để học sinh tự chọn đúng 1 cái
      setPickableTopics(activeTopicsOfGrade);
      soundManager.playStarSound();
      setIsTopicPickerOpen(true);
    } catch (err: any) {
      alert(err.message || 'Không thể tải đề thi, vui lòng thử lại.');
    } finally {
      setIsPreparingExam(false);
    }
  };

  // Học sinh đã chọn đúng 1 chủ đề trong chế độ "mở" -> tiếp tục sang bước nhập tên
  const handleChooseTopic = (topicId: string) => {
    setPendingTopicIds([topicId]);
    setIsTopicPickerOpen(false);
    soundManager.playStarSound();
    setIsNameModalOpen(true);
  };

  // Start the timed quiz: tạo phiên thi thật trên server (câu hỏi xáo trộn, không lộ đáp án đúng)
  const handleStartExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = isFreeEntry ? freeStudentName.trim() : studentName.trim();
    if (!finalName) return;
    if (!isFreeEntry && rosterStudents.length === 0) {
      alert('Lớp này chưa có danh sách học sinh nên chưa thể làm bài. Em báo Thầy/Cô thêm danh sách lớp trước nhé!');
      return;
    }

    try {
      const { sessionId, questions } = await startExamSession(
        finalName,
        isFreeEntry ? null : joinedClassId,
        isFreeEntry,
        pendingTopicIds,
        isFreeEntry ? freeSchoolName.trim() || undefined : undefined,
        selectedGrade
      );
      setCurrentSessionId(sessionId);
      setActiveQuizList(questions);
    } catch (err: any) {
      alert(err.message || 'Không thể bắt đầu bài thi, vui lòng thử lại.');
      return;
    }
    if (isFreeEntry) setStudentName(finalName);

    setCurrentQIndex(0);
    setStudentAnswers({});
    setTimeRemaining(900);
    setStartTime(Date.now());
    setIsNameModalOpen(false);
    setCurrentView('quiz_active');
    soundManager.playFanfare();
  };

  // Timer countdown during quiz
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (currentView === 'quiz_active' && timeRemaining > 0) {
      timer = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            handleSubmitExam();
            return 0;
          }
          if (prev <= 10) {
            soundManager.playTick();
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [currentView, timeRemaining]);

  // Submit the student's exam: gửi câu trả lời lên server để server tự chấm điểm (không lộ đáp án đúng ở máy học sinh)
  const handleSubmitExam = async () => {
    if (!currentSessionId || isSubmittingExam) return;
    setIsSubmittingExam(true);

    const elapsedSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    const answers = activeQuizList.map((q, idx) => ({
      questionId: q.id,
      selectedOptionIndex: studentAnswers[idx] ?? -1,
    }));

    try {
      const result = await submitExamSession(currentSessionId, answers, elapsedSeconds);

      const now = new Date();
      const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const submission: QuizSubmission = {
        id: currentSessionId,
        studentName: studentName.trim(),
        className: classrooms.find((c) => c.id === joinedClassId)?.name || 'Tự do',
        schoolName: isFreeEntry ? freeSchoolName.trim() || undefined : undefined,
        grade: selectedGrade,
        score: result.score,
        totalQuestions: result.totalQuestions,
        correctAnswers: result.correctCount,
        submittedAt: formattedDate,
        durationSeconds: elapsedSeconds,
      };

      setLatestSubmission(submission);
      setCurrentView('quiz_result');

      if (onRecordSubmission) {
        onRecordSubmission(submission);
      }

      soundManager.playFanfare();
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.5 }
      });
    } catch (err: any) {
      alert(err.message || 'Không thể nộp bài thi, vui lòng thử lại.');
    } finally {
      setIsSubmittingExam(false);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Grade count for display badge

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#eef6ff] via-[#fdf6ff] to-[#fff8ec] text-slate-800 flex flex-col font-sans">
      {/* ======================================================== */}
      {/* TOP HEADER */}
      {/* ======================================================== */}
      <header className="bg-white border-b-2 border-[#bfdbfe] px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-0 z-40 shadow-sm">
        {/* Left: Logo & Slogan */}
        <div className="flex items-center gap-3">
          <div className="anim-wiggle-hover w-11 h-11 rounded-2xl bg-gradient-to-br from-[#38bdf8] to-[#2563eb] text-white flex items-center justify-center shadow-[0_3px_0_0_#1d4ed8]">
            <BookOpen className="w-5.5 h-5.5" />
          </div>
          <div>
            <h1 className="font-extrabold text-[#1d4ed8] text-base sm:text-lg leading-tight flex items-center gap-1.5">
              <span>Kiến thức tin học</span>
              <span>🎈</span>
            </h1>
            <p className="text-xs text-slate-500 font-semibold">
              Kết nối tri thức với cuộc sống
            </p>
          </div>
        </div>

        {/* Right Action buttons */}
        <div className="flex items-center gap-3">
          {currentView !== 'code_entry' && (
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 bg-amber-50 border-2 border-amber-200 px-3 py-1.5 rounded-full font-bold">
              <span>Lớp của:</span>
              <span className="font-extrabold text-slate-800">{teacherUsername}</span>
              <span className="text-amber-300">|</span>
              <button
                onClick={() => {
                  setCurrentView('code_entry');
                  setEnteredCode('');
                }}
                className="text-rose-600 hover:text-rose-700 font-extrabold hover:underline"
              >
                Đổi mã lớp
              </button>
            </div>
          )}

          <button
            onClick={onOpenTeacherLogin}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 border-2 border-[#bfdbfe] text-[#1d4ed8] bg-[#eaf2ff] hover:bg-[#dbeafe] rounded-2xl text-xs sm:text-sm font-extrabold transition-all shadow-[0_2px_0_0_#bfdbfe] active:shadow-none active:translate-y-0.5 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Đăng nhập</span>
          </button>
        </div>
      </header>

      {/* ======================================================== */}
      {/* VIEW 1: LANDING CODE ENTRY */}
      {/* ======================================================== */}
      {currentView === 'code_entry' && (
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6 my-auto">
          <div className="anim-pop w-full max-w-md bg-white rounded-3xl shadow-xl border-2 border-[#bfdbfe] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Candy Gradient Header with Book Icon */}
            <div className="bg-gradient-to-br from-[#38bdf8] to-[#0ea5e9] text-white p-7 text-center relative flex flex-col items-center overflow-hidden">
              <span className="anim-float absolute top-3 left-6 text-xl opacity-70 select-none pointer-events-none" style={{ animationDelay: '0.2s' }}>⭐</span>
              <span className="anim-sparkle absolute top-4 right-8 text-lg opacity-80 select-none pointer-events-none">✨</span>
              <span className="anim-float absolute bottom-4 right-10 text-lg opacity-60 select-none pointer-events-none" style={{ animationDelay: '0.8s' }}>🌈</span>
              <div className="anim-wiggle-hover w-16 h-16 rounded-2xl bg-white/25 backdrop-blur-xs flex items-center justify-center mb-3 shadow-inner">
                <BookOpen className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
                <span>Nhập mã lớp học</span>
                <span>🔑</span>
              </h2>
              <p className="text-xs sm:text-sm text-sky-50 font-semibold mt-1 leading-snug">
                Nhập mã code từ Giáo viên của em để làm bài tập và xem bài giảng
              </p>
            </div>

            {/* White Body Form */}
            <form onSubmit={handleVerifyCode} className="p-6 sm:p-8 space-y-5">
              <div>
                <label className="block text-sm font-extrabold text-slate-800 mb-2">
                  Mã code Giáo viên
                </label>
                <input
                  type="text"
                  value={enteredCode}
                  onChange={(e) => {
                    setEnteredCode(e.target.value.toUpperCase());
                    setCodeError('');
                  }}
                  placeholder="VÍ DỤ: A1B2C3"
                  className="w-full py-3.5 px-6 text-center text-lg sm:text-xl font-mono font-black tracking-widest text-slate-800 placeholder-slate-400 bg-white border-2 border-sky-200 focus:border-sky-500 rounded-full focus:outline-hidden focus:ring-4 focus:ring-sky-100 transition-all uppercase"
                  autoFocus
                />
              </div>

              {codeError && (
                <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-200 text-rose-700 text-xs font-bold text-center animate-in shake">
                  {codeError}
                </div>
              )}

              <button
                type="submit"
                className="relative w-full py-3.5 px-6 bg-gradient-to-r from-[#10b981] to-[#059669] hover:from-[#059669] hover:to-[#047857] text-white rounded-full font-extrabold text-base shadow-[0_4px_0_0_#047857] active:shadow-none active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer overflow-hidden group"
              >
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                <span className="relative">Vào lớp học</span>
                <span className="relative text-lg">🚀</span>
              </button>

              {/* Quick helper for students — chỉ hiện khi có mã phòng thật (vd giáo viên đang xem thử Cổng Học sinh) */}
              {roomCode && (
                <div className="pt-2 text-center">
                  <p className="text-xs text-slate-400 font-medium">
                    Mã phòng học hiện tại của {teacherUsername}:{' '}
                    <button
                      type="button"
                      onClick={() => setEnteredCode(roomCode)}
                      className="font-mono font-extrabold text-sky-600 hover:underline bg-sky-50 px-2 py-0.5 rounded-lg border-2 border-sky-100"
                    >
                      {roomCode}
                    </button>
                  </p>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 1.5: CHỌN ĐÚNG LỚP CỦA MÌNH (sau khi mã phòng chung hợp lệ) */}
      {/* ======================================================== */}
      {currentView === 'pick_class' && (
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6 my-auto">
          <div className="anim-pop w-full max-w-lg bg-white rounded-3xl shadow-xl border-2 border-[#bfdbfe] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-br from-[#38bdf8] to-[#0ea5e9] text-white p-6 text-center">
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight flex items-center justify-center gap-2">
                <span>🏫</span>
                <span>Em học lớp nào?</span>
              </h2>
              <p className="text-xs sm:text-sm text-sky-50 font-semibold mt-1">
                Bấm chọn đúng lớp của em trong danh sách lớp của {teacherUsername}
              </p>
            </div>

            <div className="p-5 sm:p-6 space-y-3">
              {joinError && (
                <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-200 text-rose-700 text-xs font-bold text-center animate-in shake">
                  {joinError}
                </div>
              )}

              {classOptions.length === 0 ? (
                <p className="text-center text-sm text-slate-500 font-semibold py-4">
                  Tài khoản này chưa có lớp học nào.
                </p>
              ) : (
                <div className="max-h-96 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {classOptions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      disabled={isJoiningClass}
                      onClick={() => handleSelectClass(c.id)}
                      className="px-3 py-3 rounded-2xl border-2 border-sky-200 hover:border-sky-500 bg-sky-50 hover:bg-sky-100 text-sky-700 font-extrabold text-sm transition-all disabled:opacity-60 disabled:cursor-wait cursor-pointer"
                    >
                      <div>{c.name}</div>
                      <div className="text-[11px] font-semibold text-sky-500">Khối {c.grade}</div>
                    </button>
                  ))}
                </div>
              )}

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentView('code_entry');
                    setClassOptions([]);
                    setJoinError('');
                  }}
                  className="text-xs text-slate-500 font-bold hover:underline"
                >
                  ← Nhập lại mã khác
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 2: STUDENT HUB & GRADE PICKER */}
      {/* ======================================================== */}
      {currentView === 'hub' && (
        <div className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 space-y-6">
          {/* Mobile switcher for teacher name & change code */}
          <div className="sm:hidden flex items-center justify-between bg-white p-3 rounded-2xl border-2 border-amber-200 text-xs">
            <span className="text-slate-500 font-semibold">
              Lớp: <strong className="text-slate-800">{teacherUsername}</strong>
            </span>
            <button
              onClick={() => setCurrentView('code_entry')}
              className="text-rose-600 font-extrabold hover:underline"
            >
              Đổi mã lớp
            </button>
          </div>

          {/* Grade Selector Container */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-[#bfdbfe] shadow-[0_3px_0_0_rgba(0,0,0,0.05)] space-y-4">
            <h3 className="text-center font-extrabold text-slate-800 text-sm sm:text-base flex items-center justify-center gap-2">
              <span className="text-lg">🎒</span>
              <span>Chọn Khối lớp của em để học và làm bài tập</span>
            </h3>

            {/* 5 Grade Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
              {[
                { grade: 1, label: 'Khối 1', icon: '🎒' },
                { grade: 2, label: 'Khối 2', icon: '✏️' },
                { grade: 3, label: 'Khối 3', icon: '📐' },
                { grade: 4, label: 'Khối 4', icon: '💻' },
                { grade: 5, label: 'Khối 5', icon: '🚀' },
              ].map((item, idx) => {
                const isSelected = selectedGrade === item.grade;
                const color = GRADE_COLORS[idx % GRADE_COLORS.length];
                return (
                  <button
                    key={item.grade}
                    onClick={() => {
                      setSelectedGrade(item.grade);
                      soundManager.playStarSound();
                    }}
                    style={isSelected ? { backgroundColor: color, boxShadow: `0 3px 0 0 ${color}cc` } : undefined}
                    className={`py-3 px-4 rounded-full font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer active:translate-y-0.5 hover:scale-105 ${
                      isSelected
                        ? 'text-white scale-[1.04]'
                        : 'bg-white border-2 border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 hover:shadow-md'
                    }`}
                  >
                    <span className={`text-base transition-transform duration-200 ${isSelected ? 'anim-wiggle-hover' : 'hover:rotate-12'}`}>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Big Hero Card: Luyện tập trực tuyến (Rich blue gradient) */}
          <div className="relative rounded-3xl bg-gradient-to-r from-[#38bdf8] via-[#0ea5e9] to-[#2563eb] text-white p-6 sm:p-10 shadow-[0_6px_0_0_#1d4ed8] border-2 border-white/40 overflow-hidden space-y-6">
            <span className="anim-float absolute top-4 left-10 text-2xl opacity-50 select-none pointer-events-none" style={{ animationDelay: '0.3s' }}>⭐</span>
            <span className="anim-sparkle absolute top-6 right-14 text-xl opacity-70 select-none pointer-events-none">✨</span>
            <span className="anim-float absolute bottom-6 right-6 text-2xl opacity-40 select-none pointer-events-none" style={{ animationDelay: '1s' }}>🎈</span>
            {/* Top pill badge */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/25 backdrop-blur-md text-white text-xs font-extrabold tracking-wide uppercase">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>LUYỆN TẬP TRỰC TUYẾN</span>
            </div>

            {/* Headline & Description */}
            <div className="space-y-1.5">
              <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
                Bài tập Kiến thức tin học 🎉
              </h2>
              <p className="text-sky-50 text-sm sm:text-base font-bold">
                Học vui – Luyện tập dễ – Kiểm tra ngay!
              </p>
            </div>

            {/* Metadata Tags */}
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <div className="px-3 py-1.5 rounded-full bg-white/25 backdrop-blur-xs flex items-center gap-1.5 text-white">
                <span>📚</span>
                <span>Môn: Tin học</span>
              </div>
              <div className="px-3 py-1.5 rounded-full bg-white/25 backdrop-blur-xs flex items-center gap-1.5 text-white">
                <span>🎓</span>
                <span>Lớp: {selectedGrade}</span>
              </div>
              <div className="px-3 py-1.5 rounded-full bg-white/25 backdrop-blur-xs flex items-center gap-1.5 text-white">
                <span>📖</span>
                <span>Sách: Kết nối tri thức</span>
              </div>
              <div className="px-3 py-1.5 rounded-full bg-white/25 backdrop-blur-xs flex items-center gap-1.5 text-white">
                <span>📝</span>
                <span>Số câu: tối đa 10 câu</span>
              </div>
              <div className="px-3 py-1.5 rounded-full bg-white/25 backdrop-blur-xs flex items-center gap-1.5 text-white">
                <span>⏱️</span>
                <span>Thời gian: 15 phút</span>
              </div>
            </div>

            {/* Start Quiz button (Vibrant Orange) */}
            <div className="pt-2">
              <button
                onClick={handlePrepareQuiz}
                disabled={isPreparingExam}
                className="relative px-6 sm:px-8 py-3.5 bg-gradient-to-r from-[#f97316] to-[#ea580c] hover:from-[#ea580c] hover:to-[#c2410c] text-white rounded-full font-extrabold text-sm sm:text-base shadow-[0_4px_0_0_#9a3412] active:shadow-none active:translate-y-1 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 overflow-hidden group"
              >
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                <Brain className="relative w-5 h-5" />
                <span className="relative">{isPreparingExam ? 'Đang tải đề...' : 'Bắt đầu làm bài'}</span>
              </button>
            </div>
          </div>

          {/* Fun colorful cards: Hoc lieu so & Giai tri - giong "Vui Hoc Tin Hoc" */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div
              onClick={() => setIsResourcesListOpen(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setIsResourcesListOpen(true);
              }}
              className={`anim-pop group relative ${THEME.purple.bg} rounded-3xl p-5 border-2 ${THEME.purple.border} ${THEME.purple.hoverBorder} shadow-[0_4px_0_0_rgba(0,0,0,0.06)] hover:shadow-[0_8px_16px_-4px_rgba(0,0,0,0.18)] hover:-translate-y-1.5 hover:scale-[1.02] transition-all duration-200 cursor-pointer overflow-hidden`}
            >
              <span className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/30 blur-sm pointer-events-none transition-transform duration-300 group-hover:scale-125" />
              <span className="anim-float absolute top-3 right-3 text-base opacity-50 group-hover:opacity-90 transition-opacity select-none pointer-events-none" style={{ animationDelay: '0.1s' }}>📚</span>
              <span className="anim-sparkle absolute bottom-16 left-4 text-sm opacity-0 group-hover:opacity-80 transition-opacity select-none pointer-events-none">🌈</span>
              <div className="relative flex items-start justify-between">
                <div className="w-14 h-14 rounded-2xl bg-slate-900 flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                  <Video className="w-6 h-6 text-white" />
                </div>
                <span className="text-4xl leading-none transition-transform duration-300 group-hover:scale-125 group-hover:rotate-12">🎬</span>
              </div>
              <h3 className={`relative text-lg font-extrabold ${THEME.purple.title} mt-4`}>Học liệu số</h3>
              <p className="relative text-xs text-slate-600 mt-1.5 font-medium">
                Video bài giảng và trang web học tập thú vị cho Khối {selectedGrade}
              </p>
              <button
                className={`relative mt-5 w-full py-2.5 rounded-xl text-white text-xs font-extrabold uppercase tracking-wide ${THEME.purple.button} shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all flex items-center justify-center gap-1.5 overflow-hidden`}
              >
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                <span className="relative">Khám phá ngay</span>
                <ArrowRight className="relative w-3.5 h-3.5 transition-transform group-hover:translate-x-1.5" />
              </button>
            </div>

            <div
              onClick={() => setIsGameModalOpen(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setIsGameModalOpen(true);
              }}
              className={`anim-pop group relative ${THEME.orange.bg} rounded-3xl p-5 border-2 ${THEME.orange.border} ${THEME.orange.hoverBorder} shadow-[0_4px_0_0_rgba(0,0,0,0.06)] hover:shadow-[0_8px_16px_-4px_rgba(0,0,0,0.18)] hover:-translate-y-1.5 hover:scale-[1.02] transition-all duration-200 cursor-pointer overflow-hidden`}
              style={{ animationDelay: '80ms' }}
            >
              <span className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/30 blur-sm pointer-events-none transition-transform duration-300 group-hover:scale-125" />
              <span className="anim-float absolute top-3 right-3 text-base opacity-50 group-hover:opacity-90 transition-opacity select-none pointer-events-none" style={{ animationDelay: '0.3s' }}>🎲</span>
              <span className="anim-sparkle absolute bottom-16 left-4 text-sm opacity-0 group-hover:opacity-80 transition-opacity select-none pointer-events-none">🏆</span>
              <div className="relative flex items-start justify-between">
                <div className="w-14 h-14 rounded-2xl bg-slate-900 flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                  <Gamepad2 className="w-6 h-6 text-white" />
                </div>
                <span className="text-4xl leading-none transition-transform duration-300 group-hover:scale-125 group-hover:rotate-12">🎮</span>
              </div>
              <h3 className={`relative text-lg font-extrabold ${THEME.orange.title} mt-4`}>Giải trí</h3>
              <p className="relative text-xs text-slate-600 mt-1.5 font-medium">
                Trò chơi vui nhộn để thư giãn sau giờ học căng thẳng
              </p>
              <button
                className={`relative mt-5 w-full py-2.5 rounded-xl text-white text-xs font-extrabold uppercase tracking-wide ${THEME.orange.button} shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all flex items-center justify-center gap-1.5 overflow-hidden`}
              >
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                <span className="relative">Chơi ngay</span>
                <ArrowRight className="relative w-3.5 h-3.5 transition-transform group-hover:translate-x-1.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CHỌN CHỦ ĐỀ THI (chế độ "mở" - không có chủ đề bị khóa) */}
      {/* ======================================================== */}
      {isTopicPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="relative bg-white rounded-3xl shadow-2xl border-2 border-[#bfdbfe] w-full max-w-md overflow-hidden">
            <span className="anim-float absolute top-3 right-12 text-lg opacity-50 select-none pointer-events-none">✨</span>
            <span className="anim-sparkle absolute bottom-3 left-4 text-base opacity-30 select-none pointer-events-none">🌈</span>
            <div className="relative p-6 bg-gradient-to-r from-[#7c3aed] via-[#6366f1] to-[#1d4ed8] border-b-2 border-[#bfdbfe] flex items-center justify-between overflow-hidden">
              <span className="anim-float absolute -top-2 right-20 text-2xl opacity-20 select-none pointer-events-none">⭐</span>
              <div className="relative flex items-center gap-3">
                <div className="anim-wiggle-hover w-11 h-11 rounded-2xl bg-white/20 border-2 border-white/40 text-white flex items-center justify-center text-xl shadow-[0_2px_0_0_rgba(0,0,0,0.15)]">
                  🧠
                </div>
                <div>
                  <h3 className="font-black text-white text-base flex items-center gap-1.5">
                    <span>Chọn chủ đề thi</span>
                    <span className="anim-sparkle inline-block">🎉</span>
                  </h3>
                  <p className="text-xs text-white/80 font-bold">
                    Khối {selectedGrade} - Chọn đúng 1 chủ đề để bắt đầu làm bài
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsTopicPickerOpen(false)}
                className="relative p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-3 max-h-[60vh] overflow-y-auto">
              {pickableTopics.map((topic, idx) => {
                const theme = TOPIC_PICKER_THEMES[idx % TOPIC_PICKER_THEMES.length];
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => handleChooseTopic(topic.id)}
                    className={`group relative w-full text-left p-4 rounded-2xl border-2 ${theme.border} ${theme.bg} hover:scale-[1.02] hover:shadow-[0_3px_0_0_rgba(0,0,0,0.1)] transition-all duration-200 flex items-center justify-between gap-3 cursor-pointer overflow-hidden`}
                  >
                    <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12 pointer-events-none" />
                    <div className="relative flex items-center gap-3 min-w-0">
                      <span className="group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-200 text-2xl shrink-0">{theme.icon}</span>
                      <div className="min-w-0">
                        <h4 className={`font-extrabold text-sm truncate ${theme.text}`}>{topic.name}</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5 font-bold">{topic.questionCount} câu hỏi</p>
                      </div>
                    </div>
                    <ArrowRight className={`relative w-4 h-4 shrink-0 group-hover:translate-x-1 transition-transform duration-200 ${theme.text}`} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: NHẬP TÊN & CHỌN LỚP TRƯỚC KHI BẮT ĐẦU */}
      {/* ======================================================== */}
      {isNameModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border-2 border-[#bfdbfe] w-full max-w-md overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 bg-gradient-to-r from-[#eaf2ff] to-[#dbeafe] border-b-2 border-[#bfdbfe] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white flex items-center justify-center font-bold shadow-[0_2px_0_0_#0369a1]">
                  📝
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-800 text-base">
                    Thông tin học sinh làm bài
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold">
                    Bài thi trắc nghiệm Tin học - Khối {selectedGrade}
                  </p>
                  {joinedClassInfo && !isFreeEntry && (
                    <p className="text-[11px] text-sky-700 font-bold mt-0.5">
                      🏫 Lớp {joinedClassInfo.name}
                      {joinedClassInfo.schoolYearName ? ` · Năm học ${joinedClassInfo.schoolYearName}` : ''}
                    </p>
                  )}
                </div>
              </div>
              <button
                onClick={() => setIsNameModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleStartExam} className="p-6 space-y-4">
              {/* Chuyển đổi: học sinh trong lớp <-> thí sinh tự do */}
              <div className="flex items-center bg-slate-100 p-1 rounded-2xl text-xs font-extrabold">
                <button
                  type="button"
                  onClick={() => setIsFreeEntry(false)}
                  className={`flex-1 py-1.5 rounded-xl transition-all cursor-pointer ${
                    !isFreeEntry ? 'bg-white text-sky-700 shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  Học sinh trong lớp
                </button>
                <button
                  type="button"
                  onClick={() => setIsFreeEntry(true)}
                  className={`flex-1 py-1.5 rounded-xl transition-all cursor-pointer ${
                    isFreeEntry ? 'bg-white text-sky-700 shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  Thí sinh tự do
                </button>
              </div>

              {isFreeEntry ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                      Họ và tên của em <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={freeStudentName}
                      onChange={(e) => setFreeStudentName(e.target.value)}
                      placeholder="Nhập họ và tên của em"
                      className="w-full px-4 py-2.5 text-sm border-2 border-slate-200 rounded-2xl focus:outline-hidden focus:ring-2 focus:ring-sky-500 bg-white"
                      required
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                      Trường của em
                    </label>
                    <input
                      type="text"
                      value={freeSchoolName}
                      onChange={(e) => setFreeSchoolName(e.target.value)}
                      placeholder="Nhập tên trường của em"
                      className="w-full px-4 py-2.5 text-sm border-2 border-slate-200 rounded-2xl focus:outline-hidden focus:ring-2 focus:ring-sky-500 bg-white"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    Em là bạn nào trong lớp? <span className="text-rose-500">*</span>
                  </label>
                  {rosterStudents.length > 0 ? (
                    <div className="relative">
                      <GraduationCap className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <select
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 text-sm border-2 border-slate-200 rounded-2xl focus:outline-hidden focus:ring-2 focus:ring-sky-500 bg-white appearance-none"
                        required
                        autoFocus
                      >
                        <option value="">-- Chọn tên của em --</option>
                        {rosterStudents.map((s) => (
                          <option key={s.id} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="p-3 bg-rose-50 rounded-2xl border-2 border-rose-200 text-rose-700 text-xs flex items-start gap-2 font-semibold">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                      <p>
                        Lớp này chưa có danh sách học sinh nên chưa thể làm bài. Em báo Thầy/Cô thêm danh sách lớp trước nhé, hoặc chọn "Thí sinh tự do" ở trên!
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="p-3 bg-amber-50 rounded-2xl border-2 border-amber-200 text-amber-800 text-xs flex items-start gap-2 font-semibold">
                <Sparkles className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                <p>
                  Bài thi có <strong>15 phút</strong> làm bài. Điểm số của em sẽ tự động được gửi về bảng điểm của Thầy Cô!
                </p>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsNameModalOpen(false)}
                  className="flex-1 py-2.5 text-xs font-extrabold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-2xl transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isFreeEntry ? !freeStudentName.trim() : !studentName.trim() || rosterStudents.length === 0}
                  className="relative flex-1 py-2.5 bg-gradient-to-r from-[#f97316] to-[#ea580c] hover:from-[#ea580c] hover:to-[#c2410c] disabled:opacity-40 text-white text-xs font-extrabold rounded-2xl shadow-[0_3px_0_0_#9a3412] active:shadow-none active:translate-y-0.5 transition-all flex items-center justify-center gap-1.5 cursor-pointer overflow-hidden group"
                >
                  <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                  <span className="relative">Vào thi ngay</span>
                  <ArrowRight className="relative w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 3: ACTIVE QUIZ EXAM SCREEN */}
      {/* ======================================================== */}
      {currentView === 'quiz_active' && activeQuizList.length > 0 && (
        <div className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-4">
          {/* Top Bar with Timer & Progress */}
          <div className="bg-white p-4 rounded-2xl border-2 border-[#bfdbfe] shadow-2xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center font-extrabold text-xs">
                K{selectedGrade}
              </div>
              <div>
                <p className="text-xs text-slate-400 font-semibold">Học sinh:</p>
                <p className="font-extrabold text-xs text-slate-800">{studentName}</p>
              </div>
            </div>

            {/* Timer countdown */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono font-extrabold ${
                timeRemaining <= 60
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'bg-slate-900 text-emerald-400'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTime(timeRemaining)}</span>
            </div>

            <button
              onClick={() => {
                if (confirm('Em có chắc chắn muốn nộp bài thi ngay bây giờ không?')) {
                  handleSubmitExam();
                }
              }}
              disabled={isSubmittingExam}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl shadow-[0_2px_0_0_#047857] active:shadow-none active:translate-y-0.5 cursor-pointer transition-all disabled:opacity-50"
            >
              {isSubmittingExam ? 'Đang nộp...' : 'Nộp bài thi'}
            </button>
          </div>

          {/* Question Card */}
          {activeQuizList[currentQIndex] && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#bfdbfe] shadow-sm space-y-6">
              <div className="flex items-center justify-between text-xs text-slate-400 border-b-2 border-slate-100 pb-3">
                <span className="font-extrabold text-sky-600 bg-sky-50 px-2.5 py-1 rounded-full">
                  Câu hỏi {currentQIndex + 1} / {activeQuizList.length}
                </span>
              </div>

              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-relaxed">
                {activeQuizList[currentQIndex].content}
              </h3>

              {activeQuizList[currentQIndex].imageUrl && (
                <div className="rounded-2xl overflow-hidden border-2 border-slate-200 max-h-72 flex items-center justify-center bg-slate-50">
                  <img
                    src={activeQuizList[currentQIndex].imageUrl}
                    alt="Hình minh họa câu hỏi"
                    className="w-full h-full object-contain max-h-72"
                  />
                </div>
              )}

              {/* Options */}
              <div className="space-y-3">
                {activeQuizList[currentQIndex].options.map((option, optIdx) => {
                  const letter = String.fromCharCode(65 + optIdx);
                  const isSelected = studentAnswers[currentQIndex] === optIdx;

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => {
                        setStudentAnswers((prev) => ({
                          ...prev,
                          [currentQIndex]: optIdx,
                        }));
                        soundManager.playTick();
                      }}
                      className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-center gap-3.5 cursor-pointer ${
                        isSelected
                          ? 'border-sky-500 bg-sky-50/80 text-sky-950 font-bold ring-2 ring-sky-200'
                          : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-xl font-extrabold text-xs flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-sky-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {letter}
                      </div>
                      <span className="text-sm leading-snug">{option}</span>
                    </button>
                  );
                })}
              </div>

              {/* Navigation buttons */}
              <div className="flex items-center justify-between pt-4 border-t-2 border-slate-100">
                <button
                  type="button"
                  onClick={() => setCurrentQIndex((prev) => Math.max(0, prev - 1))}
                  disabled={currentQIndex === 0}
                  className="px-4 py-2 rounded-xl text-xs font-extrabold text-slate-600 hover:bg-slate-100 disabled:opacity-30 transition-colors flex items-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Câu trước</span>
                </button>

                {/* Question index quick jump dots */}
                <div className="flex items-center gap-1.5">
                  {activeQuizList.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentQIndex(idx)}
                      className={`w-7 h-7 rounded-lg text-xs font-extrabold transition-all ${
                        currentQIndex === idx
                          ? 'bg-sky-600 text-white ring-2 ring-sky-300'
                          : studentAnswers[idx] !== undefined
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>

                {currentQIndex < activeQuizList.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentQIndex((prev) => Math.min(activeQuizList.length - 1, prev + 1))}
                    className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 shadow-[0_2px_0_0_#0369a1] active:shadow-none active:translate-y-0.5"
                  >
                    <span>Câu sau</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmitExam}
                    disabled={isSubmittingExam}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold transition-all shadow-[0_2px_0_0_#047857] active:shadow-none active:translate-y-0.5 disabled:opacity-50"
                  >
                    {isSubmittingExam ? 'Đang nộp...' : 'Nộp bài'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 4: QUIZ RESULT SCREEN */}
      {/* ======================================================== */}
      {currentView === 'quiz_result' && latestSubmission && (
        <div className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-amber-200 shadow-xl text-center space-y-6 animate-in zoom-in-95 duration-200">
            {/* Trophy Icon */}
            <div className="anim-pop anim-float inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-amber-100 to-amber-50 text-amber-500 border-2 border-amber-200 shadow-lg mx-auto">
              <Trophy className="w-10 h-10" />
            </div>

            <div>
              <span className="text-xs uppercase font-extrabold tracking-wider text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
                🎉 Đã nộp bài thành công
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
                Chúc mừng em {latestSubmission.studentName}!
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 font-semibold">
                Lớp {latestSubmission.className || 'Tự do'} · Môn Tin học Khối {latestSubmission.grade}
              </p>
            </div>

            {/* Score Showcase */}
            <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 rounded-2xl border-2 border-slate-200/80">
              <div className="p-3 bg-white rounded-2xl shadow-2xs border-2 border-sky-100">
                <p className="text-[11px] text-slate-400 font-bold">Điểm số</p>
                <p className="text-2xl sm:text-3xl font-black text-sky-600">
                  {latestSubmission.score}
                  <span className="text-xs text-slate-400 font-normal"> / 10</span>
                </p>
              </div>

              <div className="p-3 bg-white rounded-2xl shadow-2xs border-2 border-emerald-100">
                <p className="text-[11px] text-slate-400 font-bold">Số câu đúng</p>
                <p className="text-2xl sm:text-3xl font-black text-emerald-600">
                  {latestSubmission.correctAnswers}
                  <span className="text-xs text-slate-400 font-normal"> / {latestSubmission.totalQuestions}</span>
                </p>
              </div>

              <div className="p-3 bg-white rounded-2xl shadow-2xs border-2 border-indigo-100">
                <p className="text-[11px] text-slate-400 font-bold">Thời gian làm</p>
                <p className="text-xl sm:text-2xl font-black text-indigo-600 mt-1">
                  {formatTime(latestSubmission.durationSeconds)}
                </p>
              </div>
            </div>

            {/* Classification banner */}
            <div
              className={`p-4 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 border-2 ${
                latestSubmission.score >= 9
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : latestSubmission.score >= 5
                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <Award className="w-5 h-5 shrink-0" />
              <span>
                {latestSubmission.score >= 9
                  ? 'Xếp loại: Hoàn thành Tốt (T) - Em học rất xuất sắc!'
                  : latestSubmission.score >= 5
                  ? 'Xếp loại: Hoàn thành (H) - Em làm bài rất tốt!'
                  : 'Xếp loại: Cần cố gắng hơn (C) - Em hãy ôn tập thêm nhé!'}
              </span>
            </div>

            {/* Lưu ý: không hiện lại đáp án đúng từng câu ở đây để tránh lộ đề cho bạn làm sau */}
            {(
              <div className="text-left pt-2">
                <div className="p-3 bg-slate-50 rounded-2xl border-2 border-slate-200 text-xs text-slate-500 text-center font-semibold">
                  Đáp án chi tiết sẽ được Thầy Cô công bố trên lớp để tránh lộ đề cho các bạn làm sau nhé!
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => {
                  setCurrentView('hub');
                }}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold rounded-2xl transition-colors cursor-pointer"
              >
                Về trang chủ học sinh
              </button>
              <button
                onClick={handlePrepareQuiz}
                className="relative flex-1 py-3 bg-gradient-to-r from-[#f97316] to-[#ea580c] hover:from-[#ea580c] hover:to-[#c2410c] text-white text-xs font-extrabold rounded-2xl shadow-[0_3px_0_0_#9a3412] active:shadow-none active:translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer overflow-hidden group"
              >
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                <RotateCcw className="relative w-4 h-4" />
                <span className="relative">Luyện tập lại bài này</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: HỌC LIỆU SỐ DÀNH CHO HỌC SINH */}
      {/* ======================================================== */}
      {isResourcesListOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl border-2 border-[#ddd6fe] w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b-2 border-[#ddd6fe] flex items-center justify-between bg-[#f5f0ff]">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-[#6d28d9]" />
                <h3 className="font-extrabold text-slate-800 text-base">
                  🎬 Kho Học liệu số Tin học - Khối {selectedGrade}
                </h3>
              </div>
              <button
                onClick={() => setIsResourcesListOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {activeVideosList.length === 0 && activeLinksList.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs font-semibold">
                  Chưa có học liệu nào cho Khối {selectedGrade}. Thầy cô sẽ tải lên sớm!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeVideosList.map((res) => (
                    <div
                      key={res.id}
                      className="bg-white rounded-2xl border-2 border-[#ddd6fe] overflow-hidden shadow-2xs hover:shadow-md hover:border-[#a78bfa] transition-all flex flex-col justify-between"
                    >
                      <div
                        onClick={() => setActiveResourceModal(res)}
                        className="relative aspect-video w-full bg-slate-900 overflow-hidden cursor-pointer"
                      >
                        <img
                          src={res.thumbnailUrl || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&auto=format&fit=crop&q=80'}
                          alt={res.title}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300 opacity-90"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                          <div className="w-11 h-11 rounded-full bg-white/90 text-[#6d28d9] flex items-center justify-center shadow-lg">
                            <Play className="w-4.5 h-4.5 fill-[#6d28d9] ml-0.5" />
                          </div>
                        </div>
                      </div>
                      <div className="p-3.5 space-y-2">
                        <h4 className="font-extrabold text-slate-800 text-xs line-clamp-1">{res.title}</h4>
                        {res.description && (
                          <p className="text-[11px] text-slate-500 line-clamp-2">{res.description}</p>
                        )}
                        <button
                          onClick={() => setActiveResourceModal(res)}
                          className="w-full px-3 py-1.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-[0_2px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>Xem bài giảng</span>
                        </button>
                      </div>
                    </div>
                  ))}

                  {activeLinksList.map((link) => (
                    <div
                      key={link.id}
                      className="bg-white rounded-2xl border-2 border-[#ddd6fe] overflow-hidden shadow-2xs hover:shadow-md hover:border-[#a78bfa] transition-all flex flex-col justify-between"
                    >
                      <a href={link.url} target="_blank" rel="noopener noreferrer">
                        <div className="relative aspect-video w-full bg-[#f5f0ff] overflow-hidden cursor-pointer flex items-center justify-center">
                          {link.thumbnailUrl ? (
                            <img
                              src={link.thumbnailUrl}
                              alt={link.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <ExternalLink className="w-12 h-12 text-[#c4b5fd]" />
                          )}
                        </div>
                      </a>
                      <div className="p-3.5 space-y-2">
                        <h4 className="font-extrabold text-slate-800 text-xs line-clamp-1">{link.title}</h4>
                        {link.description && (
                          <p className="text-[11px] text-slate-500 line-clamp-2">{link.description}</p>
                        )}
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full px-3 py-1.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-[0_2px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Mở link</span>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Video Player Modal */}
      {activeResourceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl border-2 border-[#ddd6fe] w-full max-w-2xl overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="font-extrabold text-sm truncate">{activeResourceModal.title}</h4>
                {activeResourceModal.description && (
                  <p className="text-[11px] text-slate-300 line-clamp-2 mt-0.5">{activeResourceModal.description}</p>
                )}
              </div>
              <button
                onClick={() => setActiveResourceModal(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black aspect-video flex items-center justify-center text-white">
              {(() => {
                const ytMatch = activeResourceModal.url.match(
                  /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([\w-]{6,})/
                );
                if (ytMatch) {
                  return (
                    <iframe
                      className="w-full h-full"
                      src={`https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1`}
                      title={activeResourceModal.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  );
                }
                if (activeResourceModal.url) {
                  return (
                    <video src={activeResourceModal.url} controls autoPlay className="w-full h-full object-contain" />
                  );
                }
                return (
                  <div className="text-center space-y-2 p-6">
                    <Play className="w-12 h-12 text-sky-400 mx-auto" />
                    <p className="text-xs text-slate-300">Chưa có đường dẫn video cho bài giảng này</p>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Mini Game Modal */}
      {isGameModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl border-2 border-[#fde68a] w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b-2 border-[#fde68a] flex items-center justify-between bg-[#fff7e8]">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold">
                  🎮
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-800 text-base">Góc Giải Trí Tin Học</h3>
                  <p className="text-[11px] text-slate-500 font-semibold">
                    Trò chơi luyện gõ 10 ngón phím và thử thách trí tuệ máy tính vui nhộn
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsGameModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {activeGamesList.length === 0 ? (
                <div className="text-center py-8 space-y-3">
                  <div className="w-14 h-14 rounded-full bg-[#fff7e8] text-[#d97706] flex items-center justify-center mx-auto text-2xl">
                    🕹️
                  </div>
                  <p className="text-slate-500 text-xs font-semibold">
                    Hiện chưa có trò chơi nào được kích hoạt. Hãy đón chờ thầy cô mở game nhé!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeGamesList.map((game) => (
                    <div
                      key={game.id}
                      className="bg-white rounded-2xl border-2 border-[#fde68a] overflow-hidden shadow-2xs hover:shadow-md hover:border-[#fbbf24] transition-all flex flex-col justify-between"
                    >
                      <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
                        <img
                          src={
                            game.thumbnailUrl ||
                            'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=600&auto=format&fit=crop&q=80'
                          }
                          alt={game.title}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300 opacity-90"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="p-3.5 space-y-2">
                        <h4 className="font-extrabold text-slate-800 text-xs line-clamp-1">{game.title}</h4>
                        {game.description && (
                          <p className="text-[11px] text-slate-500 line-clamp-2">{game.description}</p>
                        )}
                        <button
                          onClick={() => {
                            if (!game.url) {
                              alert('Liên kết trò chơi không hợp lệ hoặc đã bị gỡ.');
                              return;
                            }
                            try {
                              const validUrl = new URL(game.url);
                              window.open(validUrl.toString(), '_blank', 'noopener,noreferrer');
                            } catch {
                              alert('Không thể mở trò chơi: Địa chỉ web không hợp lệ.');
                            }
                          }}
                          className="w-full py-2 bg-[#d97706] hover:bg-[#b45309] text-white rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_2px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Chơi trò chơi</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 bg-[#fff7e8] border-t-2 border-[#fde68a] flex items-center justify-end">
              <button
                onClick={() => setIsGameModalOpen(false)}
                className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-extrabold transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
