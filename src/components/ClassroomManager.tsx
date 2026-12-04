import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  Calendar,
  Users,
  GraduationCap,
  BookOpen,
  Plus,
  Trash2,
  Edit,
  Download,
  Upload,
  FileSpreadsheet,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowLeft,
  ChevronDown,
  UserPlus,
  Save,
  Check,
  Shuffle,
  Sparkles,
  ShieldAlert,
  ClipboardList,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Student, UserAccount } from '../types';
import { listMyClasses, createClass, updateClass, deleteClass } from '../services/classesService';
import { listStudentsByClass, upsertStudents, updateStudent, deleteStudent } from '../services/studentsService';
import { listSchoolYears, createSchoolYear, deleteSchoolYear } from '../services/schoolYearsService';
import { listSchools } from '../services/schoolsService';
import { School } from '../types';
import {
  getWeekAttendance,
  saveWeekAttendance,
  deleteWeekAttendance,
  getWeekEvaluations,
  saveWeekEvaluation,
  deleteWeekEvaluation,
} from '../services/attendanceService';
import { getClassScores, saveBulkScores } from '../services/scoresService';
import { getClassWeekDates, saveClassWeekDates } from '../services/weekDatesService';
import { getMyTimetable, saveMyTimetable, deleteMyTimetable } from '../services/timetableService';
import { registerUnsavedGuard } from '../utils/unsavedGuard';
import { getClassWeeklyNote, saveClassWeeklyNote, deleteClassWeeklyNote } from '../services/classWeeklyNoteService';
import { RandomPickerModal } from './RandomPickerModal';

export interface ClassItem {
  id: string;
  year: string;
  name: string;
  grade: string;
  bg?: string;
  createdBy?: string;
  createdByName?: string;
  totalStudents?: number;
}

export interface StudentRecord {
  id: string;
  classId: string;
  code: string;
  name: string;
  dob?: string;
  gender?: string;
  note?: string;
  attendance?: 'present' | 'absent' | 'late';
  stars?: number;
  speeches?: number;
  orderIndex?: number;
}

export interface WeekDateRecord {
  start: string;
  end: string;
}

export interface EvalRecord {
  status: 'Có mặt' | 'Vắng' | 'Để trống';
  rank: 'Tốt' | 'Khá' | 'Trung bình' | 'Yếu' | '';
  note: string;
}

export interface GradeRecord {
  lt: string;
  th: string;
  total: string;
  rank: string;
}

// Màu nhận diện riêng cho từng khối lớp (1-5) để các thẻ lớp dễ phân biệt - "x2": nen gradient
// dam hon, vien mong hon, them icon trang tri phu (deco) cho moi khoi.
const GRADE_ACCENT_COLORS: Record<number, {
  cardBg: string;
  border: string;
  badgeBg: string;
  badgeText: string;
  iconText: string;
  button: string;
  buttonHover: string;
  emoji: string;
  deco: string[];
}> = {
  1: { cardBg: 'bg-gradient-to-br from-sky-100 via-sky-50 to-blue-100', border: 'border-sky-400', badgeBg: 'bg-gradient-to-br from-sky-400 to-sky-600', badgeText: 'text-white', iconText: 'text-sky-600', button: 'bg-gradient-to-r from-sky-400 to-sky-600', buttonHover: 'hover:from-sky-500 hover:to-sky-700', emoji: '🐣', deco: ['✏️', '⭐'] },
  2: { cardBg: 'bg-gradient-to-br from-emerald-100 via-emerald-50 to-green-100', border: 'border-emerald-400', badgeBg: 'bg-gradient-to-br from-emerald-400 to-emerald-600', badgeText: 'text-white', iconText: 'text-emerald-600', button: 'bg-gradient-to-r from-emerald-400 to-emerald-600', buttonHover: 'hover:from-emerald-500 hover:to-emerald-700', emoji: '🌱', deco: ['🍀', '🌼'] },
  3: { cardBg: 'bg-gradient-to-br from-amber-100 via-amber-50 to-yellow-100', border: 'border-amber-400', badgeBg: 'bg-gradient-to-br from-amber-400 to-amber-600', badgeText: 'text-white', iconText: 'text-amber-600', button: 'bg-gradient-to-r from-amber-400 to-amber-600', buttonHover: 'hover:from-amber-500 hover:to-amber-700', emoji: '🌟', deco: ['☀️', '🎈'] },
  4: { cardBg: 'bg-gradient-to-br from-violet-100 via-violet-50 to-purple-100', border: 'border-violet-400', badgeBg: 'bg-gradient-to-br from-violet-400 to-violet-600', badgeText: 'text-white', iconText: 'text-violet-600', button: 'bg-gradient-to-r from-violet-400 to-violet-600', buttonHover: 'hover:from-violet-500 hover:to-violet-700', emoji: '🚀', deco: ['🪐', '✨'] },
  5: { cardBg: 'bg-gradient-to-br from-rose-100 via-rose-50 to-pink-100', border: 'border-rose-400', badgeBg: 'bg-gradient-to-br from-rose-400 to-rose-600', badgeText: 'text-white', iconText: 'text-rose-600', button: 'bg-gradient-to-r from-rose-400 to-rose-600', buttonHover: 'hover:from-rose-500 hover:to-rose-700', emoji: '🏆', deco: ['🎉', '🥇'] },
};

function getGradeAccentColor(gradeLabel: string) {
  const match = gradeLabel.match(/(\d+)/);
  const gradeNum = match ? parseInt(match[1], 10) : 0;
  return GRADE_ACCENT_COLORS[gradeNum] || GRADE_ACCENT_COLORS[1];
}

interface ClassroomManagerProps {
  onBackToHome?: () => void;
  onOpenRandomPicker?: () => void;
  isAdmin?: boolean;
  currentUser?: UserAccount;
  selectedClassIdExternal?: string;
  onSelectClassExternal?: (id: string) => void;
  selectedYearExternal?: string;
  onSelectYearExternal?: (year: string) => void;
  targetSubTab?: 'week' | 'student' | 'grade';
  actionTrigger?: {
    action: 'edit_class' | 'delete_class' | 'delete_year';
    classId?: string;
    year?: string;
    timestamp: number;
  } | null;
}

export const ClassroomManager: React.FC<ClassroomManagerProps> = ({
  onBackToHome,
  onOpenRandomPicker,
  isAdmin = true,
  currentUser,
  selectedClassIdExternal,
  onSelectClassExternal,
  selectedYearExternal,
  onSelectYearExternal,
  targetSubTab = 'week',
  actionTrigger,
}) => {
  // Quyền quản lý: Quản trị viên HOẶC Giáo viên đều có đầy đủ chức năng quản lý lớp học, học sinh, điểm số, TKB
  const isRealAdmin = Boolean(isAdmin || currentUser?.role === 'admin');
  const canManage = Boolean(isRealAdmin || currentUser?.role === 'teacher');
  // Năm học: lấy thật từ bảng school_years trên server (không gán cứng nữa)
  const [yearsData, setYearsData] = useState<string[]>([]);
  const [yearNameToId, setYearNameToId] = useState<Record<string, string>>({});
  const [currentYear, setCurrentYear] = useState<string>('');

  // Đồng bộ 2 chiều với năm học đang chọn ở Sidebar (App.tsx), tránh tình trạng Sidebar
  // hiện 1 năm còn khu vực "Năm học hiện tại" ở đây hiện năm khác do 2 state tách biệt.
  useEffect(() => {
    if (selectedYearExternal && selectedYearExternal !== currentYear) {
      setCurrentYear(selectedYearExternal);
    }
  }, [selectedYearExternal]);

  useEffect(() => {
    if (currentYear && onSelectYearExternal) {
      onSelectYearExternal(currentYear);
    }
  }, [currentYear]);

  const fetchSchoolYears = async (preferYear?: string) => {
    try {
      const years = await listSchoolYears();
      if (years.length === 0) {
        setYearsData([]);
        setYearNameToId({});
        return;
      }
      const nameToId: Record<string, string> = {};
      years.forEach((y) => {
        nameToId[y.name] = y.id;
      });
      setYearNameToId(nameToId);
      setYearsData(years.map((y) => y.name));
      setCurrentYear((prev) => {
        if (preferYear && nameToId[preferYear]) return preferYear;
        if (prev && nameToId[prev]) return prev;
        const active = years.find((y) => y.isActive);
        if (active) return active.name;
        // Khong co nam hoc nao duoc danh dau is_active=true (chua co noi nao trong app cho
        // phep bat co nay), nen truoc day roi vao years[0] - vi listSchoolYears() sap xep TEN
        // giam dan, "Chua gan nam hoc" luon dung dau bang chu cai (C > so), khien may/trinh
        // duyet MOI (chua co localStorage) luon mac dinh vao do thay vi nam hoc that dang hoc,
        // lam thoi khoa bieu/du lieu da luu o nam hoc that bi "bien mat" khoi man hinh (van con
        // tren server, chi la dang xem nham nam hoc khac). Doan nay tu tinh nam hoc THAT theo
        // ngay hom nay (nam hoc VN bat dau thang 8) va uu tien chon dung ten do neu co trong danh
        // sach, truoc khi roi vao years[0] nhu mot phuong an cuoi cung.
        const now = new Date();
        const startYear = now.getMonth() + 1 >= 8 ? now.getFullYear() : now.getFullYear() - 1;
        const expectedName = `${startYear}-${startYear + 1}`;
        if (nameToId[expectedName]) return expectedName;
        return years[0].name;
      });
    } catch (err: any) {
      alert(`Không tải được danh sách năm học (có thể do mất mạng). Đây KHÔNG phải là mất dữ liệu - vui lòng tải lại trang. Chi tiết lỗi: ${err?.message || err}`);
    }
  };

  useEffect(() => {
    fetchSchoolYears();
  }, []);

  // Classes state (sử dụng Supabase classesService)
  const [classesData, setClassesData] = useState<ClassItem[]>([]);

  // Students state (sử dụng Supabase studentsService)
  const [studentsData, setStudentsData] = useState<StudentRecord[]>([]);

  // Weeks data (dates for each class + week number)
  const [weeksData, setWeeksData] = useState<Record<string, WeekDateRecord>>({});

  // Evaluation data
  const [evalData, setEvalData] = useState<Record<string, EvalRecord>>({});
  // True khi diem danh + danh gia tuan dang xem da tai XONG tu server. Giong het ly do can
  // isTimetableLoaded/isGradeLoaded: neu bam "Luu danh gia" truoc khi du lieu that tai xong,
  // state local van la mac dinh rong ("De trong") se de len du lieu that da luu truoc do.
  const [isEvalLoaded, setIsEvalLoaded] = useState(false);

  // Grades data
  const [gradeData, setGradeData] = useState<Record<string, GradeRecord>>({});
  // True khi bang diem cua lop+hoc ky dang xem da tai XONG tu server - xem giai thich o
  // isTimetableLoaded: neu go diem truoc khi gradeData that tai xong, handleGradeChange se
  // tinh tren state rong mac dinh roi saveScore() upsert de mat diem cot kia da luu truoc do.
  const [isGradeLoaded, setIsGradeLoaded] = useState(false);

  // Timetable state (luu that len Supabase theo tai khoan giao vien, khong chi o local nua)
  const [timetable, setTimetable] = useState<string[][]>(() =>
    Array(10).fill(null).map(() => Array(5).fill(''))
  );
  const [timetableSaveState, setTimetableSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const timetableSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // True khi da tai XONG thoi khoa bieu that tu server cho nam hoc dang xem. CUC KY QUAN
  // TRONG: phai dung gia tri nay de KHOA input lai cho den khi tai xong, neu khong giao vien
  // go vao 1 o ngay luc ban dau (truoc khi fetch tra ve) se khien handleTimetableChange luu
  // de lua "prev" von van la grid RONG BAN DAU len server, GHI DE mat toan bo du lieu that su
  // da luu truoc do (day chinh la nguyen nhan that cua cac lan bao "mat thoi khoa bieu").
  const [isTimetableLoaded, setIsTimetableLoaded] = useState(false);

  // Tai thoi khoa bieu that tu Supabase theo NAM HOC dang chon (giao vien chi can biet
  // buoi do day lop nao trong 1 tuan - khac truong/khac giao vien thi rieng)
  useEffect(() => {
    const schoolYearId = yearNameToId[currentYear];
    if (!schoolYearId) {
      setTimetable(Array(10).fill(null).map(() => Array(5).fill('')));
      return;
    }

    setIsTimetableLoaded(false);
    setTimetable(Array(10).fill(null).map(() => Array(5).fill('')));

    getMyTimetable(schoolYearId)
      .then((grid) => {
        if (grid && grid.length > 0) {
          setTimetable(Array(10).fill(null).map((_, i) => Array(5).fill(null).map((_, j) => grid[i]?.[j] || '')));
        }
      })
      .catch((err: any) => {
        // Khong duoc im lang - neu khong, loi tai (mang/RLS) se hien ra giong het "chua
        // tung luu thoi khoa bieu" khien giao vien tuong mat du lieu that su van con tren server.
        alert(`Không tải được thời khóa biểu đã lưu (có thể do mất mạng). Đây KHÔNG phải là mất dữ liệu - vui lòng tải lại trang. Chi tiết lỗi: ${err?.message || err}`);
      })
      .finally(() => {
        setIsTimetableLoaded(true);
      });
  }, [currentYear, yearNameToId]);

  const fetchClasses = async () => {
    try {
      const res = await listMyClasses();
      const mapped: ClassItem[] = res.map((c) => ({
        id: c.id,
        year: c.academicYear,
        name: c.name,
        grade: `Khối ${c.grade}`,
        bg: 'bg-emerald-500',
        createdBy: c.createdBy,
        createdByName: c.createdByName,
        totalStudents: c.totalStudents,
      }));
      setClassesData(mapped);
      // Gộp thêm các năm học "mồ côi" (lớp cũ chưa gán năm học thật) để không bị mất khỏi danh sách tab
      const classYears = Array.from(new Set(mapped.map((c) => c.year).filter(Boolean)));
      setYearsData((prev) => {
        const extra = classYears.filter((y) => !prev.includes(y));
        return extra.length > 0 ? [...prev, ...extra] : prev;
      });
      setCurrentYear((prev) => prev || classYears[0] || '');
      if (mapped.length > 0) {
        if (!currentClassId) {
          // Chỉ chọn lớp dự phòng CỤC BỘ, không gọi onSelectClassExternal — kênh đó dành
          // cho người dùng chủ động chọn lớp và sẽ ép currentView về 'detail', khiến việc
          // mới vào màn "Quản lý lớp học" bị nhảy thẳng vào 1 lớp thay vì ở lại màn danh sách.
          setCurrentClassId(mapped[0].id);
        }
      } else {
        setCurrentClassId('');
        if (onSelectClassExternal) onSelectClassExternal('');
      }
    } catch (err) {
      console.error('Lỗi tải danh sách lớp:', err);
    }
  };

  const fetchStudents = async (classId: string) => {
    if (!classId) {
      setStudentsData([]);
      return;
    }
    try {
      const res = await listStudentsByClass(classId);
      const mapped: StudentRecord[] = res.map((s, idx) => ({
        id: s.id,
        classId: s.classId,
        code: s.code,
        name: s.name,
        dob: s.dob,
        gender: s.gender,
        note: s.notes,
        attendance: s.attendance,
        stars: s.stars,
        speeches: s.speeches,
        orderIndex: s.orderIndex ?? idx + 1,
      }));
      setStudentsData(mapped);
    } catch (err) {
      console.error('Lỗi tải học sinh:', err);
    }
  };

  // Current view and selection
  const [currentView, setCurrentView] = useState<'list' | 'detail'>('list');
  const [currentClassId, setCurrentClassId] = useState<string>(() => selectedClassIdExternal || '');
  const [subTab, setSubTab] = useState<'week' | 'student' | 'grade'>('week');
  // Tuan THUC TE cua 1 lop (de hien o the lop ngoai danh sach, va lam mac dinh ban dau o man
  // chi tiet) - tinh theo ngay hom nay nam trong khoang Tu ngay/Den ngay cua tuan nao, KHONG
  // phai tuan dang bam xem/sua trong man chi tiet lop (truoc day nham lan 2 cai nay lam 1, nen
  // chi bam xem tuan khac de kiem tra la the lop ngoai danh sach cung bi nhay theo, dung ra no
  // phai dung yen theo ngay thuc).
  const getRealWeekForClass = (clsId: string): number => {
    const todayStr = new Date().toISOString().slice(0, 10);
    for (let w = 1; w <= 35; w++) {
      const rec = weeksData[`${clsId}_${w}`];
      if (rec && rec.start && rec.end && todayStr >= rec.start && todayStr <= rec.end) {
        return w;
      }
    }
    return 9;
  };

  // Tuan dang xem CUA TUNG LOP - truoc day la 1 bien dung chung cho ca app, nen chon tuan 15
  // o lop A roi mo lop B la lop B cung bi hien tuan 15 theo (sai, moi lop phai doc lap).
  // Luu theo map {classId: weekNumber} vao localStorage de vua doc lap theo lop, vua khong
  // bi reset khi thoat man "Quan ly lop hoc" roi vao lai.
  const [weekByClass, setWeekByClass] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('qllh_week_by_class');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });
  useEffect(() => {
    try {
      localStorage.setItem('qllh_week_by_class', JSON.stringify(weekByClass));
    } catch {}
  }, [weekByClass]);
  // Neu giao vien CHUA tung tu chon tuan nao cho lop nay, mac dinh nhay vao dung tuan cua
  // NGAY HOM NAY (theo khoang Tu ngay/Den ngay da luu, qua getRealWeekForClass o tren) thay vi
  // luon ket cung tuan 9 - sau khi ho da tung bam chon 1 tuan thi giu nguyen lua chon do,
  // khong tu nhay nua moi lan mo lai.
  const currentWeek =
    (currentClassId && weekByClass[currentClassId]) ||
    (currentClassId ? getRealWeekForClass(currentClassId) : 9);
  const setCurrentWeek = (week: number) => {
    if (!currentClassId) return;
    setWeekByClass((prev) => ({ ...prev, [currentClassId]: week }));
  };
  const [currentTerm, setCurrentTerm] = useState<'hk1' | 'hk2'>('hk1');

  useEffect(() => {
    fetchClasses();
  }, [currentUser?.id]);

  // Tu dong gan cac lop "mo coi" (chua co nam hoc that) vao nam hoc THAT dang chon, ngay khi
  // acc da tung tao >=1 nam hoc that - theo dung yeu cau: "Chua gan nam hoc" chi duoc hien
  // trong o chon khi acc CHUA TUNG tao nam hoc nao; da tao roi thi phai tu dong gan het vao
  // roi an muc nay di, khong de giao vien thay 1 lua chon thua gay roi mat.
  const autoAssignedOrphanRef = useRef(false);
  useEffect(() => {
    const realYearIds = Object.values(yearNameToId);
    if (realYearIds.length === 0) return;
    const orphanClasses = classesData.filter((c) => c.year === 'Chưa gán năm học');
    if (orphanClasses.length === 0 || autoAssignedOrphanRef.current) return;
    autoAssignedOrphanRef.current = true;
    const targetYearId = yearNameToId[currentYear] || realYearIds[0];
    Promise.all(orphanClasses.map((c) => updateClass(c.id, { schoolYearId: targetYearId })))
      .then(() => fetchClasses())
      .catch((err: any) => {
        autoAssignedOrphanRef.current = false;
        console.error('Lỗi tự gán năm học cho lớp mồ côi:', err);
      });
  }, [classesData, yearNameToId, currentYear]);

  useEffect(() => {
    if (currentClassId) {
      fetchStudents(currentClassId);
    } else {
      setStudentsData([]);
    }
  }, [currentClassId]);

  // Tai ngay bat dau/ket thuc cac tuan hoc that tu Supabase (truoc day chi luu tam trong
  // state React, bam Luu xong F5 la mat - xem services/weekDatesService.ts)
  useEffect(() => {
    if (!currentClassId) return;
    getClassWeekDates(currentClassId)
      .then((loaded) => {
        setWeeksData((prev) => ({ ...prev, ...loaded }));
      })
      .catch(() => {});
  }, [currentClassId]);

  // Tai ngay cac tuan cua TAT CA cac lop (khong chi lop dang mo) de man danh sach lop co the
  // tinh "tuan thuc te" (theo ngay hom nay) cho tung lop, thay vi hien theo tuan dang xem tam.
  const loadedWeekDatesClassIdsRef = useRef<Set<string>>(new Set());
  // Set cac classId da tai XONG (khac voi ref o tren chi danh dau "da BAT DAU tai") - dung de
  // chan nut "Luu ngay tuan" cho den khi chac chan da co du lieu that, tranh de ngay tu tinh
  // (auto-guess) de len ngay that da luu truoc do neu bam Luu qua som.
  const [weekDatesLoadedClassIds, setWeekDatesLoadedClassIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    const idsToLoad = classesData
      .map((c) => c.id)
      .filter((id) => id && !loadedWeekDatesClassIdsRef.current.has(id));
    if (idsToLoad.length === 0) return;
    idsToLoad.forEach((id) => loadedWeekDatesClassIdsRef.current.add(id));
    Promise.all(idsToLoad.map((id) => getClassWeekDates(id).catch(() => ({}))))
      .then((results) => {
        const merged: Record<string, WeekDateRecord> = {};
        results.forEach((r) => Object.assign(merged, r));
        setWeeksData((prev) => ({ ...prev, ...merged }));
        setWeekDatesLoadedClassIds((prev) => {
          const next = new Set(prev);
          idsToLoad.forEach((id) => next.add(id));
          return next;
        });
      });
  }, [classesData]);

  useEffect(() => {
    if (currentClassId) {
      setIsGradeLoaded(false);
      const termParam = currentTerm === 'hk1' ? 'hk1' : 'ca_nam';
      getClassScores(currentClassId, termParam)
        .then((scores) => {
          const map: Record<string, GradeRecord> = {};
          scores.forEach((sc) => {
            const key = `${sc.studentId}_${currentTerm}`;
            map[key] = {
              lt: sc.theoryScore !== null ? String(sc.theoryScore) : '',
              th: sc.practiceScore !== null ? String(sc.practiceScore) : '',
              total: sc.totalScore !== null ? String(sc.totalScore) : '',
              rank: sc.classification || '',
            };
          });
          setGradeData(map);
        })
        .catch((err: any) => {
          alert(`Không tải được bảng điểm đã lưu (có thể do mất mạng). Đây KHÔNG phải là mất dữ liệu - vui lòng tải lại trang trước khi nhập điểm. Chi tiết lỗi: ${err?.message || err}`);
        })
        .finally(() => setIsGradeLoaded(true));
    }
  }, [currentClassId, currentTerm]);

  useEffect(() => {
    if (currentClassId && currentWeek) {
      setIsEvalLoaded(false);
      Promise.all([
        getWeekAttendance(currentClassId, currentWeek),
        getWeekEvaluations(currentClassId, currentWeek),
      ])
        .then(([attList, evalList]) => {
          const map: Record<string, EvalRecord> = {};
          Object.entries(attList).forEach(([stId, a]) => {
            const key = `${stId}_${currentWeek}`;
            map[key] = {
              status: a.status === 'present' ? 'Có mặt' : a.status === 'unexcused' || a.status === 'excused' ? 'Vắng' : 'Để trống',
              rank: '',
              note: a.note || '',
            };
          });
          Object.entries(evalList).forEach(([stId, ev]) => {
            const key = `${stId}_${currentWeek}`;
            if (map[key]) {
              map[key].note = ev.comment;
              map[key].rank = ev.rank as EvalRecord['rank'];
            } else {
              map[key] = {
                status: 'Để trống',
                rank: ev.rank as EvalRecord['rank'],
                note: ev.comment,
              };
            }
          });
          setEvalData(map);
        })
        .catch((err: any) => {
          alert(`Không tải được điểm danh/đánh giá tuần đã lưu (có thể do mất mạng). Đây KHÔNG phải là mất dữ liệu - vui lòng tải lại trang trước khi chấm. Chi tiết lỗi: ${err?.message || err}`);
        })
        .finally(() => setIsEvalLoaded(true));
    }
  }, [currentClassId, currentWeek]);

  // Eval subtab state
  const [evalStudentSearch, setEvalStudentSearch] = useState('');
  const evalSearchInputRef = useRef<HTMLInputElement>(null);
  const [isEvalDropdownOpen, setIsEvalDropdownOpen] = useState(false);
  const [selectedEvalStudentId, setSelectedEvalStudentId] = useState<string>('');
  const [currentAttVal, setCurrentAttVal] = useState<'Có mặt' | 'Vắng' | 'Để trống'>('Để trống');
  const [currentRankVal, setCurrentRankVal] = useState<'Tốt' | 'Khá' | 'Trung bình' | 'Yếu' | ''>('');
  const [evalCustomText, setEvalCustomText] = useState('');
  const [saveEvalSuccess, setSaveEvalSuccess] = useState(false);
  const [saveWeekDateSuccess, setSaveWeekDateSuccess] = useState(false);

  // Nhan xet CHUNG cho ca lop trong tuan dang xem (khac voi danh gia tung hoc sinh rieng o tren)
  const [classWeeklyNote, setClassWeeklyNote] = useState('');
  const [isClassNoteLoaded, setIsClassNoteLoaded] = useState(false);
  const [classNoteSaveSuccess, setClassNoteSaveSuccess] = useState(false);
  const [hasUnsavedClassNote, setHasUnsavedClassNote] = useState(false);

  useEffect(() => {
    if (!currentClassId) {
      setClassWeeklyNote('');
      setIsClassNoteLoaded(false);
      return;
    }
    setIsClassNoteLoaded(false);
    setHasUnsavedClassNote(false);
    getClassWeeklyNote(currentClassId, currentWeek)
      .then((note) => setClassWeeklyNote(note))
      .catch((err: any) => {
        alert(`Không tải được nhận xét chung của lớp (có thể do mất mạng). Đây KHÔNG phải là mất dữ liệu - vui lòng tải lại trang. Chi tiết lỗi: ${err?.message || err}`);
        setClassWeeklyNote('');
      })
      .finally(() => setIsClassNoteLoaded(true));
  }, [currentClassId, currentWeek]);

  const handleSaveClassWeeklyNote = async () => {
    if (!currentClassId) return;
    try {
      await saveClassWeeklyNote(currentClassId, currentWeek, classWeeklyNote);
      setHasUnsavedClassNote(false);
      setClassNoteSaveSuccess(true);
      setTimeout(() => setClassNoteSaveSuccess(false), 1500);
    } catch (err: any) {
      alert(err.message || 'Không thể lưu nhận xét chung của lớp, vui lòng thử lại.');
    }
  };

  const handleDeleteClassWeeklyNote = async () => {
    if (!currentClassId) return;
    if (!confirm('Xóa nhận xét chung của cả lớp tuần này? Hành động không thể hoàn tác.')) return;
    try {
      await deleteClassWeeklyNote(currentClassId, currentWeek);
      setClassWeeklyNote('');
      setHasUnsavedClassNote(false);
      setClassNoteSaveSuccess(true);
      setTimeout(() => setClassNoteSaveSuccess(false), 1500);
    } catch (err: any) {
      alert(err.message || 'Không thể xóa nhận xét chung của lớp, vui lòng thử lại.');
    }
  };

  // Week Dates
  const [weekStartDate, setWeekStartDate] = useState('');
  const [weekEndDate, setWeekEndDate] = useState('');
  const [isAutoDateHint, setIsAutoDateHint] = useState(false);

  // Student subtab state
  const [studentSortType, setStudentSortType] = useState<'default' | 'code' | 'alphabet'>('default');

  // Grade subtab state
  const [gradeSortType, setGradeSortType] = useState<'default' | 'alphabet' | 'code'>(() => {
    try {
      const saved = localStorage.getItem('qllh_grade_sort_type');
      if (saved === 'default' || saved === 'alphabet' || saved === 'code') return saved;
    } catch {}
    return 'default';
  });
  const [saveGradeSuccess, setSaveGradeSuccess] = useState(false);
  // True khi co diem da go nhung CHUA bam "Luu diem" - dung de canh bao truoc khi roi man
  // hinh nay (chuyen tab/dong trinh duyet), tranh go xong roi quen luu la mat trang.
  const [hasUnsavedGrades, setHasUnsavedGrades] = useState(false);

  useEffect(() => {
    localStorage.setItem('qllh_grade_sort_type', gradeSortType);
    window.dispatchEvent(new CustomEvent('qllh_grade_sort_changed', { detail: gradeSortType }));
  }, [gradeSortType]);

  // Modals state
  const [showClassModal, setShowClassModal] = useState(false);
  const [isEditingClass, setIsEditingClass] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [classFormName, setClassFormName] = useState('');
  const [classFormGrade, setClassFormGrade] = useState('1');
  const [classFormSchoolId, setClassFormSchoolId] = useState('');
  const [schoolsList, setSchoolsList] = useState<School[]>([]);

  useEffect(() => {
    listSchools()
      .then(setSchoolsList)
      .catch(() => {});
  }, []);
  const [classFormYear, setClassFormYear] = useState('');

  const [showStudentModal, setShowStudentModal] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [studentFormName, setStudentFormName] = useState('');
  const [studentFormCode, setStudentFormCode] = useState('');
  const [studentFormDob, setStudentFormDob] = useState('');
  const [studentFormGender, setStudentFormGender] = useState<'Nam' | 'Nữ' | ''>('');
  const [studentFormNote, setStudentFormNote] = useState('');

  const [showAddYearModal, setShowAddYearModal] = useState(false);
  const [newYearInput, setNewYearInput] = useState('');

  // Import Excel modal state & ref
  const [showImportExcelModal, setShowImportExcelModal] = useState(false);
  const [isExportingComments, setIsExportingComments] = useState(false);
  // Popup xac nhan truoc khi xuat "Xuat danh gia" - chi de HIEN THI ro Lop/Nam hoc/Tuan dang
  // sap xuat cho giao vien kiem lai, KHONG cho doi sang nam hoc khac (1 lop chi thuoc dung 1
  // nam hoc duy nhat trong DB), tranh truong hop xuat nham ma khong de y dang o nam nao.
  const [showExportEvalConfirm, setShowExportEvalConfirm] = useState(false);
  const excelFileInputRef = useRef<HTMLInputElement>(null);

  // Random picker modal state
  const [isLocalRandomPickerOpen, setIsLocalRandomPickerOpen] = useState(false);

  // Lắng nghe sự kiện dữ liệu cập nhật
  useEffect(() => {
    const handleGlobalSync = (e: Event) => {
      if ((e as CustomEvent)?.detail?.source === 'ClassroomManager') return;
      fetchClasses();
      if (currentClassId) {
        fetchStudents(currentClassId);
      }
    };
    window.addEventListener('qllh_data_updated', handleGlobalSync);
    return () => window.removeEventListener('qllh_data_updated', handleGlobalSync);
  }, [currentClassId]);

  // Handle external selection
  useEffect(() => {
    if (selectedClassIdExternal) {
      setCurrentClassId(selectedClassIdExternal);
      setCurrentView('detail');
      if (targetSubTab) {
        setSubTab(targetSubTab);
      }
    } else {
      setCurrentView('list');
    }
  }, [selectedClassIdExternal, targetSubTab]);

  // Handle action triggers from Sidebar or external controls
  useEffect(() => {
    if (!actionTrigger) return;
    if (actionTrigger.action === 'edit_class') {
      const targetId = actionTrigger.classId || currentClassId;
      const cls = classesData.find((c) => c.id === targetId);
      if (cls) {
        handleOpenEditClassModal(cls);
      }
    } else if (actionTrigger.action === 'delete_class') {
      const targetId = actionTrigger.classId || currentClassId;
      if (targetId) {
        handleDeleteClass(targetId);
      }
    } else if (actionTrigger.action === 'delete_year') {
      handleDeleteCurrentYear(actionTrigger.year || currentYear);
    }
  }, [actionTrigger]);

  // Calculate Auto Dates (from reference code)
  const calculateAutoDates = (targetWeekNum: number, clsId: string) => {
    let closestWeekData: WeekDateRecord | null = null;
    let weekDifference = 0;

    for (let i = targetWeekNum - 1; i >= 1; i--) {
      const key = `${clsId}_${i}`;
      if (weeksData[key] && weeksData[key].start && weeksData[key].end) {
        closestWeekData = weeksData[key];
        weekDifference = targetWeekNum - i;
        break;
      }
    }

    if (!closestWeekData) {
      for (let i = targetWeekNum + 1; i <= 35; i++) {
        const key = `${clsId}_${i}`;
        if (weeksData[key] && weeksData[key].start && weeksData[key].end) {
          closestWeekData = weeksData[key];
          weekDifference = targetWeekNum - i;
          break;
        }
      }
    }

    if (closestWeekData) {
      const startObj = new Date(closestWeekData.start);
      const endObj = new Date(closestWeekData.end);
      startObj.setDate(startObj.getDate() + weekDifference * 7);
      endObj.setDate(endObj.getDate() + weekDifference * 7);

      const formatDate = (d: Date) => {
        let month = '' + (d.getMonth() + 1);
        let day = '' + d.getDate();
        const year = d.getFullYear();
        if (month.length < 2) month = '0' + month;
        if (day.length < 2) day = '0' + day;
        return [year, month, day].join('-');
      };

      return { start: formatDate(startObj), end: formatDate(endObj) };
    }
    return null;
  };

  // Sync week date inputs when week or class changes
  useEffect(() => {
    if (!currentClassId) return;
    const weekKey = `${currentClassId}_${currentWeek}`;
    const saved = weeksData[weekKey];
    if (saved && saved.start && saved.end) {
      setWeekStartDate(saved.start);
      setWeekEndDate(saved.end);
      setIsAutoDateHint(false);
    } else {
      const autoDates = calculateAutoDates(currentWeek, currentClassId);
      if (autoDates) {
        setWeekStartDate(autoDates.start);
        setWeekEndDate(autoDates.end);
        setIsAutoDateHint(true);
      } else {
        setWeekStartDate('');
        setWeekEndDate('');
        setIsAutoDateHint(false);
      }
    }
  }, [currentWeek, currentClassId, weeksData]);

  // Sync eval data when student or week changes
  useEffect(() => {
    if (!selectedEvalStudentId) {
      setCurrentAttVal('Để trống');
      setCurrentRankVal('');
      setEvalCustomText('');
      return;
    }
    const evalKey = `${selectedEvalStudentId}_${currentWeek}`;
    const rec = evalData[evalKey];
    if (rec) {
      setCurrentAttVal(rec.status || 'Để trống');
      setCurrentRankVal(rec.rank || '');
      setEvalCustomText(rec.note || '');
    } else {
      setCurrentAttVal('Để trống');
      setCurrentRankVal('');
      setEvalCustomText('');
    }
  }, [selectedEvalStudentId, currentWeek, evalData]);

  // Admin toggle to view all teachers' classes or only personal classes (mặc định xem tất cả để đồng nhất trên mọi máy tính)
  const [adminViewAll, setAdminViewAll] = useState(true);

  // Lớp cũ chưa gán giáo viên tạo (created_by null) thì để nguyên, không bịa tên
  // giáo viên giả — tránh hiện sai chủ sở hữu lớp.
  const normalizedClasses = classesData;

  // Lọc chỉ các lớp thuộc về tài khoản người dùng đang đăng nhập
  const visibleClasses = useMemo(() => {
    return normalizedClasses;
  }, [normalizedClasses]);

  // Lớp theo năm học đang chọn (tự động khử trùng lặp theo tên lớp)
  const visibleClassesInCurrentYear = useMemo(() => {
    const raw = visibleClasses.filter((c: ClassItem) => c.year === currentYear);
    const map = new Map<string, ClassItem>();
    raw.forEach((c) => {
      const key = (c.name || '').trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, c);
      } else {
        const existing = map.get(key)!;
        const prefId = (c.id && c.id.startsWith('c_17') && !existing.id.startsWith('c_17')) ? c.id : existing.id;
        map.set(key, { ...existing, ...c, id: prefId });
      }
    });
    return Array.from(map.values());
  }, [visibleClasses, currentYear]);

  // Danh sach nam hoc hien o o chon "NAM HOC HIEN TAI": "Chua gan nam hoc" CHI hien khi tai
  // khoan nay CHUA TUNG tao nam hoc that nao (yearNameToId rong) - da tao >=1 nam hoc that thi
  // an muc nay di luon (lop mo coi da duoc useEffect o tren tu dong gan vao nam hoc that roi).
  const hasRealSchoolYear = Object.keys(yearNameToId).length > 0;
  const yearsDataForCurrentSelector = yearsData.filter(
    (y) => y !== 'Chưa gán năm học' || !hasRealSchoolYear
  );

  // Danh sách lớp trong năm học
  const filteredClasses = useMemo(() => {
    const getGradeNum = (c: ClassItem) => parseInt(String(c.grade).replace(/[^0-9]/g, ''), 10) || 0;
    return [...visibleClassesInCurrentYear].sort((a: ClassItem, b: ClassItem) => {
      const gradeDiff = getGradeNum(a) - getGradeNum(b);
      if (gradeDiff !== 0) return gradeDiff;
      return a.name.localeCompare(b.name, 'vi', { numeric: true });
    });
  }, [visibleClassesInCurrentYear]);

  // Tự động đồng bộ currentClassId khi đổi tài khoản hoặc đổi năm học
  useEffect(() => {
    if (visibleClassesInCurrentYear.length > 0) {
      const exists = visibleClassesInCurrentYear.some((c: ClassItem) => c.id === currentClassId);
      if (!exists) {
        // Lớp đang chọn không còn tồn tại trong năm học mới (đổi tài khoản/đổi năm) -> tự động
        // chọn lớp thay thế CHỈ cục bộ, không gọi onSelectClassExternal vì đó là kênh dành cho
        // người dùng chủ động chọn lớp (và sẽ ép currentView về 'detail' ở effect khác),
        // khiến việc đổi năm học bị nhảy thẳng vào màn hình chi tiết lớp ngoài ý muốn.
        const nextId = visibleClassesInCurrentYear[0].id;
        setCurrentClassId(nextId);
      }
    } else {
      if (currentClassId !== '') {
        setCurrentClassId('');
        if (onSelectClassExternal) onSelectClassExternal('');
      }
      if (currentView === 'detail') {
        setCurrentView('list');
      }
    }
  }, [visibleClassesInCurrentYear, currentYear, currentUser?.id]);

  // Tổng số học sinh của các lớp thuộc năm học đang chọn. Dùng trực tiếp `totalStudents`
  // (đếm thật từ server cho từng lớp) thay vì lọc `studentsData`, vì `studentsData` chỉ
  // chứa học sinh của 1 lớp đang mở tại 1 thời điểm (tải lazy theo từng lớp) — lọc theo nó
  // sẽ cho ra tổng sai khi đang đứng ở màn danh sách lớp (chưa mở lớp nào).
  const currentYearStudentsCount = useMemo(() => {
    return visibleClassesInCurrentYear.reduce(
      (sum: number, c: ClassItem) => sum + (c.totalStudents || 0),
      0
    );
  }, [visibleClassesInCurrentYear]);

  const currentClass = useMemo(() => {
    return (
      visibleClassesInCurrentYear.find((c: ClassItem) => c.id === currentClassId) ||
      visibleClassesInCurrentYear[0] ||
      null
    );
  }, [visibleClassesInCurrentYear, currentClassId]);

  const classStudents = useMemo(() => {
    if (!currentClass) return [];
    return studentsData.filter((s: StudentRecord) => s.classId === currentClass.id);
  }, [studentsData, currentClass]);

  // Danh sách học sinh phục vụ cho RandomPickerModal
  const pickerStudents: Student[] = classStudents.map((s: StudentRecord, idx: number) => ({
    id: s.id,
    code: s.code || `HS${idx + 1}`,
    name: s.name,
    gender: (s.gender === 'Nữ' ? 'Nữ' : 'Nam') as 'Nam' | 'Nữ',
    dob: s.dob || '',
    avatar: s.gender === 'Nữ' ? '👧' : '👦',
    classId: s.classId,
    attendance: s.attendance || 'present',
    stars: s.stars || 0,
    speeches: s.speeches || 0,
  }));

  const handleRewardStudentFromPicker = (studentId: string) => {
    setStudentsData((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, stars: (s.stars || 0) + 1 } : s))
    );
    window.dispatchEvent(new Event('qllh_data_updated'));
  };

  // Sorted students list for Student SubTab
  const sortedStudents = [...classStudents].sort((a, b) => {
    if (studentSortType === 'alphabet') {
      const nameA = a.name.trim().split(' ').pop() || '';
      const nameB = b.name.trim().split(' ').pop() || '';
      return nameA.localeCompare(nameB, 'vi');
    }
    if (studentSortType === 'code') {
      return a.code.localeCompare(b.code, 'vi', { numeric: true });
    }
    // studentSortType === 'default' (Chuẩn): giữ nguyên thứ tự ban đầu khi đưa vào
    if (a.orderIndex !== undefined && b.orderIndex !== undefined) {
      return a.orderIndex - b.orderIndex;
    }
    return 0;
  });

  // Sorted students list for Grade SubTab
  const sortedGradeStudents = [...classStudents].sort((a, b) => {
    if (gradeSortType === 'alphabet') {
      const nameA = a.name.trim().split(' ').pop() || '';
      const nameB = b.name.trim().split(' ').pop() || '';
      return nameA.localeCompare(nameB, 'vi');
    }
    if (gradeSortType === 'code') {
      return a.code.localeCompare(b.code, 'vi', { numeric: true });
    }
    // gradeSortType === 'default' (Chuẩn): giữ nguyên thứ tự ban đầu khi đưa vào
    if (a.orderIndex !== undefined && b.orderIndex !== undefined) {
      return a.orderIndex - b.orderIndex;
    }
    return 0;
  });

  // Action: Open Class Detail
  const handleOpenClassDetail = (clsId: string) => {
    setCurrentClassId(clsId);
    setCurrentView('detail');
    if (onSelectClassExternal) {
      onSelectClassExternal(clsId);
    }
    // Select first student if available
    const firstStudent = studentsData.find((s) => s.classId === clsId);
    if (firstStudent) {
      setSelectedEvalStudentId(firstStudent.id);
      setEvalStudentSearch(`${firstStudent.name} (${firstStudent.code})`);
    } else {
      setSelectedEvalStudentId('');
      setEvalStudentSearch('');
    }
  };

  // Action: Save Week Dates - luu that len Supabase (truoc day chi doi state React, F5 mat)
  const handleSaveWeekDates = () => {
    if (!currentClassId) return;
    // Chan luu khi CHUA tai xong ngay tuan that cua lop nay - xem giai thich o
    // weekDatesLoadedClassIds, tranh ghi de ngay that da luu bang ngay tu tinh (auto-guess).
    if (!weekDatesLoadedClassIds.has(currentClassId)) {
      alert('Đang tải ngày tuần học, vui lòng chờ tải xong rồi hãy lưu để tránh ghi đè mất ngày đã lưu trước đó.');
      return;
    }
    const key = `${currentClassId}_${currentWeek}`;
    setWeeksData((prev) => ({
      ...prev,
      [key]: { start: weekStartDate, end: weekEndDate },
    }));
    setIsAutoDateHint(false);
    saveClassWeekDates(currentClassId, currentWeek, weekStartDate, weekEndDate)
      .then(() => {
        setSaveWeekDateSuccess(true);
        setTimeout(() => setSaveWeekDateSuccess(false), 1500);
      })
      .catch((err) => alert(`Không thể lưu ngày tuần học: ${err.message}`));
  };

  // Action: Save Student Evaluation
  const handleSaveStudentEval = async () => {
    if (!selectedEvalStudentId) return;
    // Chan luu khi CHUA tai xong diem danh/danh gia that tu server - xem giai thich o
    // isEvalLoaded, tranh de "De trong" mac dinh len that du lieu da luu truoc do.
    if (!isEvalLoaded) {
      alert('Đang tải dữ liệu tuần này, vui lòng chờ tải xong rồi hãy lưu để tránh ghi đè mất dữ liệu đã lưu trước đó.');
      return;
    }
    const key = `${selectedEvalStudentId}_${currentWeek}`;
    setEvalData((prev) => ({
      ...prev,
      [key]: {
        status: currentAttVal,
        rank: currentRankVal,
        note: evalCustomText,
      },
    }));

    // Lưu vào Supabase attendance & weekly_evaluations - chỉ báo "Đã lưu" sau khi
    // chắc chắn 2 lệnh ghi đều thành công, tránh báo thành công giả khi RLS/mạng lỗi.
    // "Để trống" nghĩa là KHÔNG ghi nhận trạng thái gì - phải xóa bản ghi điểm danh cũ (nếu có),
    // không được mặc định thành "present" (có mặt), vì DB không có giá trị enum nào cho "để trống".
    try {
      await Promise.all([
        currentAttVal === 'Để trống'
          ? deleteWeekAttendance(selectedEvalStudentId, currentWeek)
          : saveWeekAttendance(currentWeek, [
              {
                studentId: selectedEvalStudentId,
                status: currentAttVal === 'Có mặt' ? 'present' : 'unexcused',
                note: evalCustomText,
              },
            ]),
        evalCustomText.trim() || currentRankVal
          ? saveWeekEvaluation(selectedEvalStudentId, currentWeek, evalCustomText.trim(), currentRankVal)
          : // Xoa het muc danh gia + nhan xet nghia la nguoi dung muon GO BO danh gia cu, khong
            // phai "khong doi gi" - phai xoa that dong cu trong weekly_evaluations, neu khong
            // no-op nay se de lai du lieu danh gia cu khong con dung voi nhung gi hien tren man hinh.
            deleteWeekEvaluation(selectedEvalStudentId, currentWeek),
      ]);
      setSaveEvalSuccess(true);
      setTimeout(() => setSaveEvalSuccess(false), 1500);
    } catch (err: any) {
      alert(err.message || 'Không thể lưu đánh giá học sinh, vui lòng thử lại.');
    }
  };

  // Action: Xóa hẳn đánh giá tuần của học sinh đang chọn (nút "Xóa đánh giá" riêng, không cần
  // tự tay bấm xóa từng ô rồi bấm Lưu mới xóa được như trước).
  const handleDeleteStudentEval = async () => {
    if (!selectedEvalStudentId) return;
    if (!confirm('Xóa đánh giá tuần này của học sinh? Hành động không thể hoàn tác.')) return;
    const key = `${selectedEvalStudentId}_${currentWeek}`;
    try {
      await deleteWeekEvaluation(selectedEvalStudentId, currentWeek);
      setEvalData((prev) => ({
        ...prev,
        [key]: { status: currentAttVal, rank: '', note: '' },
      }));
      setCurrentRankVal('');
      setEvalCustomText('');
      setSaveEvalSuccess(true);
      setTimeout(() => setSaveEvalSuccess(false), 1500);
    } catch (err: any) {
      alert(err.message || 'Không thể xóa đánh giá tuần, vui lòng thử lại.');
    }
  };

  // Action: Timetable cell update - debounce luu that len Supabase (khong chi doi local nua)
  const handleTimetableChange = (rowIdx: number, colIdx: number, value: string) => {
    const schoolYearId = yearNameToId[currentYear];
    if (!canManage || !schoolYearId) return;
    // Chan sua khi CHUA tai xong du lieu that tu server - xem giai thich o isTimetableLoaded.
    if (!isTimetableLoaded) return;
    setTimetable((prev) => {
      const next = prev.map((row) => [...row]);
      next[rowIdx][colIdx] = value;

      if (timetableSaveTimerRef.current) clearTimeout(timetableSaveTimerRef.current);
      setTimetableSaveState('saving');
      timetableSaveTimerRef.current = setTimeout(() => {
        saveMyTimetable(next, schoolYearId)
          .then(() => setTimetableSaveState('saved'))
          .catch(() => setTimetableSaveState('error'));
      }, 800);

      return next;
    });
  };

  // Action: Xoá toàn bộ TKB của năm học đang xem
  const handleClearTimetable = () => {
    const schoolYearId = yearNameToId[currentYear];
    if (!canManage || !schoolYearId || !isTimetableLoaded) return;
    if (!window.confirm('Xoá toàn bộ thời khóa biểu của năm học này? Hành động không thể hoàn tác.')) return;

    const blank = Array(10).fill(null).map(() => Array(5).fill(''));
    setTimetable(blank);
    setTimetableSaveState('saving');
    deleteMyTimetable(schoolYearId)
      .then(() => setTimetableSaveState('saved'))
      .catch(() => setTimetableSaveState('error'));
  };

  // Action: Add / Edit Class Modal
  const handleOpenCreateClassModal = () => {
    setIsEditingClass(false);
    setEditingClassId(null);
    setClassFormName('');
    setClassFormGrade('1');
    setClassFormYear(currentYear);
    setClassFormSchoolId(schoolsList[0]?.id || '');
    setShowClassModal(true);
  };

  const handleOpenEditClassModal = (cls: ClassItem) => {
    setIsEditingClass(true);
    setEditingClassId(cls.id);
    setCurrentClassId(cls.id);
    setClassFormName(cls.name);
    setClassFormGrade(cls.grade.replace(/[^0-9]/g, '') || '1');
    setClassFormYear(cls.year || currentYear);
    setShowClassModal(true);
  };

  // Tìm school_year_id thật tương ứng với tên năm học đang chọn trên form; tự tạo năm học mới trên server nếu chưa có
  const resolveSchoolYearId = async (yearName: string): Promise<string | undefined> => {
    if (!yearName) return undefined;
    if (yearNameToId[yearName]) return yearNameToId[yearName];
    try {
      const created = await createSchoolYear(yearName);
      setYearNameToId((prev) => ({ ...prev, [created.name]: created.id }));
      setYearsData((prev) => (prev.includes(created.name) ? prev : [...prev, created.name]));
      return created.id;
    } catch {
      // Không tạo được năm học mới (ví dụ: tài khoản Giáo viên không có quyền) -> giữ lớp không gán năm học
      return undefined;
    }
  };

  const handleSubmitClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = classFormName.trim().toUpperCase();
    const gradeVal = classFormGrade.trim();
    if (!name || !gradeVal) {
      alert('Vui lòng điền tên lớp và số Khối!');
      return;
    }

    const schoolYearId = await resolveSchoolYearId(classFormYear);

    if (isEditingClass && (editingClassId || currentClassId)) {
      const targetId = (editingClassId || currentClassId)!;
      try {
        await updateClass(targetId, {
          name,
          grade: Number(gradeVal),
          schoolYearId,
        });
        await fetchClasses();
      } catch (err: any) {
        alert(`Lỗi khi sửa lớp học: ${err.message}`);
        return;
      }
    } else {
      try {
        const newClass = await createClass({
          name,
          grade: Number(gradeVal),
          schoolYearId,
          schoolYearName: classFormYear,
          schoolId: classFormSchoolId || undefined,
        });
        await fetchClasses();
        setCurrentClassId(newClass.id);
        if (onSelectClassExternal) onSelectClassExternal(newClass.id);
        try {
          confetti({ particleCount: 40, spread: 70, origin: { y: 0.6 } });
        } catch {}
      } catch (err: any) {
        alert(`Lỗi khi tạo lớp học: ${err.message}`);
        return;
      }
    }
    setShowClassModal(false);
    window.dispatchEvent(new Event('qllh_data_updated'));
  };

  // Action: Delete Class
  const handleDeleteClass = async (clsId?: string) => {
    const targetId = clsId || currentClassId;
    if (!targetId) return;
    const cls = classesData.find((c) => c.id === targetId);
    if (!cls) {
      alert('Không tìm thấy lớp học cần xóa!');
      return;
    }
    const count = studentsData.filter((s) => s.classId === targetId).length;
    const confirmed = confirm(
      `Xác nhận xóa LỚP ${cls.name} (${cls.grade})?\n\n` +
      `- Lớp đang có: ${count} học sinh\n` +
      `- Toàn bộ học sinh và dữ liệu điểm danh, điểm số của lớp này sẽ bị xóa vĩnh viễn.\n\n` +
      `Bạn có chắc chắn muốn xóa không?`
    );
    if (!confirmed) return;

    try {
      await deleteClass(targetId);
      await fetchClasses();
      if (currentClassId === targetId) {
        setCurrentClassId('');
        if (onSelectClassExternal) onSelectClassExternal('');
        setCurrentView('list');
      }
      window.dispatchEvent(new Event('qllh_data_updated'));
    } catch (err: any) {
      alert(`Lỗi khi xóa lớp: ${err.message}`);
    }
  };

  // Action: Add / Edit Student Modal
  const handleOpenAddStudentModal = (studentId?: string) => {
    if (studentId) {
      const st = studentsData.find((s) => s.id === studentId);
      if (st) {
        setEditingStudentId(st.id);
        setStudentFormName(st.name);
        setStudentFormCode(st.code);
        setStudentFormDob(st.dob || '');
        setStudentFormGender((st.gender as 'Nam' | 'Nữ') || '');
        setStudentFormNote(st.note || '');
        setShowStudentModal(true);
        return;
      }
    }
    setEditingStudentId(null);
    setStudentFormName('');
    const nextIdx = classStudents.length + 1;
    setStudentFormCode(`HS${nextIdx < 10 ? '0' + nextIdx : nextIdx}`);
    setStudentFormDob('');
    setStudentFormGender('');
    setStudentFormNote('');
    setShowStudentModal(true);
  };

  const handleSubmitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentFormName.trim() || !studentFormCode.trim()) {
      alert('Vui lòng điền đủ Họ tên và Mã học sinh!');
      return;
    }

    const targetClassId = currentClass?.id || currentClassId;
    if (!targetClassId) {
      alert('Chưa có lớp học được chọn!');
      return;
    }

    try {
      // Form nay dung chung cho ca "Them hoc sinh" va "Sua thong tin hoc sinh" (mo tu nut Sua o
      // khung danh gia tung hoc sinh) - truoc day du dang SUA van goi upsertStudents (insert-only),
      // nen luon tao insert MOI voi dung ma hoc sinh cu, vi pham unique constraint
      // (class_id, student_code) va bao loi "duplicate key" thay vi cap nhat duoc.
      if (editingStudentId) {
        await updateStudent(editingStudentId, {
          code: studentFormCode.trim(),
          name: studentFormName.trim(),
          gender: (studentFormGender as 'Nam' | 'Nữ') || undefined,
          dob: studentFormDob || undefined,
        });
      } else {
        await upsertStudents(targetClassId, [
          {
            code: studentFormCode.trim(),
            name: studentFormName.trim(),
            gender: (studentFormGender as 'Nam' | 'Nữ') || undefined,
            dob: studentFormDob || undefined,
          },
        ]);
      }
      await fetchStudents(targetClassId);
      setShowStudentModal(false);
      window.dispatchEvent(new CustomEvent('qllh_data_updated', { detail: { source: 'ClassroomManager' } }));
    } catch (err: any) {
      alert(`Lỗi khi lưu học sinh: ${err.message}`);
    }
  };

  // Action: Delete Single Student
  const handleDeleteStudent = async (stId: string) => {
    if (confirm('Thầy/Cô có chắc chắn muốn xóa học sinh này khỏi lớp?')) {
      try {
        await deleteStudent(stId);
        if (currentClassId) {
          await fetchStudents(currentClassId);
        }
        if (selectedEvalStudentId === stId) {
          setSelectedEvalStudentId('');
          setEvalStudentSearch('');
        }
        window.dispatchEvent(new CustomEvent('qllh_data_updated', { detail: { source: 'ClassroomManager' } }));
      } catch (err: any) {
        alert(`Lỗi khi xóa học sinh: ${err.message}`);
      }
    }
  };

  // Action: Delete All Students in current class
  const handleDeleteAllStudentsInClass = async () => {
    if (classStudents.length === 0) {
      alert('Lớp chưa có học sinh nào để xóa!');
      return;
    }
    const targetClass = currentClass || visibleClassesInCurrentYear.find((c) => c.id === currentClassId);
    const targetClassId = targetClass?.id || currentClassId;
    if (confirm(`Bạn chắc chắn muốn xóa TOÀN BỘ ${classStudents.length} học sinh của lớp ${targetClass?.name || ''}?`)) {
      try {
        await Promise.all(classStudents.map((s) => deleteStudent(s.id)));
        if (targetClassId) {
          await fetchStudents(targetClassId);
        }
        setSelectedEvalStudentId('');
        setEvalStudentSearch('');
        window.dispatchEvent(new CustomEvent('qllh_data_updated', { detail: { source: 'ClassroomManager' } }));
      } catch (err: any) {
        alert(`Lỗi khi xóa học sinh: ${err.message}`);
      }
    }
  };

  // Action: Update Student Field inline - CHI cap nhat state cuc bo (hien thi ngay khi go),
  // KHONG goi Supabase o day. Viec luu that duoc tach rieng qua handleCommitStudentField
  // (goi khi blur/doi gia tri xong) de tranh goi update tren MOI KY TU go vao input.
  const handleUpdateStudentInline = (stId: string, field: keyof StudentRecord, val: string) => {
    if (!canManage) return;
    setStudentsData((prev) => prev.map((s) => (s.id === stId ? { ...s, [field]: val } : s)));
  };

  // Action: Luu that 1 truong cua hoc sinh len Supabase (UPDATE dung dong theo id, khong
  // insert ban ghi moi). overrideField/overrideVal dung cho cac input doi gia tri roi can
  // luu ngay (date/select) vi luc do setStudentsData o tren chua kip cap nhat xong (state bat dong bo).
  const handleCommitStudentField = (
    stId: string,
    overrideField?: keyof StudentRecord,
    overrideVal?: string
  ) => {
    if (!canManage) return;
    const target = studentsData.find((s) => s.id === stId);
    if (!target) return;
    const merged = overrideField ? { ...target, [overrideField]: overrideVal } : target;
    updateStudent(stId, {
      code: merged.code,
      name: merged.name,
      dob: merged.dob,
      gender: merged.gender,
    }).catch((err) => alert(err.message || 'Không thể lưu thông tin học sinh, vui lòng thử lại.'));
  };

  // Action: Grade change handler
  // Lam tron diem ve boi so gan nhat cua 0.5 (chi cho phep .0 hoac .5), theo dung quy dinh
  // cham diem thuc te cua truong - go xong roi (blur) thi moi ep lam tron, khong ep ngay luc
  // dang go de khong lam phien nguoi dung dang nhap do.
  const handleGradeBlur = (stId: string, type: 'lt' | 'th', rawValue: string) => {
    const trimmed = rawValue.trim();
    if (trimmed === '') return;
    const num = parseFloat(trimmed);
    if (isNaN(num)) return;
    const rounded = Math.round(num * 2) / 2;
    if (rounded.toString() !== trimmed) {
      handleGradeChange(stId, type, rounded.toString());
    }
  };

  const handleGradeChange = (stId: string, type: 'lt' | 'th', value: string) => {
    if (!canManage) return;
    // Chan sua khi CHUA tai xong bang diem that tu server - xem giai thich o isGradeLoaded.
    if (!isGradeLoaded) return;
    setHasUnsavedGrades(true);
    const stObj = studentsData.find((s) => s.id === stId);
    const key = `${stId}_${currentTerm}`;
    const keyCode = stObj?.code ? `${stObj.code}_${currentTerm}` : null;
    const existing = gradeData[key] || (keyCode ? gradeData[keyCode] : null) || { lt: '', th: '', total: '', rank: '' };
    const updated = { ...existing, [type]: value };

    // Rang buoc: tong Ly thuyet + Thuc hanh KHONG duoc vuot qua 10 (vd ly thuyet=4 thi thuc
    // hanh toi da chi con 6) - tu dong cat gon ngay o cot VUA GO xuong muc con lai cho phep,
    // thay vi de nguoi dung nhap duoc tong > 10 roi moi bao loi sau.
    const otherNum = parseFloat((type === 'lt' ? updated.th : updated.lt) || '');
    let editedNum = parseFloat(updated[type] || '');
    if (!isNaN(editedNum)) {
      const maxAllowed = isNaN(otherNum) ? 10 : Math.max(0, 10 - otherNum);
      if (editedNum > maxAllowed) {
        editedNum = maxAllowed;
        updated[type] = editedNum.toString();
      }
    }

    const ltStr = (updated.lt || '').trim();
    const thStr = (updated.th || '').trim();

    if (ltStr === '' && thStr === '') {
      updated.total = '';
      updated.rank = '';
    } else {
      const ltNum = parseFloat(ltStr);
      const thNum = parseFloat(thStr);

      if (!isNaN(ltNum) || !isNaN(thNum)) {
        const rawSum = (!isNaN(ltNum) ? ltNum : 0) + (!isNaN(thNum) ? thNum : 0);
        const roundedTotal = Math.round(rawSum);
        updated.total = roundedTotal.toString();
        updated.rank = roundedTotal >= 9 ? 'T' : roundedTotal >= 5 ? 'H' : 'C';
      } else {
        updated.total = '';
        updated.rank = '';
      }
    }

    setGradeData((prev) => ({
      ...prev,
      [key]: updated,
      ...(keyCode ? { [keyCode]: updated } : {}),
    }));

    // KHONG tu dong luu len server khi go - chi cap nhat state tai cho. Truoc day co debounce
    // tu goi saveScore() sau 600ms ngung go, khien du lieu da duoc luu that du giao vien CHUA
    // tung bam nut "Luu diem" - dan den canh bao "chua luu, roi se mat du lieu" khi chuyen tab
    // hien ra nhung thuc ra no van da luu roi (gay hieu lam nguoc lai). Gio CHI handleSaveAllGrades
    // (bam nut "Luu diem") moi thuc su ghi len server, dung nhu yeu cau.
  };

  const handleSaveAllGrades = async () => {
    if (!currentClassId || classStudents.length === 0) {
      alert('Không có học sinh trong lớp để lưu điểm!');
      return;
    }
    if (!isGradeLoaded) {
      alert('Bảng điểm đang tải, vui lòng chờ tải xong rồi hãy lưu để tránh ghi đè mất điểm đã lưu trước đó.');
      return;
    }
    const semParam = currentTerm === 'hk1' ? 'hk1' : 'ca_nam';
    const itemsToSave: { studentId: string; semester: 'hk1' | 'ca_nam'; theoryScore: number | null; practiceScore: number | null }[] = [];

    for (const st of classStudents) {
      const key = `${st.id}_${currentTerm}`;
      const keyCode = st.code ? `${st.code}_${currentTerm}` : '';
      const g = gradeData[key] || (keyCode ? gradeData[keyCode] : null);
      const ltNum = g?.lt !== undefined && g?.lt !== '' && !isNaN(parseFloat(String(g.lt))) ? parseFloat(String(g.lt)) : null;
      const thNum = g?.th !== undefined && g?.th !== '' && !isNaN(parseFloat(String(g.th))) ? parseFloat(String(g.th)) : null;
      if (ltNum !== null || thNum !== null) {
        itemsToSave.push({
          studentId: st.id,
          semester: semParam,
          theoryScore: ltNum,
          practiceScore: thNum,
        });
      }
    }

    if (itemsToSave.length === 0) {
      alert('Chưa có điểm nào được nhập để lưu!');
      return;
    }

    try {
      await saveBulkScores(itemsToSave);
      setSaveGradeSuccess(true);
      setHasUnsavedGrades(false);
      setTimeout(() => setSaveGradeSuccess(false), 2000);
    } catch (err: any) {
      alert(`Không thể lưu bảng điểm: ${err.message || 'Lỗi không xác định'}`);
    }
  };

  // Canh bao mat diem/nhan xet lop chua luu: (1) dang ky guard chung de App.tsx chan khi bam
  // chuyen tab o Sidebar, (2) chan dong/tai lai trinh duyet qua beforeunload.
  const hasAnyUnsavedWeekData = hasUnsavedGrades || hasUnsavedClassNote;
  useEffect(() => {
    registerUnsavedGuard(
      hasAnyUnsavedWeekData
        ? () => window.confirm('Bạn có điểm/nhận xét vừa nhập CHƯA LƯU. Rời khỏi đây sẽ mất dữ liệu chưa lưu. Bạn có chắc muốn rời đi không?')
        : null
    );
    return () => registerUnsavedGuard(null);
  }, [hasAnyUnsavedWeekData]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasAnyUnsavedWeekData) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasAnyUnsavedWeekData]);

  // Doi lop/ky thi coi nhu vao 1 trang diem moi (du lieu vua tai lai tu server) - khong con gi
  // "chua luu" cua trang truoc de canh bao nua.
  useEffect(() => {
    setHasUnsavedGrades(false);
  }, [currentClassId, currentTerm]);

  const handleSubTabChange = (tab: 'week' | 'student' | 'grade') => {
    if (subTab === 'grade' && hasUnsavedGrades && tab !== 'grade') {
      const ok = window.confirm('Bạn có điểm vừa nhập CHƯA LƯU. Rời khỏi đây sẽ mất các điểm chưa lưu. Bạn có chắc muốn rời đi không?');
      if (!ok) return;
      setHasUnsavedGrades(false);
    }
    if (subTab === 'week' && hasUnsavedClassNote && tab !== 'week') {
      const ok = window.confirm('Bạn có nhận xét chung của lớp vừa nhập CHƯA LƯU. Rời khỏi đây sẽ mất dữ liệu chưa lưu. Bạn có chắc muốn rời đi không?');
      if (!ok) return;
      setHasUnsavedClassNote(false);
    }
    setSubTab(tab);
  };

  // Action: Export Student List to Excel
  const handleExportStudentsExcel = () => {
    if (classStudents.length === 0) {
      alert('Lớp chưa có học sinh để xuất file! Hệ thống sẽ tải file mẫu để thầy cô điền dữ liệu.');
      handleExportSampleExcel();
      return;
    }
    const dataRows = sortedStudents.map((st, idx) => ({
      STT: idx + 1,
      'Mã học sinh': st.code,
      'Họ và tên': st.name,
      'Ngày sinh': st.dob || '',
      'Giới tính': st.gender || '',
      'Ghi chú': st.note || '',
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataRows);
    worksheet['!cols'] = [
      { wch: 8 },
      { wch: 15 },
      { wch: 25 },
      { wch: 15 },
      { wch: 12 },
      { wch: 20 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Danh_sach_lop');
    const fileName = `Danh_Sach_Lop_${currentClass?.name?.replace(/[^a-zA-Z0-9]/g, '_') || 'Lop'}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  };

  // Action: Export per-week attendance + nhận xét report (1 sheet "Tổng hợp" gộp tất cả các
  // tuần đã có dữ liệu + 1 sheet riêng cho mỗi tuần từ 1 đến tuần hiện tại) — đúng theo mẫu
  // báo cáo thật giáo viên đang dùng (Lớp/Năm học/Tuần/Từ ngày/Đến ngày + bảng STT/Mã HS/
  // Họ và tên/Điểm danh/Đánh giá/Nhận xét), không phải nhận xét mẫu theo xếp loại điểm.
  const ATTENDANCE_STATUS_LABEL: Record<string, string> = {
    present: 'Có mặt',
    excused: 'Vắng',
    unexcused: 'Vắng',
  };

  const handleExportStudentCommentsExcel = async () => {
    if (!currentClassId || classStudents.length === 0) {
      alert('Lớp chưa có học sinh để xuất file!');
      return;
    }
    setIsExportingComments(true);
    try {
      const lastWeek = Math.max(1, currentWeek || 1);
      const weekNumbers = Array.from({ length: lastWeek }, (_, i) => i + 1);

      const weeksRaw = await Promise.all(
        weekNumbers.map((w) =>
          Promise.all([getWeekAttendance(currentClassId, w), getWeekEvaluations(currentClassId, w)])
        )
      );

      const students = sortedStudents;
      const workbook = XLSX.utils.book_new();

      // Gộp dữ liệu từng tuần theo học sinh, cho sheet Tổng hợp
      const summaryAttendanceByStudent: Record<string, string[]> = {};
      const summaryRankByStudent: Record<string, string[]> = {};
      const summaryNoteByStudent: Record<string, string[]> = {};
      students.forEach((st) => {
        summaryAttendanceByStudent[st.id] = [];
        summaryRankByStudent[st.id] = [];
        summaryNoteByStudent[st.id] = [];
      });

      weekNumbers.forEach((w, i) => {
        const [attMap, evalMap] = weeksRaw[i];
        const weekRec = weeksData[`${currentClassId}_${w}`];

        const weekRows = students.map((st, idx) => {
          const att = attMap[st.id];
          const statusLabel = att ? ATTENDANCE_STATUS_LABEL[att.status] || '' : '';
          const ev = evalMap[st.id];
          const note = ev?.comment || '';
          const rank = ev?.rank || '';
          if (statusLabel) summaryAttendanceByStudent[st.id].push(`Tuần ${w}: ${statusLabel}`);
          if (rank) summaryRankByStudent[st.id].push(`Tuần ${w}: ${rank}`);
          if (note.trim()) summaryNoteByStudent[st.id].push(`Tuần ${w}: ${note.trim()}`);
          return {
            STT: idx + 1,
            'Mã học sinh': st.code,
            'Họ và tên': st.name,
            'Điểm danh': statusLabel,
            'Đánh giá': rank,
            'Nhận xét': note,
          };
        });

        const weekSheetData: any[][] = [
          ['Lớp', currentClass?.name || ''],
          ['Năm học', currentYear || ''],
          ['Tuần', `Tuần ${w}`],
          ['Từ ngày', weekRec?.start || ''],
          ['Đến ngày', weekRec?.end || ''],
          ['STT', 'Mã học sinh', 'Họ và tên', 'Điểm danh', 'Đánh giá', 'Nhận xét'],
          ...weekRows.map((r) => [r.STT, r['Mã học sinh'], r['Họ và tên'], r['Điểm danh'], r['Đánh giá'], r['Nhận xét']]),
        ];
        const weekSheet = XLSX.utils.aoa_to_sheet(weekSheetData);
        weekSheet['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 24 }, { wch: 12 }, { wch: 10 }, { wch: 50 }];
        XLSX.utils.book_append_sheet(workbook, weekSheet, `Tuan_${w}`);
      });

      const summaryRows = students.map((st, idx) => [
        idx + 1,
        st.code,
        st.name,
        summaryAttendanceByStudent[st.id].join('\n'),
        summaryRankByStudent[st.id].join('\n'),
        summaryNoteByStudent[st.id].join('\n'),
      ]);
      const summarySheetData: any[][] = [
        ['Lớp', currentClass?.name || ''],
        ['Năm học', currentYear || ''],
        ['Tổng hợp đến', `Tuần ${lastWeek}`],
        ['STT', 'Mã học sinh', 'Họ và tên', 'Điểm danh', 'Đánh giá', 'Nhận xét'],
        ...summaryRows,
      ];
      const summarySheet = XLSX.utils.aoa_to_sheet(summarySheetData);
      summarySheet['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 24 }, { wch: 40 }, { wch: 10 }, { wch: 50 }];
      // Chèn sheet Tổng hợp lên đầu danh sách sheet
      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Tổng hợp');
      workbook.SheetNames.unshift(workbook.SheetNames.pop() as string);

      const fileName = `bao_cao_${(currentClass?.name || 'Lop').replace(/[\\/:*?"<>|]/g, '_')}_tuan_1_den_${lastWeek}.xlsx`;
      XLSX.writeFile(workbook, fileName);
    } catch (err: any) {
      alert(`Không thể xuất file báo cáo: ${err.message || err}`);
    } finally {
      setIsExportingComments(false);
    }
  };

  // Action: Export Sample Template Excel (Ảnh 2)
  const handleExportSampleExcel = () => {
    const sampleRows = [
      {
        'Mã học sinh': 'HS01',
        'Họ và tên': 'Nguyễn Văn An',
        'Ngày sinh': '15/04/2016',
        'Giới tính': 'Nam',
        'Ghi chú': 'Lớp trưởng',
      },
      {
        'Mã học sinh': 'HS02',
        'Họ và tên': 'Trần Thị Mai',
        'Ngày sinh': '20/09/2016',
        'Giới tính': 'Nữ',
        'Ghi chú': '',
      },
      {
        'Mã học sinh': 'HS03',
        'Họ và tên': 'Lê Hoàng Long',
        'Ngày sinh': '08/11/2016',
        'Giới tính': 'Nam',
        'Ghi chú': '',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    worksheet['!cols'] = [
      { wch: 16 },
      { wch: 26 },
      { wch: 16 },
      { wch: 14 },
      { wch: 20 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Mau_Hoc_Sinh');
    const classNameClean = currentClass?.name?.replace(/[^a-zA-Z0-9]/g, '_') || 'Lop';
    XLSX.writeFile(workbook, `Mau_Danh_Sach_Hoc_Sinh_${classNameClean}.xlsx`);
  };

  // Action: Import Students from Excel file (Ảnh 2)
  const handleImportExcelFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input so same file can be re-selected if edited
    e.target.value = '';

    // Xác định chính xác lớp học mục tiêu
    const targetClass =
      currentClass ||
      (currentClassId ? visibleClassesInCurrentYear.find((c) => c.id === currentClassId) : null) ||
      visibleClassesInCurrentYear[0];

    if (!targetClass) {
      alert('Chưa có lớp học được chọn! Vui lòng tạo lớp học trước khi nhập danh sách học sinh.');
      return;
    }

    const targetClassId = targetClass.id;

    // Validate size (max 2 MB)
    if (file.size > 2 * 1024 * 1024) {
      alert('File quá lớn! Dung lượng file tối đa là 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const buffer = evt.target?.result;
        if (!buffer) {
          alert('Không thể đọc nội dung file Excel!');
          return;
        }

        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        if (!worksheet) {
          alert('File Excel không có trang tính (Sheet)!');
          return;
        }

        // Tự động tìm dòng tiêu đề (Header row) - phòng trường hợp file có dòng tiêu đề trường/lớp ở các dòng 1, 2, 3
        const rawSheetData = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1, defval: '' });
        let headerRowIndex = 0;
        for (let r = 0; r < Math.min(rawSheetData.length, 10); r++) {
          const rowArr = (rawSheetData[r] || []).map((c: any) => String(c).trim().toLowerCase());
          const hasName = rowArr.some((c: string) => c.includes('họ') || c.includes('tên') || c.includes('name'));
          const hasCodeOrStt = rowArr.some(
            (c: string) => c.includes('mã') || c.includes('stt') || c.includes('code') || c.includes('ngày sinh')
          );
          if (hasName || hasCodeOrStt) {
            headerRowIndex = r;
            break;
          }
        }

        // Convert worksheet to JSON rows từ dòng tiêu đề tìm được
        const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, {
          range: headerRowIndex,
          defval: '',
        });

        if (!rawRows || rawRows.length === 0) {
          alert('File Excel trống, không có dòng dữ liệu học sinh nào!');
          return;
        }

        // Limit to 200 students as per prompt in image 2
        const rows = rawRows.slice(0, 200);
        const newStudents: StudentRecord[] = [];
        const existingClassStudents = studentsData.filter((s) => s.classId === targetClassId);
        let startIdx = existingClassStudents.length + 1;

        for (const row of rows) {
          const keys = Object.keys(row);
          const findVal = (keywords: string[]) => {
            const matchedKey = keys.find((k) => {
              const lower = k.trim().toLowerCase();
              return keywords.some((kw) => lower.includes(kw));
            });
            return matchedKey ? String(row[matchedKey] ?? '').trim() : '';
          };

          // Hỗ trợ cả 2 trường hợp: 1 cột Họ và tên HOẶC tách 2 cột (Họ đệm + Tên)
          const hoDemKey = keys.find((k) => {
            const l = k.trim().toLowerCase();
            return (
              l.includes('họ đệm') ||
              l.includes('họ và đệm') ||
              l.includes('họ và tên đệm') ||
              l.includes('họ và chữ đệm') ||
              l.includes('họ lót') ||
              l === 'họ' ||
              l === 'ho'
            );
          });

          const tenKey = keys.find((k) => {
            const l = k.trim().toLowerCase();
            return (
              l === 'tên' ||
              l === 'ten' ||
              l === 'tên hs' ||
              l === 'tên học sinh' ||
              l.endsWith(' tên')
            ) && k !== hoDemKey;
          });

          let name = '';
          if (hoDemKey && tenKey && row[hoDemKey] && row[tenKey]) {
            name = `${String(row[hoDemKey]).trim()} ${String(row[tenKey]).trim()}`.trim();
          }
          if (!name) {
            name = findVal([
              'họ và tên',
              'họ và tên học sinh',
              'họ tên',
              'ho va ten',
              'ho ten',
              'họ và tên hs',
              'full name',
              'tên',
              'ten',
              'name',
            ]);
          }

          if (!name) continue; // Bắt buộc phải có họ và tên

          let code = findVal([
            'mã học sinh',
            'mã định danh',
            'mã hs',
            'ma hoc sinh',
            'ma dinh danh',
            'ma hs',
            'code',
            'số định danh',
            'so dinh danh',
          ]);
          if (!code) {
            code = `HS${startIdx < 10 ? '0' + startIdx : startIdx}`;
            startIdx++;
          }

          // Xử lý ngày sinh đa định dạng (Date object, serial number, dd/mm/yyyy, yyyy-mm-dd)
          const dobKey = keys.find((k) => {
            const l = k.trim().toLowerCase();
            return l.includes('ngày sinh') || l.includes('ngay sinh') || l.includes('dob') || l.includes('birth');
          });

          let dob = '';
          if (dobKey && row[dobKey] !== undefined && row[dobKey] !== '') {
            const rawVal = row[dobKey];
            if (rawVal instanceof Date) {
              dob = rawVal.toISOString().split('T')[0];
            } else if (typeof rawVal === 'number' && rawVal > 1000) {
              try {
                const dateObj = XLSX.SSF.parse_date_code(rawVal);
                if (dateObj) {
                  const yyyy = dateObj.y;
                  const mm = String(dateObj.m).padStart(2, '0');
                  const dd = String(dateObj.d).padStart(2, '0');
                  dob = `${yyyy}-${mm}-${dd}`;
                }
              } catch {}
            } else {
              const str = String(rawVal).trim();
              if (str.includes('/')) {
                const parts = str.split('/');
                if (parts.length === 3) {
                  const d = parts[0].padStart(2, '0');
                  const m = parts[1].padStart(2, '0');
                  const y = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
                  dob = `${y}-${m}-${d}`;
                }
              } else if (str.includes('-')) {
                const parts = str.split('-');
                if (parts.length === 3) {
                  if (parts[0].length === 4) {
                    dob = str;
                  } else {
                    const d = parts[0].padStart(2, '0');
                    const m = parts[1].padStart(2, '0');
                    const y = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
                    dob = `${y}-${m}-${d}`;
                  }
                }
              } else if (/^\d{8}$/.test(str)) {
                if (parseInt(str.substring(0, 4), 10) > 1900) {
                  dob = `${str.substring(0, 4)}-${str.substring(4, 6)}-${str.substring(6, 8)}`;
                } else {
                  dob = `${str.substring(4, 8)}-${str.substring(2, 4)}-${str.substring(0, 2)}`;
                }
              }
            }
          }

          // Xử lý giới tính (hỗ trợ cả cột chung 'Giới tính' và 2 cột riêng 'Nam' / 'Nữ')
          let gender = '';
          const namCol = keys.find((k) => k.trim().toLowerCase() === 'nam');
          const nuCol = keys.find((k) => k.trim().toLowerCase() === 'nữ' || k.trim().toLowerCase() === 'nu');
          if (namCol && nuCol) {
            const vNu = String(row[nuCol] || '').trim().toLowerCase();
            const vNam = String(row[namCol] || '').trim().toLowerCase();
            if (vNu === 'x' || vNu === '1' || vNu === 'v') gender = 'Nữ';
            else if (vNam === 'x' || vNam === '1' || vNam === 'v') gender = 'Nam';
          }
          if (!gender) {
            const gVal = findVal(['giới tính', 'gioi tinh', 'gender', 'phái']).toLowerCase();
            if (gVal.includes('nam') || gVal === 'm' || gVal === 'male' || gVal === '1') gender = 'Nam';
            else if (gVal.includes('nữ') || gVal.includes('nu') || gVal === 'f' || gVal === 'female' || gVal === '0')
              gender = 'Nữ';
          }

          const note = findVal(['ghi chú', 'ghi chu', 'note']);

          newStudents.push({
            id: `st_${Date.now()}_${newStudents.length + 1}_${Math.random().toString(36).substring(2, 6)}`,
            classId: targetClassId,
            code,
            name,
            dob,
            gender: (gender as 'Nam' | 'Nữ') || '',
            note,
            attendance: 'present',
            stars: 0,
            speeches: 0,
            orderIndex: existingClassStudents.length + newStudents.length + 1,
          });
        }

        if (newStudents.length === 0) {
          alert('Không tìm thấy dữ liệu học sinh hợp lệ! File cần có cột "Họ và tên" (và "Mã học sinh").');
          return;
        }

        // Tự động khôi phục các học sinh từng bị mất mã lớp (classId rỗng) vào lớp này
        const cleanedExisting = studentsData.map((s) => {
          if (!s.classId || s.classId === '') {
            return { ...s, classId: targetClassId };
          }
          return s;
        });

        // 1. Cập nhật state
        setStudentSortType('default');
        setGradeSortType('default');
        setCurrentView('detail');
        setSubTab('student');
        setCurrentClassId(targetClassId);
        if (onSelectClassExternal) onSelectClassExternal(targetClassId);

        // 2. Lưu vào Supabase qua studentsService.upsertStudents. KHONG duoc fabricate 1 ngay
        // sinh gia dinh khi file khong co/khong doc duoc cot Ngay sinh - truoc day gan cung
        // '2016-01-01' cho MOI dong khong parse duoc khien hang chuc hoc sinh bi ghi CUNG 1
        // ngay sinh that vao DB (giao vien tuong he thong loi), gio de trong (null that su).
        const missingDobCount = newStudents.filter((s) => !s.dob).length;
        await upsertStudents(
          targetClassId,
          newStudents.map((s) => ({
            code: s.code,
            name: s.name,
            // KHONG bia gioi tinh "Nam" khi file khong doc duoc cot Gioi tinh - cung loi y het
            // dob o tren, de trong that su thay vi ghi nham 1 gioi tinh khong co that vao DB.
            gender: (s.gender as 'Nam' | 'Nữ') || undefined,
            dob: s.dob || undefined,
            notes: s.note,
          }))
        );
        await fetchStudents(targetClassId);

        // 3. Đóng modal và thông báo thành công
        setShowImportExcelModal(false);
        alert(
          `✅ Đã nhập thành công ${newStudents.length} học sinh vào lớp ${targetClass.name}!` +
            (missingDobCount > 0
              ? `\n⚠️ ${missingDobCount} học sinh không đọc được ngày sinh từ file (cột "Ngày sinh" trống hoặc sai định dạng) - vui lòng vào sửa thủ công, KHÔNG phải tất cả cùng 1 ngày sinh thật.`
              : '')
        );

        // 4. Phát sự kiện đồng bộ
        window.dispatchEvent(new CustomEvent('qllh_data_updated', { detail: { source: 'ClassroomManager' } }));
      } catch (err) {
        console.error('Import excel error:', err);
        alert('Đã xảy ra lỗi khi đọc file Excel! Vui lòng kiểm tra file đúng định dạng .xlsx hoặc .xls.');
      }
    };

    reader.readAsArrayBuffer(file);
  };

  // Action: Export Grades to Excel
  const handleExportGradesExcel = () => {
    if (classStudents.length === 0) {
      alert('Lớp chưa có học sinh để xuất bảng điểm!');
      return;
    }
    const dataRows = sortedGradeStudents.map((st, idx) => {
      const key = `${st.id}_${currentTerm}`;
      const keyCode = st.code ? `${st.code}_${currentTerm}` : '';
      const rec = gradeData[key] || (keyCode ? gradeData[keyCode] : null) || { lt: '', th: '', total: '', rank: '' };
      return {
        STT: idx + 1,
        'Mã HS': st.code,
        'Họ và tên': st.name,
        'Điểm Lý Thuyết': rec.lt,
        'Điểm Thực Hành': rec.th,
        'Tổng Điểm': rec.total,
        'Xếp Loại': rec.rank,
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataRows);
    const workbook = XLSX.utils.book_new();
    const sheetName = currentTerm === 'hk1' ? 'Diem_Hoc_Ky_1' : 'Diem_Cuoi_Nam';
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    const fileName = `Bang_Diem_${currentClass?.name?.replace(/[^a-zA-Z0-9]/g, '_')}_${currentTerm}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  };

  // Action: Add Academic Year (tạo thật trên server, bảng school_years)
  const handleAddYear = async () => {
    if (!newYearInput.trim()) return;
    const trimmed = newYearInput.trim();
    if (yearsData.includes(trimmed)) {
      setCurrentYear(trimmed);
      setNewYearInput('');
      setShowAddYearModal(false);
      return;
    }
    try {
      const created = await createSchoolYear(trimmed);
      setYearNameToId((prev) => ({ ...prev, [created.name]: created.id }));
      setYearsData((prev) => [...prev, created.name]);
      setCurrentYear(created.name);
      setNewYearInput('');
      setShowAddYearModal(false);
    } catch (err: any) {
      alert(`Không thể tạo năm học mới: ${err.message || 'Có thể bạn không có quyền (chỉ Quản trị viên được tạo năm học mới)'}`);
    }
  };

  // Action: Delete Academic Year - xóa thật toàn bộ lớp (và học sinh/điểm/điểm danh kèm theo) của năm học này trên server
  const handleDeleteCurrentYear = async (yearToDelete?: string) => {
    const targetYear = yearToDelete || currentYear;
    if (yearsData.length <= 1) {
      alert('Không thể xóa năm học duy nhất! Vui lòng tạo thêm năm học khác trước khi xóa năm học này.');
      return;
    }
    const classesInYear = classesData.filter((c) => c.year === targetYear);
    const confirmed = confirm(
      `Xác nhận xóa NĂM HỌC ${targetYear}?\n\n` +
      `- Số lớp trong năm học này: ${classesInYear.length} lớp\n` +
      `- Toàn bộ lớp học, học sinh, điểm danh và bảng điểm thuộc năm học ${targetYear} sẽ bị xóa vĩnh viễn trên máy chủ.\n\n` +
      `Bạn có chắc chắn muốn xóa không?`
    );
    if (!confirmed) return;

    try {
      await Promise.all(classesInYear.map((c) => deleteClass(c.id)));
    } catch (err: any) {
      alert(`Có lỗi khi xóa một số lớp: ${err.message || 'Lỗi không xác định'}. Vui lòng tải lại trang và thử lại.`);
    }

    // Truoc day chi xoa CAC LOP cua nam hoc nay roi dung lai - neu nam hoc nay la nam hoc THAT
    // (co dong trong bang school_years) thi dong do van con nguyen, khien tab nam hoc khong bien
    // mat khoi danh sach du da bam "xoa" (giao vien tuong nut xoa khong hoat dong). Phai xoa
    // luon dong school_years that thi tab moi thuc su bien mat.
    const yearIdToDelete = yearNameToId[targetYear];
    if (yearIdToDelete) {
      try {
        await deleteSchoolYear(yearIdToDelete);
      } catch (err: any) {
        alert(`Đã xóa lớp nhưng không xóa được năm học: ${err.message || 'Có thể bạn không có quyền (chỉ Quản trị viên được xóa năm học)'}`);
      }
    }

    await fetchSchoolYears();
    await fetchClasses();

    const nextYear = yearsData.find((y) => y !== targetYear) || Object.keys(yearNameToId)[0];
    setCurrentYear(nextYear || targetYear);
    setCurrentClassId('');
    if (onSelectClassExternal) onSelectClassExternal('');
    setCurrentView('list');
    window.dispatchEvent(new Event('qllh_data_updated'));
  };

  // Calculate attendance summary for current week
  const presentWeekCount = classStudents.filter((s: StudentRecord) => {
    const key = `${s.id}_${currentWeek}`;
    return evalData[key]?.status === 'Có mặt';
  }).length;
  const absentWeekCount = classStudents.filter((s: StudentRecord) => {
    const key = `${s.id}_${currentWeek}`;
    return evalData[key]?.status === 'Vắng';
  }).length;

  const goodRankCount = classStudents.filter((s: StudentRecord) => {
    const key = `${s.id}_${currentWeek}`;
    return evalData[key]?.rank === 'Tốt';
  }).length;
  // Truoc day o chi dem rank "Tot" nen giao vien cham "Kha/Trung binh/Yeu" hoac chi ghi nhan
  // xet (khong chon rank) van bi bao nham "Chua co danh gia tuan nay" du da luu that.
  const evaluatedWeekCount = classStudents.filter((s: StudentRecord) => {
    const key = `${s.id}_${currentWeek}`;
    const rec = evalData[key];
    return !!(rec?.rank || rec?.note?.trim());
  }).length;

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 antialiased">
      {/* Student Mode Notice Banner */}
      {!canManage && (
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-center justify-between text-xs text-amber-900 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-sm">Chế độ xem Học sinh · Quản lý lớp học</p>
              <p className="text-amber-700">
                Bạn đang ở chế độ xem thông tin thời khóa biểu, danh sách lớp và điểm số. Quyền chỉnh sửa thuộc về Thầy cô.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 1: TAB CLASS LIST (DANH SÁCH LỚP HỌC & THỜI KHÓA BIỂU) */}
      {/* ======================================================== */}
      {currentView === 'list' && (
        <div className="space-y-8 animate-fadeIn">
          {/* Top navigation row */}
          <div>
            {onBackToHome && (
              <button
                onClick={onBackToHome}
                className="text-slate-500 text-sm font-medium hover:text-blue-600 flex items-center gap-1.5 mb-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> <span>Trang chủ</span>
              </button>
            )}
            <h2 className="text-3xl font-black text-slate-900 tracking-tight">Quản lý lớp học</h2>
          </div>

          {/* Thời khóa biểu cá nhân (theo năm học - 1 tuần dạy lớp nào buổi nào) */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#eef2ff] via-[#eaf2ff] to-[#dbeafe] p-6 shadow-[0_4px_0_0_rgba(0,0,0,0.06)] border-2 border-[#93c5fd] rounded-3xl">
            <span className="anim-float absolute top-3 right-6 text-xl opacity-50 select-none pointer-events-none">📅</span>
            <span className="anim-sparkle absolute bottom-3 right-16 text-lg opacity-40 select-none pointer-events-none">✨</span>
            <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h3 className="font-extrabold text-[#1d4ed8] text-lg flex items-center gap-2.5">
                <span className="anim-wiggle-hover w-9 h-9 rounded-2xl bg-gradient-to-br from-[#60a5fa] to-[#1d4ed8] text-white flex items-center justify-center shadow-[0_2px_0_0_rgba(0,0,0,0.2)]">
                  <Calendar className="w-4.5 h-4.5" />
                </span>
                <span>🗓️ Thời khóa biểu cá nhân</span>
              </h3>
              <div className="flex items-center gap-2">
                {canManage && yearNameToId[currentYear] && (
                  <button
                    onClick={handleClearTimetable}
                    disabled={!isTimetableLoaded}
                    className="inline-flex items-center gap-1.5 text-xs bg-white hover:bg-rose-50 text-rose-600 border-2 border-rose-200 px-3 py-1.5 rounded-full font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa toàn bộ</span>
                  </button>
                )}
              {!isTimetableLoaded ? (
                <span className="inline-flex items-center gap-1.5 text-xs bg-white text-slate-600 border-2 border-slate-300 px-3 py-1.5 rounded-full font-bold">
                  <Clock className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang tải thời khóa biểu...</span>
                </span>
              ) : timetableSaveState === 'saving' ? (
                <span className="inline-flex items-center gap-1.5 text-xs bg-amber-50 text-amber-700 border-2 border-amber-300 px-3 py-1.5 rounded-full font-bold">
                  <Clock className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang lưu...</span>
                </span>
              ) : timetableSaveState === 'error' ? (
                <span className="inline-flex items-center gap-1.5 text-xs bg-rose-50 text-rose-700 border-2 border-rose-300 px-3 py-1.5 rounded-full font-bold">
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Lưu lỗi, thử lại</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs bg-emerald-50 text-emerald-700 border-2 border-emerald-300 px-3 py-1.5 rounded-full font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{timetableSaveState === 'saved' ? 'Đã lưu' : 'Tự động lưu khi gõ'}</span>
                </span>
              )}
              </div>
            </div>

            <div className="relative overflow-x-auto">
              <table className="border-collapse text-center text-sm font-medium text-slate-700 w-full max-w-4xl mx-auto rounded-2xl overflow-hidden shadow-[0_4px_0_0_rgba(0,0,0,0.06)] border-2 border-[#93c5fd]">
                <thead>
                  <tr className="bg-gradient-to-r from-[#60a5fa] to-[#1d4ed8] text-white uppercase text-xs tracking-wider">
                    <th className="border border-[#93c5fd]/50 px-3 py-3 w-14 font-extrabold">STT</th>
                    <th className="border border-[#93c5fd]/50 px-3 py-3 w-24 font-extrabold">BUỔI</th>
                    <th className="border border-[#93c5fd]/50 px-4 py-3 font-extrabold">Thứ 2</th>
                    <th className="border border-[#93c5fd]/50 px-4 py-3 font-extrabold">Thứ 3</th>
                    <th className="border border-[#93c5fd]/50 px-4 py-3 font-extrabold">Thứ 4</th>
                    <th className="border border-[#93c5fd]/50 px-4 py-3 font-extrabold">Thứ 5</th>
                    <th className="border border-[#93c5fd]/50 px-4 py-3 font-extrabold">Thứ 6</th>
                  </tr>
                </thead>
                <tbody>
                  {/* SÁNG (Tiết 1 -> 4) */}
                  {[0, 1, 2, 3].map((periodIdx) => (
                    <tr key={`morning_${periodIdx}`} className="bg-white hover:bg-blue-50/60 transition-colors">
                      <td className="border border-[#bfdbfe] py-2.5 font-extrabold text-[#1d4ed8]">{periodIdx + 1}</td>
                      {periodIdx === 0 && (
                        <td
                          className="border border-[#bfdbfe] py-2.5 font-extrabold text-[#1d4ed8] bg-gradient-to-b from-[#dbeafe] to-[#eaf2ff]"
                          rowSpan={4}
                        >
                          ☀️ SÁNG
                        </td>
                      )}
                      {[0, 1, 2, 3, 4].map((dayIdx) => (
                        <td key={`cell_${periodIdx}_${dayIdx}`} className="border border-[#bfdbfe] p-1">
                          <input
                            type="text"
                            value={timetable[periodIdx]?.[dayIdx] || ''}
                            onChange={(e) => handleTimetableChange(periodIdx, dayIdx, e.target.value)}
                            disabled={!canManage || !isTimetableLoaded}
                            className={`w-full py-1.5 px-2 text-center text-xs font-semibold rounded-lg outline-none transition-colors ${
                              timetable[periodIdx]?.[dayIdx]
                                ? 'bg-gradient-to-br from-blue-100 to-blue-200 text-blue-900 font-extrabold shadow-xs'
                                : 'bg-transparent text-slate-500'
                            } ${canManage ? 'focus:bg-blue-100 focus:ring-2 focus:ring-blue-400 cursor-text' : 'cursor-default'}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}

                  {/* CHIỀU (Tiết 5 -> 7) */}
                  {[4, 5, 6].map((periodIdx, i) => (
                    <tr key={`afternoon_${periodIdx}`} className="bg-amber-50/40 hover:bg-amber-100/60 transition-colors">
                      <td className="border border-[#fde68a] py-2.5 font-extrabold text-amber-700">{periodIdx + 1}</td>
                      {i === 0 && (
                        <td
                          className="border border-[#fde68a] py-2.5 font-extrabold text-amber-800 bg-gradient-to-b from-amber-100 to-amber-50"
                          rowSpan={3}
                        >
                          🌇 CHIỀU
                        </td>
                      )}
                      {[0, 1, 2, 3, 4].map((dayIdx) => (
                        <td key={`cell_${periodIdx}_${dayIdx}`} className="border border-[#fde68a] p-1">
                          <input
                            type="text"
                            value={timetable[periodIdx]?.[dayIdx] || ''}
                            onChange={(e) => handleTimetableChange(periodIdx, dayIdx, e.target.value)}
                            disabled={!canManage || !isTimetableLoaded}
                            className={`w-full py-1.5 px-2 text-center text-xs font-semibold rounded-lg outline-none transition-colors ${
                              timetable[periodIdx]?.[dayIdx]
                                ? 'bg-gradient-to-br from-amber-100 to-amber-200 text-amber-900 font-extrabold shadow-xs'
                                : 'bg-transparent text-slate-500'
                            } ${canManage ? 'focus:bg-amber-100 focus:ring-2 focus:ring-amber-400 cursor-text' : 'cursor-default'}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Stat Cards (3 cards) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="group relative bg-gradient-to-br from-blue-100 via-[#eaf2ff] to-indigo-100 border-2 border-[#60a5fa] rounded-3xl p-5 shadow-[0_4px_0_0_rgba(0,0,0,0.06)] hover:shadow-[0_8px_16px_-4px_rgba(0,0,0,0.15)] hover:-translate-y-1 transition-all duration-200 flex items-center justify-between overflow-hidden">
              <span className="anim-float absolute top-2 right-20 text-lg opacity-50 select-none pointer-events-none">📌</span>
              <div>
                <p className="text-xs text-[#1d4ed8] font-extrabold uppercase mb-1">📅 NĂM HỌC HIỆN TẠI</p>
                <div className="flex items-center gap-2">
                  <select
                    value={currentYear}
                    onChange={(e) => setCurrentYear(e.target.value)}
                    className="text-2xl font-black text-[#1d4ed8] bg-transparent outline-none cursor-pointer"
                  >
                    {yearsDataForCurrentSelector.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="w-14 h-14 bg-gradient-to-br from-[#60a5fa] to-[#1d4ed8] rounded-2xl flex items-center justify-center text-white text-xl shadow-[0_3px_0_0_rgba(0,0,0,0.2)] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                <Calendar className="w-6 h-6" />
              </div>
            </div>

            <div className="group relative bg-gradient-to-br from-emerald-100 via-[#eafff4] to-green-100 border-2 border-[#34d399] rounded-3xl p-5 shadow-[0_4px_0_0_rgba(0,0,0,0.06)] hover:shadow-[0_8px_16px_-4px_rgba(0,0,0,0.15)] hover:-translate-y-1 transition-all duration-200 flex items-center justify-between overflow-hidden">
              <span className="anim-sparkle absolute top-2 right-20 text-lg opacity-50 select-none pointer-events-none">🏫</span>
              <div>
                <p className="text-xs text-[#047857] font-extrabold uppercase mb-1">🏫 TỔNG SỐ LỚP</p>
                <p className="text-2xl font-black text-[#047857]">{filteredClasses.length}</p>
              </div>
              <div className="w-14 h-14 bg-gradient-to-br from-[#34d399] to-[#047857] rounded-2xl flex items-center justify-center text-white text-xl shadow-[0_3px_0_0_rgba(0,0,0,0.2)] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                <Users className="w-6 h-6" />
              </div>
            </div>

            <div className="group relative bg-gradient-to-br from-amber-100 via-[#fff7e8] to-yellow-100 border-2 border-[#fbbf24] rounded-3xl p-5 shadow-[0_4px_0_0_rgba(0,0,0,0.06)] hover:shadow-[0_8px_16px_-4px_rgba(0,0,0,0.15)] hover:-translate-y-1 transition-all duration-200 flex items-center justify-between overflow-hidden">
              <span className="anim-float absolute top-2 right-20 text-lg opacity-50 select-none pointer-events-none" style={{ animationDelay: '0.5s' }}>🎓</span>
              <div>
                <p className="text-xs text-[#b45309] font-extrabold uppercase mb-1">🎓 TỔNG HỌC SINH</p>
                <p className="text-2xl font-black text-[#b45309]">{currentYearStudentsCount}</p>
              </div>
              <div className="w-14 h-14 bg-gradient-to-br from-[#fbbf24] to-[#b45309] rounded-2xl flex items-center justify-center text-white text-xl shadow-[0_3px_0_0_rgba(0,0,0,0.2)] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                <GraduationCap className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Action Header for Classes Grid */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-200 pb-4 gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h3 className="font-black text-slate-900 text-2xl tracking-tight">{currentYear}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-4">
                {canManage && (
                  <button
                    onClick={handleOpenCreateClassModal}
                    className="group relative overflow-hidden px-5 py-2.5 bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] hover:from-[#2563eb] hover:to-[#1e3a8a] text-white rounded-2xl text-sm font-extrabold flex items-center gap-2 transition-all shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 cursor-pointer"
                  >
                    <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                    <Plus className="relative w-4 h-4" /> <span className="relative">➕ Tạo lớp mới</span>
                  </button>
                )}
              </div>
            </div>

            {isRealAdmin && (
              <button
                onClick={() => handleDeleteCurrentYear(currentYear)}
                className="text-slate-400 hover:text-red-500 transition-colors p-2.5 bg-white border border-slate-200 rounded-xl shadow-2xs cursor-pointer self-start sm:self-end"
                title="Xóa năm học này"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Classes Cards Grid / Empty State */}
          {filteredClasses.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-10 text-center space-y-4 shadow-2xs">
              <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto text-3xl shadow-xs">
                🏫
              </div>
              <div className="max-w-md mx-auto">
                <h4 className="text-base font-bold text-slate-800">
                  Chưa có lớp học nào do bạn tạo trong năm học {currentYear}
                </h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Hệ thống phân quyền độc lập: Mỗi tài khoản giáo viên chỉ nhìn thấy và quản lý những lớp học do chính mình tạo ra. Dữ liệu điểm số và học sinh hoàn toàn bảo mật theo tài khoản.
                </p>
              </div>
              {canManage && (
                <button
                  onClick={handleOpenCreateClassModal}
                  className="px-5 py-2.5 bg-[#0070f3] hover:bg-blue-700 text-white font-bold text-sm rounded-xl shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Tạo lớp học đầu tiên của bạn
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 pb-4">
              {filteredClasses.map((cls: ClassItem) => {
                // `studentsData` chỉ được tải lazy cho đúng 1 lớp đang mở (currentClassId) nên không
                // thể dùng nó để đếm cho MỌI lớp trong danh sách - sẽ ra 0 hết trừ lớp đang mở.
                // Lớp đang mở: dùng số liệu "sống" (cập nhật ngay khi thêm/xóa học sinh).
                // Các lớp khác: dùng totalStudents đã tổng hợp sẵn từ Supabase khi tải danh sách lớp.
                const hsCount =
                  cls.id === currentClassId
                    ? studentsData.filter((s: StudentRecord) => s.classId === cls.id).length
                    : cls.totalStudents ?? 0;
                const gradeColor = getGradeAccentColor(cls.grade);
                return (
                  <div
                    key={cls.id}
                    className={`${gradeColor.cardBg} border-2 ${gradeColor.border} rounded-3xl p-5 shadow-[0_4px_0_0_rgba(0,0,0,0.06)] hover:shadow-[0_8px_16px_-4px_rgba(0,0,0,0.18)] hover:-translate-y-1.5 hover:scale-[1.02] transition-all duration-200 relative group overflow-hidden`}
                  >
                    {/* Icon trang tri rai rac, hien ro hon khi hover */}
                    <span className="anim-float absolute top-3 right-14 text-base opacity-40 group-hover:opacity-90 transition-opacity select-none pointer-events-none">
                      {gradeColor.deco[0]}
                    </span>
                    <span className="anim-sparkle absolute bottom-3 right-4 text-sm opacity-0 group-hover:opacity-70 transition-opacity select-none pointer-events-none">
                      {gradeColor.deco[1]}
                    </span>

                    {canManage && (
                      <div className="absolute top-4 right-4 flex gap-1.5 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenEditClassModal(cls);
                          }}
                          className="w-8 h-8 bg-white hover:bg-blue-50 text-slate-600 hover:text-[#0070f3] border border-slate-200 hover:border-blue-300 rounded-full flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                          title="Sửa lớp"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteClass(cls.id);
                          }}
                          className="w-8 h-8 bg-white hover:bg-rose-50 text-slate-600 hover:text-red-500 border border-slate-200 hover:border-rose-300 rounded-full flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                          title="Xóa lớp"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex justify-between items-start mb-4 pr-14 relative">
                      <div>
                        <h4 className="font-black text-slate-900 text-lg flex items-center gap-1.5">
                          <span className="transition-transform duration-300 group-hover:scale-125 group-hover:-rotate-6">{gradeColor.emoji}</span>
                          {cls.name}
                        </h4>
                        <div className="flex items-center gap-1.5 mt-1">
                          <p className={`text-xs font-bold uppercase px-2 py-0.5 rounded-full ${gradeColor.badgeBg} ${gradeColor.badgeText}`}>{cls.grade}</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mt-3 text-xs font-semibold text-slate-500">
                      <Users className={`w-3.5 h-3.5 ${gradeColor.iconText}`} />
                      <span>{hsCount} học sinh</span>
                      <span className="text-slate-300">·</span>
                      <span>Tuần {getRealWeekForClass(cls.id)}/35</span>
                    </div>

                    <div className="flex items-center justify-end mt-3">
                      <button
                        onClick={() => handleOpenClassDetail(cls.id)}
                        className={`relative overflow-hidden text-sm font-bold text-white ${gradeColor.button} px-4 py-2 rounded-lg ${gradeColor.buttonHover} transition-all shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 flex items-center gap-1.5 cursor-pointer`}
                      >
                        <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                        <span className="relative">Mở lớp</span>
                        <span className="relative text-xs font-mono">→</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add Year button */}
          {canManage && (
            <div>
              <button
                onClick={() => setShowAddYearModal(true)}
                className="px-5 py-2.5 border-2 border-dashed border-slate-300 text-slate-600 font-bold rounded-xl hover:border-blue-500 hover:text-blue-600 transition-all flex items-center gap-2 bg-white cursor-pointer"
              >
                <Plus className="w-4 h-4" /> + Thêm năm học
              </button>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 2: TAB CLASS DETAIL (BÊN TRONG LỚP HỌC VỚI 3 SUB-TABS) */}
      {/* ======================================================== */}
      {currentView === 'detail' && (
        <div className="space-y-6 animate-fadeIn pb-12">
          {/* Header & Sub-Tab Navigation Bar */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <button
                  onClick={() => {
                    setCurrentView('list');
                    if (onSelectClassExternal) {
                      onSelectClassExternal('');
                    }
                  }}
                  className="text-slate-900 font-bold hover:text-[#0070f3] flex items-center gap-2 mb-2 text-sm transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-slate-900" /> <span>Tất cả năm học / lớp</span>
                </button>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-950 uppercase tracking-tight">
                    NĂM HỌC {currentYear?.replace('-', ' – ') || '2026 – 2027'}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3 mt-1.5">
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-950 uppercase tracking-tight flex items-center gap-2">
                    <span>LỚP {currentClass?.name}</span>
                    <span className="font-extrabold text-slate-950 normal-case">
                      ( {classStudents.length} Học sinh )
                    </span>
                  </h3>
                </div>
              </div>

              {/* Dropdown chuyển lớp gọn gàng, không bị tràn khi có nhiều lớp */}
              {filteredClasses.length > 1 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-700 hidden sm:inline">Chuyển lớp:</span>
                  <div className="relative">
                    <select
                      value={currentClassId}
                      onChange={(e) => handleOpenClassDetail(e.target.value)}
                      className="py-1.5 pl-3 pr-8 text-xs font-bold text-[#0070f3] bg-white border border-blue-300 hover:border-blue-500 rounded-xl shadow-2xs outline-none cursor-pointer appearance-none transition-all"
                    >
                      {filteredClasses.map((cls: ClassItem) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name} ({cls.grade})
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#0070f3] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              )}
            </div>

            {/* Sub-tab Switcher buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleSubTabChange('week')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-extrabold transition-all duration-200 ${
                    subTab === 'week'
                      ? 'bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] text-white shadow-[0_3px_0_0_rgba(0,0,0,0.15)] scale-105'
                      : 'text-slate-700 bg-slate-100 hover:bg-blue-100 hover:text-blue-700'
                  }`}
                >
                  <Calendar className="w-4 h-4" />
                  <span>📅 Tuần</span>
                </button>
                <button
                  onClick={() => handleSubTabChange('student')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-extrabold transition-all duration-200 ${
                    subTab === 'student'
                      ? 'bg-gradient-to-r from-[#10b981] to-[#047857] text-white shadow-[0_3px_0_0_rgba(0,0,0,0.15)] scale-105'
                      : 'text-slate-700 bg-slate-100 hover:bg-emerald-100 hover:text-emerald-700'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>🧒 Học sinh</span>
                </button>
                <button
                  onClick={() => handleSubTabChange('grade')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-extrabold transition-all duration-200 ${
                    subTab === 'grade'
                      ? 'bg-gradient-to-r from-[#f59e0b] to-[#b45309] text-white shadow-[0_3px_0_0_rgba(0,0,0,0.15)] scale-105'
                      : 'text-slate-700 bg-slate-100 hover:bg-amber-100 hover:text-amber-700'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>🎯 Điểm</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (classStudents.length === 0) {
                    alert('Lớp chưa có học sinh nào để gọi tên ngẫu nhiên! Vui lòng thêm học sinh hoặc nhập file Excel trước.');
                    return;
                  }
                  setIsLocalRandomPickerOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-2xs transition-all active:scale-95 cursor-pointer"
                title="Quay bốc thăm học sinh ngẫu nhiên"
              >
                <Shuffle className="w-4 h-4" />
                <span>Gọi tên ngẫu nhiên</span>
              </button>
            </div>
          </div>

          {/* ==================================================== */}
          {/* SUB-TAB 1: TUẦN (QUẢN LÝ TUẦN, ĐIỂM DANH, ĐÁNH GIÁ) */}
          {/* ==================================================== */}
          {subTab === 'week' && (
            <div className="space-y-6">
              {/* Box 1: Week Selector & Date Management */}
              <div className="bg-white rounded-2xl p-6 shadow-2xs border border-slate-200">
                <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-4 border-b border-slate-100 pb-4 mb-5">
                  <h3 className="text-lg font-black text-[#0070f3] uppercase tracking-wide">
                    TUẦN {currentWeek}/35
                  </h3>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-2.5">
                      <label className="text-sm font-black text-slate-950 whitespace-nowrap">Từ ngày</label>
                      <input
                        type="date"
                        value={weekStartDate}
                        onChange={(e) => setWeekStartDate(e.target.value)}
                        disabled={!canManage}
                        className="border border-slate-300 bg-white rounded-xl px-3 py-2 outline-none focus:border-[#0070f3] text-sm font-black text-slate-950 w-[145px] transition shadow-2xs"
                      />
                    </div>
                    <div className="flex items-center gap-2.5">
                      <label className="text-sm font-black text-slate-950 whitespace-nowrap">Đến ngày</label>
                      <input
                        type="date"
                        value={weekEndDate}
                        onChange={(e) => setWeekEndDate(e.target.value)}
                        disabled={!canManage}
                        className="border border-slate-300 bg-white rounded-xl px-3 py-2 outline-none focus:border-[#0070f3] text-sm font-black text-slate-950 w-[145px] transition shadow-2xs"
                      />
                    </div>
                    {canManage && (
                      <div className="relative flex flex-col items-center">
                        <button
                          onClick={handleSaveWeekDates}
                          disabled={!weekDatesLoadedClassIds.has(currentClassId)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            saveWeekDateSuccess
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#0070f3] hover:bg-blue-700 text-white'
                          }`}
                        >
                          {saveWeekDateSuccess ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                          <span>{saveWeekDateSuccess ? 'Đã lưu' : 'Lưu'}</span>
                        </button>
                        {isAutoDateHint && (
                          <div className="absolute top-full mt-1 text-[11px] text-emerald-600 font-bold whitespace-nowrap">
                            <Sparkles className="w-3 h-3 inline mr-0.5" /> Đã tự tính
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* 35 Circular Week Selector Buttons */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {Array.from({ length: 35 }, (_, i) => i + 1).map((weekNum) => {
                    const isActive = weekNum === currentWeek;
                    const weekKey = `${currentClassId}_${weekNum}`;
                    const hasData = weeksData[weekKey] && (weeksData[weekKey].start || weeksData[weekKey].end);

                    return (
                      <button
                        key={weekNum}
                        onClick={() => setCurrentWeek(weekNum)}
                        className={`w-[40px] h-[40px] rounded-full flex flex-col justify-center items-center text-sm cursor-pointer transition border relative shrink-0 ${
                          isActive
                            ? 'bg-[#0070f3] text-white font-black border-[#0070f3] shadow-xs'
                            : 'bg-white text-slate-950 font-bold hover:bg-slate-100 border-slate-300'
                        }`}
                      >
                        <span className={hasData ? 'mb-[3px]' : ''}>{weekNum}</span>
                        {hasData && (
                          <div
                            className={`absolute bottom-[3px] w-1.5 h-1.5 rounded-full ${
                              isActive ? 'bg-white' : 'bg-[#0070f3]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2 Stat Boxes for current week */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="relative overflow-hidden bg-gradient-to-br from-blue-100 via-[#eaf2ff] to-indigo-100 border-2 border-[#60a5fa] rounded-2xl p-5 shadow-[0_3px_0_0_rgba(0,0,0,0.06)] hover:shadow-[0_6px_12px_-2px_rgba(0,0,0,0.12)] transition-all">
                  <span className="anim-float absolute top-2 right-3 text-xl opacity-40 select-none pointer-events-none">📋</span>
                  <h5 className="text-sm font-black text-[#1d4ed8] uppercase tracking-wider mb-2">
                    📋 Điểm danh Tuần {currentWeek}
                  </h5>
                  <p className="text-slate-950 font-black text-sm">
                    {presentWeekCount > 0 || absentWeekCount > 0
                      ? `Có mặt: ${presentWeekCount} · Vắng: ${absentWeekCount} / ${classStudents.length} HS`
                      : 'Chưa lưu điểm danh tuần này.'}
                  </p>
                </div>
                <div className="relative overflow-hidden bg-gradient-to-br from-amber-100 via-[#fff7e8] to-yellow-100 border-2 border-[#fbbf24] rounded-2xl p-5 shadow-[0_3px_0_0_rgba(0,0,0,0.06)] space-y-2.5">
                  <span className="anim-sparkle absolute top-2 right-3 text-xl opacity-40 select-none pointer-events-none">⭐</span>
                  <h5 className="text-sm font-black text-[#b45309] uppercase tracking-wider">
                    ⭐ Nhận xét chung Tuần {currentWeek} (cả lớp)
                  </h5>
                  <textarea
                    value={classWeeklyNote}
                    onChange={(e) => {
                      setClassWeeklyNote(e.target.value);
                      setHasUnsavedClassNote(true);
                    }}
                    disabled={!canManage || !isClassNoteLoaded}
                    placeholder="VD: Lớp học ngoan, làm bài tốt, cần cố gắng thêm ở môn..."
                    rows={2}
                    className="w-full border-2 border-[#fde68a] rounded-xl px-3 py-2 text-sm font-semibold text-slate-800 bg-white/80 outline-none focus:border-[#f59e0b] resize-none disabled:opacity-60"
                  />
                  {canManage && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveClassWeeklyNote}
                        disabled={!isClassNoteLoaded}
                        className={`text-xs font-extrabold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 disabled:opacity-50 ${
                          classNoteSaveSuccess ? 'bg-emerald-600 text-white' : 'bg-[#f59e0b] hover:bg-[#d97706] text-white'
                        }`}
                      >
                        {classNoteSaveSuccess ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                        <span>{classNoteSaveSuccess ? 'Đã lưu' : 'Lưu nhận xét lớp'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteClassWeeklyNote}
                        disabled={!isClassNoteLoaded}
                        className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border-2 border-rose-200 flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => evalSearchInputRef.current?.focus()}
                    className="text-[11px] text-[#b45309]/80 font-bold hover:underline cursor-pointer"
                  >
                    👉 Đánh giá riêng từng học sinh ở khung bên dưới ({evaluatedWeekCount}/{classStudents.length} HS, Tốt: {goodRankCount})
                  </button>
                </div>
              </div>

              {/* Box 2: Attendance & Student Evaluation Area */}
              <div className="bg-gradient-to-br from-slate-50 to-white border-2 border-slate-200 rounded-3xl p-6 shadow-[0_3px_0_0_rgba(0,0,0,0.04)] min-h-[380px]">
                {/* Search student autocomplete */}
                <div className="mb-6 relative">
                  <label className="block text-sm font-bold text-slate-900 mb-2">Học sinh</label>
                  <div className="relative">
                    <input
                      ref={evalSearchInputRef}
                      type="text"
                      placeholder="Gõ tên để tìm kiếm (VD: Nguyễn Văn A)..."
                      value={evalStudentSearch}
                      onChange={(e) => {
                        setEvalStudentSearch(e.target.value);
                        setIsEvalDropdownOpen(true);
                      }}
                      onFocus={() => setIsEvalDropdownOpen(true)}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:border-[#0070f3] focus:ring-2 focus:ring-blue-100 text-sm font-bold text-blue-900 transition"
                    />
                    <Search className="w-4 h-4 absolute top-4 right-4 text-slate-400" />
                  </div>

                  {/* Dropdown list */}
                  {isEvalDropdownOpen && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                      {classStudents
                        .filter((s: StudentRecord) =>
                          s.name.toLowerCase().includes(evalStudentSearch.toLowerCase()) ||
                          s.code.toLowerCase().includes(evalStudentSearch.toLowerCase())
                        )
                        .map((st: StudentRecord) => (
                          <div
                            key={st.id}
                            onClick={() => {
                              setSelectedEvalStudentId(st.id);
                              setEvalStudentSearch(`${st.name} (${st.code})`);
                              setIsEvalDropdownOpen(false);
                            }}
                            className="px-5 py-3 hover:bg-blue-50 cursor-pointer text-sm font-medium text-slate-800 transition-colors flex items-center justify-between"
                          >
                            <span>{st.name}</span>
                            <span className="text-xs font-mono text-slate-400">({st.code})</span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Selected Student Evaluation Card */}
                {selectedEvalStudentId ? (
                  <div className="space-y-6">
                    {(() => {
                      const st = studentsData.find((s) => s.id === selectedEvalStudentId);
                      if (!st) return null;
                      return (
                        <>
                          <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 border-b border-slate-100 pb-5">
                            <div className="flex items-center gap-3 flex-wrap">
                              <h3 className="text-xl font-black text-slate-900 tracking-tight">
                                {st.name}{' '}
                                <span className="font-normal text-slate-500 text-base">({st.code})</span>
                              </h3>
                              {canManage && (
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleOpenAddStudentModal(st.id)}
                                    className="text-xs font-semibold text-slate-600 hover:text-blue-600 flex items-center gap-1 bg-slate-100 hover:bg-blue-50 px-2.5 py-1 rounded-lg transition"
                                  >
                                    <Edit className="w-3 h-3" /> Sửa
                                  </button>
                                  <button
                                    onClick={() => handleDeleteStudent(st.id)}
                                    className="text-xs font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg flex items-center gap-1 transition"
                                  >
                                    <Trash2 className="w-3 h-3" /> Xóa
                                  </button>
                                </div>
                              )}
                            </div>

                            {canManage && (
                              <div className="flex items-center gap-2 shrink-0">
                                {!isEvalLoaded && (
                                  <span className="inline-flex items-center gap-1.5 text-xs bg-slate-100 text-slate-600 border border-slate-300 px-2.5 py-1.5 rounded-xl font-bold">
                                    <Clock className="w-3.5 h-3.5 animate-spin" />
                                    <span>Đang tải...</span>
                                  </span>
                                )}
                                <button
                                  onClick={handleDeleteStudentEval}
                                  className="text-sm font-extrabold px-4 py-2.5 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-[0_3px_0_0_rgba(0,0,0,0.1)] active:shadow-none active:translate-y-0.5 whitespace-nowrap bg-rose-50 hover:bg-rose-100 text-rose-700 border-2 border-rose-200"
                                  title="Xóa hẳn đánh giá tuần này của học sinh"
                                >
                                  <Trash2 className="w-4 h-4" />
                                  <span>Xóa đánh giá</span>
                                </button>
                                <button
                                  onClick={handleSaveStudentEval}
                                  disabled={!isEvalLoaded}
                                  className={`text-sm font-extrabold px-5 py-2.5 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                                    saveEvalSuccess
                                      ? 'bg-[#059669] hover:bg-[#047857] text-white'
                                      : 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white'
                                  }`}
                                >
                                  {saveEvalSuccess ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                                  <span>{saveEvalSuccess ? '✅ Đã lưu đánh giá' : '💾 Lưu đánh giá'}</span>
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Điểm danh */}
                          <div>
                            <label className="block text-sm font-bold text-slate-900 mb-3">Điểm danh</label>
                            <div className="flex flex-wrap gap-2">
                              {(['Có mặt', 'Vắng', 'Để trống'] as const).map((opt) => (
                                <button
                                  key={opt}
                                  onClick={canManage ? () => setCurrentAttVal(opt) : undefined}
                                  className={`btn-option ${currentAttVal === opt ? 'selected' : ''}`}
                                >
                                  {opt}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Đánh giá */}
                          <div>
                            <label className="block text-sm font-bold text-slate-900 mb-3">Đánh giá</label>
                            <div className="flex flex-wrap gap-2 mb-3">
                              {(['Tốt', 'Khá', 'Trung bình', 'Yếu'] as const).map((rank) => (
                                <button
                                  key={rank}
                                  onClick={canManage ? () => setCurrentRankVal(rank) : undefined}
                                  className={`btn-option ${currentRankVal === rank ? 'selected' : ''}`}
                                >
                                  {rank}
                                </button>
                              ))}
                            </div>

                            <div className="flex flex-col md:flex-row gap-3">
                              <input
                                type="text"
                                value="Mức đánh giá (tuỳ chỉnh)"
                                readOnly
                                className="w-full md:w-1/3 border border-slate-300 rounded-xl px-4 py-2.5 bg-slate-50 text-slate-700 font-bold text-xs outline-none"
                              />
                              <input
                                type="text"
                                placeholder="gõ nhận xét (VD: tốt, cần cố gắng)..."
                                value={evalCustomText}
                                onChange={(e) => setEvalCustomText(e.target.value)}
                                disabled={!canManage}
                                className="w-full md:w-2/3 border border-slate-300 rounded-xl px-4 py-2.5 outline-none focus:border-[#0070f3] focus:ring-2 focus:ring-blue-100 text-sm font-medium text-slate-800"
                              />
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="text-center py-12 mt-6 border-2 border-dashed border-slate-200 rounded-2xl">
                    <Search className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500 font-medium text-sm">
                      Hãy gõ tên và chọn học sinh ở ô tìm kiếm phía trên để điểm danh và đánh giá.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* SUB-TAB 2: HỌC SINH (QUẢN LÝ DANH SÁCH & XUẤT EXCEL) */}
          {/* ==================================================== */}
          {subTab === 'student' && (
            <div className="relative overflow-hidden bg-gradient-to-br from-emerald-50 via-white to-white rounded-3xl shadow-[0_3px_0_0_rgba(0,0,0,0.04)] border-2 border-[#a7f3d0] p-6 space-y-6">
              <span className="anim-float absolute top-4 right-6 text-xl opacity-30 select-none pointer-events-none">🧑‍🎓</span>
              <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-4 border-b border-slate-100 pb-5">
                <div>
                  <h3 className="text-2xl font-extrabold text-[#047857] mb-1">🧒 Danh sách học sinh</h3>
                  <p className="text-sm text-slate-600 font-medium">Thêm học sinh mới để quản lý.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 shadow-2xs">
                    <span className="text-xs font-bold text-slate-600">↓↑ Sắp xếp:</span>
                    <select
                      value={studentSortType}
                      onChange={(e) => setStudentSortType(e.target.value as 'default' | 'code' | 'alphabet')}
                      className="text-xs font-bold text-[#0070f3] outline-none bg-transparent cursor-pointer"
                    >
                      <option value="default">Chuẩn</option>
                      <option value="code">Mã HS</option>
                      <option value="alphabet">Họ tên</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportStudentsExcel}
                    className="bg-[#0070f3] hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg font-bold transition flex items-center gap-1.5 text-xs shadow-2xs whitespace-nowrap cursor-pointer active:scale-95"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Xuất Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowExportEvalConfirm(true)}
                    disabled={isExportingComments}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-lg font-bold transition flex items-center gap-1.5 text-xs shadow-2xs whitespace-nowrap cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-wait"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>{isExportingComments ? 'Đang xuất...' : 'Xuất đánh giá'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowImportExcelModal(true)}
                    className="bg-[#0070f3] hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg font-bold transition flex items-center gap-1.5 text-xs shadow-2xs whitespace-nowrap cursor-pointer active:scale-95"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Nhập Excel</span>
                  </button>

                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenAddStudentModal()}
                        className="bg-[#0070f3] hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg font-bold transition flex items-center gap-1.5 text-xs shadow-2xs whitespace-nowrap cursor-pointer active:scale-95"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Thêm HS</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteAllStudentsInClass}
                        className="bg-white hover:bg-rose-50 text-rose-600 px-3.5 py-2 rounded-lg font-bold transition flex items-center gap-1.5 text-xs border border-rose-300 shadow-2xs whitespace-nowrap cursor-pointer active:scale-95"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa tất cả</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100/80 text-slate-700 text-[11px] uppercase tracking-wider font-bold">
                      <th className="p-3 w-14 text-center">STT</th>
                      <th className="p-3 w-32">MÃ HS</th>
                      <th className="p-3">HỌ VÀ TÊN</th>
                      <th className="p-3 text-center w-36">NGÀY SINH</th>
                      <th className="p-3 text-center w-28">GIỚI TÍNH</th>
                      {canManage && <th className="p-3 text-center w-20">XÓA</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedStudents.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center p-12 text-slate-500 font-semibold text-sm">
                          Lớp chưa có học sinh. Bấm "Thêm học sinh" hoặc "Nhập Excel".
                        </td>
                      </tr>
                    ) : (
                      sortedStudents.map((st, index) => (
                        <tr key={st.id} className="hover:bg-blue-50/50 transition-colors">
                          <td className="p-3 text-center font-mono text-slate-400 font-bold">{index + 1}</td>
                          <td className="p-3">
                            <input
                              type="text"
                              value={st.code}
                              onChange={(e) => handleUpdateStudentInline(st.id, 'code', e.target.value)}
                              onBlur={() => handleCommitStudentField(st.id)}
                              disabled={!canManage}
                              className="editable-input bg-transparent w-full text-xs font-bold text-slate-700 px-1 py-0.5 rounded"
                            />
                          </td>
                          <td className="p-3">
                            <input
                              type="text"
                              value={st.name}
                              onChange={(e) => handleUpdateStudentInline(st.id, 'name', e.target.value)}
                              onBlur={() => handleCommitStudentField(st.id)}
                              disabled={!canManage}
                              className="editable-input bg-transparent w-full text-sm font-bold text-blue-900 px-1 py-0.5 rounded"
                            />
                          </td>
                          <td className="p-3 text-center">
                            <input
                              type="date"
                              value={st.dob || ''}
                              onChange={(e) => {
                                handleUpdateStudentInline(st.id, 'dob', e.target.value);
                                handleCommitStudentField(st.id, 'dob', e.target.value);
                              }}
                              disabled={!canManage}
                              className="editable-input bg-transparent text-xs text-slate-600 px-1 py-0.5 rounded"
                            />
                          </td>
                          <td className="p-3 text-center">
                            <select
                              value={st.gender || ''}
                              onChange={(e) => {
                                handleUpdateStudentInline(st.id, 'gender', e.target.value);
                                handleCommitStudentField(st.id, 'gender', e.target.value);
                              }}
                              disabled={!canManage}
                              className="editable-input bg-transparent text-xs font-semibold outline-none cursor-pointer"
                            >
                              <option value="">-</option>
                              <option value="Nam">Nam</option>
                              <option value="Nữ">Nữ</option>
                            </select>
                          </td>
                          {canManage && (
                            <td className="p-3 text-center">
                              <button
                                onClick={() => handleDeleteStudent(st.id)}
                                className="text-slate-400 hover:text-red-500 transition-colors p-1"
                                title="Xóa học sinh"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* SUB-TAB 3: ĐIỂM (BẢNG ĐIỂM HỌC KỲ 1 & CUỐI NĂM) */}
          {/* ==================================================== */}
          {subTab === 'grade' && (
            <div className="relative overflow-hidden bg-gradient-to-br from-amber-50 via-white to-white rounded-3xl shadow-[0_3px_0_0_rgba(0,0,0,0.04)] border-2 border-[#fde68a] p-6 space-y-6">
              <span className="anim-sparkle absolute top-4 right-6 text-xl opacity-30 select-none pointer-events-none">🎯</span>
              <div className="flex flex-col xl:flex-row justify-between xl:items-center gap-4 border-b border-slate-100 pb-5">
                <div>
                  <h3 className="text-2xl font-extrabold text-[#b45309] mb-1">
                    🎯 Điểm học tập · {currentClass?.name}
                  </h3>
                  <p className="text-sm text-slate-500">
                    Nhập điểm Lý thuyết, Thực hành để tự động tính Tổng điểm (làm tròn) và Xếp loại (Tổng 9 - 10: T, ngược lại: H).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Học kỳ 1 vs Cuối năm - tab dang chon phai noi bat ro rang, khong chi khac
                      mau chu nhat nhat kho phan biet nhu truoc */}
                  <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                    <button
                      onClick={() => setCurrentTerm('hk1')}
                      className={`px-4 py-1.5 rounded-lg text-xs font-extrabold transition-all duration-200 ${
                        currentTerm === 'hk1'
                          ? 'bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] text-white shadow-[0_3px_0_0_rgba(0,0,0,0.15)] scale-105'
                          : 'text-slate-500 hover:bg-slate-200 hover:text-slate-700'
                      }`}
                    >
                      Học kỳ 1
                    </button>
                    <button
                      onClick={() => setCurrentTerm('hk2')}
                      className={`px-4 py-1.5 rounded-lg text-xs font-extrabold transition-all duration-200 ${
                        currentTerm === 'hk2'
                          ? 'bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] text-white shadow-[0_3px_0_0_rgba(0,0,0,0.15)] scale-105'
                          : 'text-slate-500 hover:bg-slate-200 hover:text-slate-700'
                      }`}
                    >
                      Cuối năm
                    </button>
                  </div>

                  {/* Sắp xếp */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700 hidden md:inline-block">Sắp xếp theo</span>
                    <select
                      value={gradeSortType}
                      onChange={(e) => setGradeSortType(e.target.value as 'default' | 'alphabet' | 'code')}
                      className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-[#0070f3] outline-none focus:border-[#0070f3] bg-white cursor-pointer"
                    >
                      <option value="default">Chuẩn</option>
                      <option value="alphabet">Alphabet</option>
                      <option value="code">Mã HS</option>
                    </select>
                  </div>

                  <button
                    onClick={handleExportGradesExcel}
                    className="bg-[#0070f3] hover:bg-blue-700 text-white px-4 py-2 rounded-xl font-bold transition flex items-center justify-center gap-2 text-xs shadow-2xs whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" /> Xuất Excel
                  </button>

                  {!isGradeLoaded && (
                    <span className="inline-flex items-center gap-1.5 text-xs bg-slate-100 text-slate-600 border border-slate-300 px-3 py-2 rounded-xl font-bold">
                      <Clock className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang tải bảng điểm...</span>
                    </span>
                  )}
                  {canManage && (
                    <button
                      onClick={handleSaveAllGrades}
                      disabled={!isGradeLoaded}
                      className={`px-4 py-2 rounded-xl font-bold transition flex items-center justify-center gap-2 text-xs shadow-2xs whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                        saveGradeSuccess
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#0070f3] hover:bg-blue-700 text-white'
                      }`}
                    >
                      {saveGradeSuccess ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                      <span>{saveGradeSuccess ? 'Đã lưu điểm' : 'Lưu điểm'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b-2 border-slate-100 text-slate-800 text-xs">
                      <th className="p-3 font-bold w-12 text-center">STT</th>
                      <th className="p-3 font-bold">Học sinh</th>
                      <th className="p-3 font-bold text-center w-28">Lý thuyết</th>
                      <th className="p-3 font-bold text-center w-28">Thực hành</th>
                      <th className="p-3 font-bold text-center w-24">Tổng</th>
                      <th className="p-3 font-bold text-center w-24">Xếp loại</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedGradeStudents.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center p-8 text-slate-400 font-medium">
                          Chưa có học sinh nào trong lớp.
                        </td>
                      </tr>
                    ) : (
                      sortedGradeStudents.map((st, idx) => {
                        const key = `${st.id}_${currentTerm}`;
                        const keyCode = st.code ? `${st.code}_${currentTerm}` : '';
                        const rec = gradeData[key] || (keyCode ? gradeData[keyCode] : null) || { lt: '', th: '', total: '', rank: '' };
                        return (
                          <tr key={st.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-3 text-center font-mono text-slate-400 font-bold">{idx + 1}</td>
                            <td className="p-3">
                              <span className="font-bold text-slate-800 text-sm">{st.name}</span>
                              <span className="text-xs text-slate-400 ml-2 font-mono">({st.code})</span>
                            </td>
                            <td className="p-3 text-center">
                              <input
                                type="text"
                                inputMode="decimal"
                                value={rec.lt}
                                onChange={(e) => handleGradeChange(st.id, 'lt', e.target.value)}
                                onBlur={(e) => handleGradeBlur(st.id, 'lt', e.target.value)}
                                disabled={!canManage || !isGradeLoaded}
                                placeholder="0 - 5 (bước 0.5)"
                                title="Chỉ nhập điểm theo bước 0.5 (vd: 4, 4.5, 5)"
                                className="grade-input"
                              />
                            </td>
                            <td className="p-3 text-center">
                              <input
                                type="text"
                                inputMode="decimal"
                                value={rec.th}
                                onChange={(e) => handleGradeChange(st.id, 'th', e.target.value)}
                                onBlur={(e) => handleGradeBlur(st.id, 'th', e.target.value)}
                                disabled={!canManage || !isGradeLoaded}
                                placeholder="0 - 5 (bước 0.5)"
                                title="Chỉ nhập điểm theo bước 0.5 (vd: 4, 4.5, 5)"
                                className="grade-input"
                              />
                            </td>
                            <td className="p-3 text-center">
                              <div className="grade-total mx-auto">
                                {rec.total || '-'}
                              </div>
                            </td>
                            <td className="p-3 text-center">
                              <span
                                className={`grade-rank inline-block font-extrabold ${
                                  rec.rank === 'T'
                                    ? 'text-emerald-600'
                                    : rec.rank === 'H'
                                    ? 'text-blue-600'
                                    : 'text-slate-400'
                                }`}
                              >
                                {rec.rank || '-'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 1: TẠO / SỬA LỚP HỌC */}
      {/* ======================================================== */}
      {showClassModal && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex justify-center items-center px-4 backdrop-blur-xs">
          <div className="bg-white rounded-[1.5rem] shadow-2xl w-full max-w-md p-6 animate-fadeIn">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-slate-900">
                {isEditingClass ? 'Sửa thông tin lớp học' : 'Tạo lớp học mới'}
              </h3>
              <button
                onClick={() => setShowClassModal(false)}
                className="text-slate-500 font-bold hover:text-red-500 text-sm cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <form onSubmit={handleSubmitClass} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Năm học</label>
                <select
                  value={classFormYear}
                  onChange={(e) => setClassFormYear(e.target.value)}
                  className="w-full border border-slate-300 bg-white rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0070f3] text-slate-900 text-xs font-bold cursor-pointer"
                >
                  {yearsData.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tên lớp *</label>
                <input
                  type="text"
                  placeholder="Ví dụ: 1/1 (ĐIỆP) hoặc 4/1 (HOÀNG)"
                  value={classFormName}
                  onChange={(e) => setClassFormName(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0070f3] text-sm font-bold text-slate-900"
                  autoFocus
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Khối lớp *</label>
                <select
                  value={classFormGrade}
                  onChange={(e) => setClassFormGrade(e.target.value)}
                  className="w-full border border-slate-300 bg-white rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0070f3] text-sm font-bold text-slate-900 cursor-pointer"
                  required
                >
                  <option value="1">Khối 1</option>
                  <option value="2">Khối 2</option>
                  <option value="3">Khối 3</option>
                  <option value="4">Khối 4</option>
                  <option value="5">Khối 5</option>
                </select>
              </div>
              {isRealAdmin && !isEditingClass && schoolsList.length > 1 && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Thuộc trường *</label>
                  <select
                    value={classFormSchoolId}
                    onChange={(e) => setClassFormSchoolId(e.target.value)}
                    className="w-full border border-slate-300 bg-white rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0070f3] text-sm font-bold text-slate-900 cursor-pointer"
                    required
                  >
                    {schoolsList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex justify-between items-center mt-8 pt-4 border-t border-slate-100">
                {isEditingClass && (editingClassId || currentClassId) ? (
                  <button
                    type="button"
                    onClick={() => {
                      const target = (editingClassId || currentClassId)!;
                      setShowClassModal(false);
                      handleDeleteClass(target);
                    }}
                    className="px-3.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                    title="Xóa lớp này"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa lớp này</span>
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowClassModal(false)}
                    className="px-5 py-2.5 border border-slate-300 rounded-xl text-slate-700 font-bold hover:bg-slate-50 text-xs shadow-2xs cursor-pointer"
                  >
                    Huỷ
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#0070F3] hover:bg-blue-700 text-white rounded-xl font-bold transition text-xs shadow-2xs cursor-pointer active:scale-95"
                  >
                    {isEditingClass ? 'Lưu thay đổi' : 'Tạo lớp'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: THÊM / SỬA HỌC SINH */}
      {/* ======================================================== */}
      {showStudentModal && (
        <div className="fixed inset-0 bg-black/50 z-[110] flex justify-center items-center px-4 backdrop-blur-xs">
          <div className="bg-white rounded-[1.5rem] shadow-2xl w-full max-w-2xl p-8 relative animate-fadeIn">
            <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
              <h3 className="text-2xl font-bold text-slate-900">
                {editingStudentId ? 'Sửa thông tin học sinh' : 'Thêm học sinh'}
              </h3>
              <button
                onClick={() => setShowStudentModal(false)}
                className="text-slate-500 font-bold hover:text-red-500"
              >
                Đóng
              </button>
            </div>
            <form onSubmit={handleSubmitStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1.5">Họ tên *</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Lâm Mẫn Nghi"
                  value={studentFormName}
                  onChange={(e) => setStudentFormName(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0070f3] text-sm font-semibold"
                  autoFocus
                  required
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1.5">Mã học sinh *</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: HS23"
                    value={studentFormCode}
                    onChange={(e) => setStudentFormCode(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0070f3] text-sm font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-900 mb-1.5">Ngày sinh</label>
                  <input
                    type="date"
                    value={studentFormDob}
                    onChange={(e) => setStudentFormDob(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0070f3] text-xs text-slate-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1.5">Giới tính</label>
                <select
                  value={studentFormGender}
                  onChange={(e) => setStudentFormGender(e.target.value as 'Nam' | 'Nữ')}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0070f3] bg-white text-xs font-medium"
                >
                  <option value="">Chưa chọn</option>
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1.5">Ghi chú</label>
                <textarea
                  placeholder="Ghi chú thêm (không bắt buộc)"
                  rows={3}
                  value={studentFormNote}
                  onChange={(e) => setStudentFormNote(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0070f3] resize-none text-xs"
                />
              </div>
              <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowStudentModal(false)}
                  className="px-6 py-2.5 border border-slate-300 rounded-xl text-slate-700 font-bold hover:bg-slate-50 transition text-xs shadow-2xs"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  className="px-8 py-2.5 bg-[#0070F3] hover:bg-blue-700 text-white rounded-xl font-bold transition text-xs shadow-2xs"
                >
                  {editingStudentId ? 'Lưu thay đổi' : 'Lưu học sinh'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: THÊM NĂM HỌC */}
      {/* ======================================================== */}
      {showAddYearModal && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex justify-center items-center px-4 backdrop-blur-xs">
          <div className="bg-white rounded-[1.5rem] shadow-2xl w-full max-w-sm p-6 animate-fadeIn">
            <h3 className="text-lg font-bold text-slate-900 mb-3">Thêm năm học mới</h3>
            <p className="text-xs text-slate-500 mb-4">
              Nhập tên niên khóa (ví dụ: 2027-2028 hoặc 2026-2027).
            </p>
            <input
              type="text"
              placeholder="VD: 2027-2028"
              value={newYearInput}
              onChange={(e) => setNewYearInput(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-[#0070f3] text-sm font-semibold mb-6"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddYearModal(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleAddYear}
                className="px-5 py-2 bg-[#0070f3] hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs"
              >
                Thêm năm học
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: XÁC NHẬN NĂM HỌC TRƯỚC KHI "XUẤT ĐÁNH GIÁ" */}
      {/* ======================================================== */}
      {showExportEvalConfirm && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex justify-center items-center px-4 backdrop-blur-xs">
          <div className="bg-white rounded-[1.5rem] shadow-2xl w-full max-w-sm p-6 animate-fadeIn">
            <h3 className="text-lg font-bold text-slate-900 mb-3">Xác nhận trước khi xuất</h3>
            <p className="text-sm text-slate-600 mb-5">
              Sắp xuất đánh giá cho lớp <span className="font-bold text-slate-900">{currentClass?.name || ''}</span> -
              Năm học <span className="font-bold text-slate-900">{currentYear || ''}</span> -
              Tuần 1 đến <span className="font-bold text-slate-900">{Math.max(1, currentWeek || 1)}</span>.
              File Excel chỉ chứa dữ liệu của đúng năm học này.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowExportEvalConfirm(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExportEvalConfirm(false);
                  handleExportStudentCommentsExcel();
                }}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs"
              >
                Xác nhận xuất
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 4: NHẬP DANH SÁCH HỌC SINH TỪ EXCEL (ẢNH 2) */}
      {/* ======================================================== */}
      {showImportExcelModal && (
        <div className="fixed inset-0 bg-black/50 z-[120] flex justify-center items-center px-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl p-6 md:p-8 relative animate-fadeIn">
            {/* Hidden File Input */}
            <input
              type="file"
              ref={excelFileInputRef}
              accept=".xlsx, .xls"
              onChange={handleImportExcelFile}
              className="hidden"
            />

            {/* Header: Tiêu đề + Nút Đóng */}
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl md:text-2xl font-bold text-slate-900">
                Nhập danh sách học sinh
              </h3>
              <button
                type="button"
                onClick={() => setShowImportExcelModal(false)}
                className="text-sm font-bold text-slate-800 hover:text-rose-600 transition-colors px-2 py-1 cursor-pointer"
              >
                Đóng
              </button>
            </div>

            {/* Hai nút hành động: Xuất file mẫu & Nhập file mẫu */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <button
                type="button"
                onClick={handleExportSampleExcel}
                className="w-full sm:flex-1 py-3 px-4 border border-slate-300 rounded-xl text-slate-800 hover:bg-slate-50 font-bold text-sm transition flex items-center justify-center gap-2 shadow-2xs cursor-pointer active:scale-98"
              >
                <Download className="w-4 h-4 text-slate-600" />
                <span>Xuất file mẫu</span>
              </button>

              <button
                type="button"
                onClick={() => excelFileInputRef.current?.click()}
                className="w-full sm:flex-1 py-3 px-4 bg-[#0070F3] hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 shadow-2xs cursor-pointer active:scale-98"
              >
                <Upload className="w-4 h-4 text-white" />
                <span>Nhập file mẫu</span>
              </button>
            </div>

            {/* Chú thích hướng dẫn cột bắt buộc */}
            <p className="mt-4 text-xs md:text-sm text-slate-900 font-semibold leading-relaxed">
              Cột bắt buộc: Mã học sinh, Họ và tên. Tối đa 200 học sinh, file tối đa 2 MB (.xlsx hoặc .xls). Bạn có thể dùng file đã xuất từ lớp này để thêm học sinh mới.
            </p>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 5: QUAY SỐ GỌI TÊN HỌC SINH NGẪU NHIÊN */}
      {/* ======================================================== */}
      <RandomPickerModal
        isOpen={isLocalRandomPickerOpen}
        onClose={() => setIsLocalRandomPickerOpen(false)}
        students={pickerStudents}
        onRewardStudent={handleRewardStudentFromPicker}
      />
    </div>
  );
};

