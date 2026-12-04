import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Download,
  Cloud,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Database,
  Lock,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import confetti from 'canvas-confetti';
import { soundManager } from '../utils/audio';
import { listMyClasses } from '../services/classesService';
import { listSchoolYears, SchoolYearItem } from '../services/schoolYearsService';
import { listStudentsByClass } from '../services/studentsService';
import { getClassScores } from '../services/scoresService';
import { getAllWeeklyEvaluationsForClass } from '../services/attendanceService';
import { getAttendanceSummaryForClasses } from '../services/reportsExportService';
import { UserAccount } from '../types';

const TOTAL_WEEKS = 35;

/**
 * Làm sạch tên sheet Excel: tối đa 31 ký tự, không chứa / \ ? * [ ] : , không trùng tên khác
 * trong cùng workbook (copy từ ReportsSection.tsx để dùng chung quy ước đặt tên sheet).
 */
function sanitizeSheetName(name: string, existing: Set<string>): string {
  let clean = name.replace(/[\/\\?*\[\]:]/g, '-').trim();
  if (!clean) clean = 'Lop';
  if (clean.length > 28) clean = clean.substring(0, 28);

  let finalName = clean;
  let counter = 1;
  while (existing.has(finalName.toLowerCase())) {
    finalName = `${clean.substring(0, 24)} (${counter})`;
    counter++;
  }
  existing.add(finalName.toLowerCase());
  return finalName;
}

/**
 * Xuất TOÀN BỘ dữ liệu học sinh của 1 năm học ra 1 file Excel - mỗi lớp 1 sheet, mỗi học sinh 1
 * dòng: mã, tên, ngày sinh, giới tính, điểm cả 2 học kỳ, điểm danh cả năm, nhận xét từng tuần
 * (1-35). Đây là bản thay thế cho file sao lưu JSON trước đây - chỉ để xem/in/lưu trữ/gửi cho
 * người khác, KHÔNG nạp ngược lại được nên không có chức năng "khôi phục" đi kèm.
 */
async function exportYearStudentDataExcel(yearName: string): Promise<{ classCount: number; studentCount: number }> {
  const allClasses = await listMyClasses();
  const classes = allClasses.filter((c) => c.academicYear === yearName);

  const workbook = XLSX.utils.book_new();
  const usedSheetNames = new Set<string>();
  let totalStudents = 0;

  const cols = [
    { wch: 8 }, // STT
    { wch: 16 }, // Mã HS
    { wch: 26 }, // Họ và tên
    { wch: 12 }, // Ngày sinh
    { wch: 10 }, // Giới tính
    { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, // HK1: LT, TH, Tổng, Xếp loại
    { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, // Cả năm: LT, TH, Tổng, Xếp loại
    { wch: 10 }, { wch: 14 }, { wch: 16 }, // Có mặt, Vắng CP, Vắng KP
    ...Array.from({ length: TOTAL_WEEKS }, () => ({ wch: 22 })),
  ];

  for (const cls of classes) {
    const students = await listStudentsByClass(cls.id);
    totalStudents += students.length;

    // Moi lop chi can 4 query (thay vi truoc day phai lap 35 lan lay nhan xet tung tuan rieng,
    // du da chay song song van bi trinh duyet gioi han so ket noi dong thoi nen van cham) - gop
    // nhan xet ca nam lai thanh 1 query duy nhat giong cach lam voi diem danh ben duoi.
    const [scoresHk1, scoresCn, attendanceSummary, weeklyEvalsByStudent] = await Promise.all([
      getClassScores(cls.id, 'hk1'),
      getClassScores(cls.id, 'ca_nam'),
      getAttendanceSummaryForClasses([cls.id], 1, TOTAL_WEEKS),
      getAllWeeklyEvaluationsForClass(cls.id),
    ]);
    const hk1ByStudent = new Map(scoresHk1.map((s) => [s.studentId, s]));
    const cnByStudent = new Map(scoresCn.map((s) => [s.studentId, s]));

    const weeklyByStudent = new Map<string, Record<number, string>>();
    for (const [studentId, weeks] of Object.entries(weeklyEvalsByStudent)) {
      const textByWeek: Record<number, string> = {};
      for (const [weekStr, ev] of Object.entries(weeks)) {
        const text = [ev.rank, ev.comment].filter((v) => v && v.trim()).join(' - ');
        if (text) textByWeek[Number(weekStr)] = text;
      }
      weeklyByStudent.set(studentId, textByWeek);
    }

    const sheetRows = students.map((st, idx) => {
      const hk1 = hk1ByStudent.get(st.id);
      const cn = cnByStudent.get(st.id);
      const att = attendanceSummary[st.id] || { present: 0, excused: 0, unexcused: 0 };
      const weekly = weeklyByStudent.get(st.id) || {};

      const row: Record<string, any> = {
        STT: idx + 1,
        'Mã HS': st.code,
        'Họ và tên': st.name,
        'Ngày sinh': st.dob || '',
        'Giới tính': st.gender || '',
        'LT HK1': hk1?.theoryScore ?? '',
        'TH HK1': hk1?.practiceScore ?? '',
        'Tổng HK1': hk1?.totalScore ?? '',
        'Xếp loại HK1': hk1?.classification || '',
        'LT Cả năm': cn?.theoryScore ?? '',
        'TH Cả năm': cn?.practiceScore ?? '',
        'Tổng Cả năm': cn?.totalScore ?? '',
        'Xếp loại Cả năm': cn?.classification || '',
        'Có mặt': att.present,
        'Vắng có phép': att.excused,
        'Vắng không phép': att.unexcused,
      };
      for (let week = 1; week <= TOTAL_WEEKS; week++) {
        row[`Tuần ${week}`] = weekly[week] || '';
      }
      return row;
    });

    const worksheet = XLSX.utils.json_to_sheet(
      sheetRows.length > 0 ? sheetRows : [{ STT: '', 'Mã HS': '', 'Họ và tên': '(Lớp chưa có học sinh)' }]
    );
    worksheet['!cols'] = cols;
    const sheetTitle = sanitizeSheetName(cls.name, usedSheetNames);
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetTitle);
  }

  const safeYearName = yearName.replace(/[^a-zA-Z0-9]/g, '_') || 'Nam_Hoc';
  XLSX.writeFile(workbook, `Du_Lieu_Hoc_Sinh_${safeYearName}.xlsx`);

  return { classCount: classes.length, studentCount: totalStudents };
}

interface DataBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: UserAccount;
}

export const DataBackupModal: React.FC<DataBackupModalProps> = ({ isOpen, onClose, currentUser }) => {
  const [currentYear, setCurrentYear] = useState('2026-2027');
  const [classesCount, setClassesCount] = useState(0);
  const [studentsCount, setStudentsCount] = useState(0);
  const [yearsList, setYearsList] = useState<SchoolYearItem[]>([]);
  const [selectedYearName, setSelectedYearName] = useState('');
  const [cloudStatus, setCloudStatus] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const loadCurrentStats = () => {
    try {
      const cy = localStorage.getItem('qllh_current_year') || '';
      listSchoolYears()
        .then((years) => {
          setYearsList(years);
          const current = cy || years.find((y) => y.isActive)?.name || years[0]?.name || '';
          setCurrentYear(current);
          setSelectedYearName((prev) => prev || current);
        })
        .catch(() => {});
      listMyClasses()
        .then(async (cls) => {
          setClassesCount(cls.length);
          const stdArrays = await Promise.all(cls.map((c) => listStudentsByClass(c.id)));
          setStudentsCount(stdArrays.flat().length);
        })
        .catch(() => {});
      setCloudStatus('Đã kết nối và tự động lưu trữ trên máy chủ Supabase');
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadCurrentStats();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleExportExcel = async () => {
    if (!selectedYearName) {
      setToastMessage({ text: 'Vui lòng chọn năm học cần xuất.', type: 'error' });
      return;
    }
    setIsExporting(true);
    try {
      const result = await exportYearStudentDataExcel(selectedYearName);
      if (result.classCount === 0) {
        setToastMessage({ text: `Năm học "${selectedYearName}" chưa có lớp nào để xuất.`, type: 'error' });
        return;
      }
      soundManager.playFanfare();
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      setToastMessage({
        text: `Đã xuất file Excel năm học ${selectedYearName}: ${result.classCount} lớp, ${result.studentCount} học sinh.`,
        type: 'success',
      });
      setTimeout(() => setToastMessage(null), 5000);
    } catch (e: any) {
      setToastMessage({ text: `Lỗi khi xuất file Excel: ${e?.message || e}`, type: 'error' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
      <div className="relative bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border-2 border-[#a7f3d0] space-y-6 overflow-hidden">
        <span className="anim-float absolute top-4 right-14 text-xl opacity-40 select-none pointer-events-none" style={{ animationDelay: '0.3s' }}>✨</span>
        <span className="anim-sparkle absolute bottom-6 right-6 text-base opacity-30 select-none pointer-events-none">📊</span>
        {/* Header */}
        <div className="flex items-start justify-between border-b-2 border-[#eafff4] pb-4">
          <div className="flex items-center gap-3">
            <div className="anim-wiggle-hover w-12 h-12 rounded-2xl bg-gradient-to-br from-[#34d399] to-[#047857] text-white flex items-center justify-center shadow-[0_2px_0_0_rgba(0,0,0,0.2)] transition-transform duration-200 hover:scale-110">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#047857] bg-[#eafff4] border-2 border-[#a7f3d0] px-2 py-0.5 rounded-full">
                  🔒 BẢO MẬT & BẢO TOÀN DỮ LIỆU
                </span>
                <span className="text-[11px] text-slate-400">·</span>
                <span className="text-[11px] font-semibold text-slate-500">Lưu trữ qua từng năm</span>
              </div>
              <h3 className="text-xl font-black text-[#047857] tracking-tight mt-0.5">
                ☁️ Trung tâm Quản lý & Xuất Dữ liệu
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toast Alert */}
        {toastMessage && (
          <div
            className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fadeIn border-2 ${
              toastMessage.type === 'success'
                ? 'bg-[#eafff4] text-[#047857] border-[#a7f3d0]'
                : 'bg-[#fff0f3] text-[#be123c] border-[#fecdd3]'
            }`}
          >
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#be123c] shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        )}

        {/* Current Database Summary Box */}
        <div className="bg-gradient-to-br from-[#d1fae5] to-[#eafff4] rounded-3xl p-4 border-2 border-[#a7f3d0] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#047857]" />
              Cơ sở dữ liệu đang lưu trong hệ thống:
            </span>
            <span className="text-xs font-extrabold text-[#047857] bg-white border-2 border-[#a7f3d0] px-2 py-0.5 rounded-full">
              ✓ Đang lưu an toàn
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="group bg-white p-3 rounded-2xl border-2 border-[#a7f3d0] hover:border-[#34d399] text-center transition-all hover:-translate-y-0.5">
              <p className="text-[11px] text-slate-500 font-semibold">📅 Năm học</p>
              <p className="text-base font-black text-slate-900 mt-0.5 transition-transform group-hover:scale-110">{currentYear}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">({yearsList.length} niên khóa)</p>
            </div>
            <div className="group bg-white p-3 rounded-2xl border-2 border-[#a7f3d0] hover:border-[#60a5fa] text-center transition-all hover:-translate-y-0.5">
              <p className="text-[11px] text-slate-500 font-semibold">🏫 Tổng số lớp</p>
              <p className="text-base font-black text-[#1d4ed8] mt-0.5 transition-transform group-hover:scale-110">{classesCount} lớp</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Tất cả các khối</p>
            </div>
            <div className="group bg-white p-3 rounded-2xl border-2 border-[#a7f3d0] hover:border-[#34d399] text-center transition-all hover:-translate-y-0.5">
              <p className="text-[11px] text-slate-500 font-semibold">👧 Tổng học sinh</p>
              <p className="text-base font-black text-[#047857] mt-0.5 transition-transform group-hover:scale-110">{studentsCount} em</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Kèm điểm & nhận xét</p>
            </div>
          </div>
        </div>

        {/* Action 1: Xuất Excel toàn bộ dữ liệu học sinh theo năm học */}
        <div className="relative p-4 rounded-3xl border-2 border-[#bfdbfe] bg-gradient-to-br from-[#dbeafe] to-[#eaf2ff] space-y-3 overflow-hidden">
          <span className="anim-float absolute top-2 right-3 text-base opacity-40 select-none pointer-events-none">📊</span>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#1d4ed8]" />
              <h4 className="text-sm font-extrabold text-[#1d4ed8]">📊 Xuất Excel toàn bộ dữ liệu học sinh</h4>
            </div>
            <span className="text-[11px] font-extrabold text-[#1d4ed8] bg-white border-2 border-[#bfdbfe] px-2 py-0.5 rounded-full">
              Khuyên dùng
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Chọn 1 năm học, xuất ra 1 file Excel (.xlsx) - mỗi lớp 1 sheet, mỗi học sinh 1 dòng: mã, họ tên, ngày sinh, giới tính, điểm Học kỳ 1 & Cả năm, điểm danh cả năm, nhận xét từng tuần (1-35). Dùng để lưu trữ, in hoặc gửi cho người khác.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <select
              value={selectedYearName}
              onChange={(e) => setSelectedYearName(e.target.value)}
              disabled={isExporting || yearsList.length === 0}
              className="px-3 py-2.5 bg-white border-2 border-[#bfdbfe] rounded-2xl text-xs font-bold text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {yearsList.length === 0 && <option value="">(Chưa có năm học)</option>}
              {yearsList.map((y) => (
                <option key={y.id} value={y.name}>
                  {y.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExporting || !selectedYearName}
              className="group relative px-4 py-2.5 bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] hover:from-[#2563eb] hover:to-[#1e3a8a] text-white rounded-2xl text-xs font-extrabold uppercase tracking-wide shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden"
            >
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
              <Download className="relative w-4 h-4" />
              <span className="relative">{isExporting ? 'Đang lấy dữ liệu từ Supabase...' : 'Xuất file Excel (.xlsx)'}</span>
            </button>
          </div>
        </div>

        {/* Action 2: Đám mây Supabase */}
        <div className="relative p-4 rounded-3xl border-2 border-[#a7f3d0] bg-gradient-to-br from-[#d1fae5] to-[#eafff4] space-y-3 overflow-hidden">
          <span className="anim-sparkle absolute top-2 right-3 text-base opacity-40 select-none pointer-events-none">☁️</span>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#047857]" />
              <h4 className="text-sm font-extrabold text-[#047857]">☁️ Lưu trữ đám mây Supabase (Tự động)</h4>
            </div>
            <span className="text-[11px] font-extrabold text-[#047857] bg-white border-2 border-[#a7f3d0] px-2 py-0.5 rounded-full">
              PostgreSQL + Row-Level Security
            </span>
          </div>

          <p className="text-xs text-slate-600">
            Mọi thao tác quản lý lớp học, điểm danh và bảng điểm được lưu trực tiếp vào cơ sở dữ liệu Supabase được mã hóa và phân quyền theo tài khoản giáo viên.
          </p>

          <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] shadow-sm shadow-emerald-300 animate-pulse"></span>
            <span>{cloudStatus}</span>
          </div>
        </div>

        {/* Footer info */}
        <div className="pt-2 border-t-2 border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-[#047857]" />
            Dữ liệu luôn được lưu trực tiếp trên Supabase, file Excel chỉ để xem/in/lưu trữ ngoài.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-extrabold transition cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
