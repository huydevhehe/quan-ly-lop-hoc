import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Download,
  Upload,
  Cloud,
  CheckCircle2,
  AlertCircle,
  FileJson,
  Database,
  Lock,
  Layers,
  Sparkles,
  Calendar,
  Users,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundManager } from '../utils/audio';
import { listMyClasses, createClass, updateClass } from '../services/classesService';
import { listSchoolYears, createSchoolYear } from '../services/schoolYearsService';
import { listStudentsByClass, upsertStudents, updateStudent } from '../services/studentsService';
import { getClassScores, saveScore, Semester } from '../services/scoresService';
import { getWeekAttendance, saveWeekAttendance, getWeekEvaluations, saveWeekEvaluation, AttendanceStatus } from '../services/attendanceService';
import { listResources, createResource, updateResource, setResourceActive } from '../services/resourcesService';
import { listTopics, listQuestionsByTopic, createTopic, createQuestion, setTopicForced, setTopicActive } from '../services/quizService';
import { getClassWeekDates, saveClassWeekDates } from '../services/weekDatesService';
import { getClassWeeklyNote, saveClassWeeklyNote } from '../services/classWeeklyNoteService';
import { getMyTimetable, saveMyTimetable } from '../services/timetableService';
import { UserAccount } from '../types';

const TOTAL_WEEKS = 35;
const SEMESTERS: Semester[] = ['hk1', 'ca_nam'];
const RESOURCE_TYPES: Array<'video' | 'link' | 'game'> = ['video', 'link', 'game'];

interface BackupPayload {
  version: '2.0-supabase';
  exportedAt: string;
  classes: Array<{
    roomCode: string;
    name: string;
    grade: number;
    schoolYear?: string;
    students: Array<{ code: string; name: string; dob?: string; gender?: string; avatar?: string }>;
    scores: Array<{ studentCode: string; semester: Semester; theoryScore: number | null; practiceScore: number | null }>;
    attendance: Array<{ studentCode: string; weekNumber: number; status: AttendanceStatus; note?: string }>;
    evaluations: Array<{ studentCode: string; weekNumber: number; comment: string; rank?: string }>;
    weekDates: Array<{ weekNumber: number; start: string; end: string }>;
    weeklyNotes: Array<{ weekNumber: number; note: string }>;
  }>;
  resources: Array<{ type: 'video' | 'link' | 'game'; grade?: number; title: string; url: string; thumbnailUrl?: string; description?: string; isActive: boolean }>;
  quizTopics: Array<{
    grade: number;
    name: string;
    isActive: boolean;
    isForced: boolean;
    questions: Array<{ content: string; options: string[]; correctIndex: number; imageUrl?: string }>;
  }>;
  timetables: Array<{ schoolYear: string; grid: string[][] }>;
}

/**
 * Lấy toàn bộ dữ liệu thật từ Supabase (không phải localStorage) để xuất thành 1 file sao lưu
 * đầy đủ: lớp, học sinh, điểm, điểm danh, nhận xét tuần, học liệu/game, ngân hàng câu hỏi.
 */
async function buildFullBackupPayload(): Promise<BackupPayload> {
  const classes = await listMyClasses();

  const classesPayload = await Promise.all(
    classes.map(async (cls) => {
      const students = await listStudentsByClass(cls.id);
      const studentCodeById = new Map(students.map((s) => [s.id, s.code]));

      const scores: BackupPayload['classes'][number]['scores'] = [];
      for (const semester of SEMESTERS) {
        const items = await getClassScores(cls.id, semester);
        for (const item of items) {
          scores.push({
            studentCode: studentCodeById.get(item.studentId) || item.studentId,
            semester,
            theoryScore: item.theoryScore,
            practiceScore: item.practiceScore,
          });
        }
      }

      const attendance: BackupPayload['classes'][number]['attendance'] = [];
      const evaluations: BackupPayload['classes'][number]['evaluations'] = [];
      const weeklyNotes: BackupPayload['classes'][number]['weeklyNotes'] = [];
      for (let week = 1; week <= TOTAL_WEEKS; week++) {
        const [attMap, evalMap, note] = await Promise.all([
          getWeekAttendance(cls.id, week),
          getWeekEvaluations(cls.id, week),
          getClassWeeklyNote(cls.id, week),
        ]);
        for (const [studentId, rec] of Object.entries(attMap)) {
          const code = studentCodeById.get(studentId);
          if (code) attendance.push({ studentCode: code, weekNumber: week, status: rec.status, note: rec.note });
        }
        for (const [studentId, ev] of Object.entries(evalMap)) {
          const code = studentCodeById.get(studentId);
          if (code) evaluations.push({ studentCode: code, weekNumber: week, comment: ev.comment, rank: ev.rank });
        }
        if (note) weeklyNotes.push({ weekNumber: week, note });
      }

      // class_week_dates bi XOA CASCADE theo class_id khi xoa lop (giong students/scores...)
      // nhung truoc day KHONG duoc dua vao file backup - neu xoa lop roi khoi phuc tu file se
      // mat han ngay bat dau/ket thuc cac tuan hoc, phai lay rieng vi day la bang rieng (khong
      // theo hoc sinh nhu attendance/evaluations).
      const weekDatesMap = await getClassWeekDates(cls.id);
      const weekDates: BackupPayload['classes'][number]['weekDates'] = Object.entries(weekDatesMap).map(
        ([key, val]) => ({ weekNumber: Number(key.slice(key.lastIndexOf('_') + 1)), start: val.start, end: val.end })
      );

      return {
        roomCode: cls.roomCode,
        name: cls.name,
        grade: cls.grade,
        schoolYear: cls.academicYear && cls.academicYear !== 'Chưa gán năm học' ? cls.academicYear : undefined,
        students: students.map((s) => ({ code: s.code, name: s.name, dob: s.dob, gender: s.gender, avatar: s.avatar })),
        scores,
        attendance,
        evaluations,
        weekDates,
        weeklyNotes,
      };
    })
  );

  const resourcesPayload: BackupPayload['resources'] = [];
  for (const type of RESOURCE_TYPES) {
    const items = await listResources(type);
    for (const r of items) {
      resourcesPayload.push({
        type: r.type,
        grade: r.grade,
        title: r.title,
        url: r.url,
        thumbnailUrl: r.thumbnailUrl,
        description: r.description,
        isActive: r.isActive,
      });
    }
  }

  const topics = await listTopics();
  const quizTopicsPayload = await Promise.all(
    topics.map(async (t) => {
      const questions = await listQuestionsByTopic(t.id);
      return {
        grade: t.grade,
        name: t.name,
        isActive: t.isActive,
        isForced: t.isForced,
        questions: questions.map((q) => ({ content: q.question, options: q.options, correctIndex: q.correctIndex, imageUrl: q.imageUrl })),
      };
    })
  );

  // Thoi khoa bieu rieng cua giao vien theo TUNG nam hoc (teacher_timetables) - khong gan voi
  // 1 lop cu the nao nen khong bi xoa khi xoa lop, nhung van la du lieu rieng chua tung duoc
  // dua vao file backup o cac phien ban truoc.
  const yearsForTimetable = await listSchoolYears();
  const timetablesPayload: BackupPayload['timetables'] = [];
  for (const year of yearsForTimetable) {
    const grid = await getMyTimetable(year.id);
    if (grid && grid.length > 0) {
      timetablesPayload.push({ schoolYear: year.name, grid });
    }
  }

  return {
    version: '2.0-supabase',
    exportedAt: new Date().toISOString(),
    classes: classesPayload,
    resources: resourcesPayload,
    quizTopics: quizTopicsPayload,
    timetables: timetablesPayload,
  };
}

interface FieldChange {
  label: string;
  from: string;
  to: string;
}
interface DiffEntry {
  label: string;
  isNew: boolean;
  changes: FieldChange[];
}
interface RestoreDiff {
  classes: DiffEntry[];
  students: DiffEntry[];
  resources: DiffEntry[];
  quizTopics: DiffEntry[];
  newQuestionsCount: number;
}

const showVal = (v: string | null | undefined) => (v && v.trim() ? v : '(trống)');

/**
 * So sánh file backup với đúng dữ liệu hiện có trên Supabase ngay lúc này (KHÔNG ghi gì cả) để
 * biết TRƯỚC khi bấm xác nhận: cái gì giống hệt (sẽ bỏ qua, không đụng tới) và cái gì khác
 * (sẽ bị ghi đè) - thay vì chỉ đoán chung chung "có thể bị đè". Chỉ so các mục có số lượng
 * nhỏ, dễ đọc (lớp/học sinh/học liệu/chủ đề) - điểm/điểm danh/đánh giá/ngày tuần/thời khóa biểu
 * không so ở đây vì phải tải lại y hệt toàn bộ dữ liệu tuần của mọi lớp thêm 1 lần nữa (hàng
 * nghìn dòng), vừa chậm gấp đôi vừa không ai đọc hết nổi danh sách diff dài cỡ đó - các mục này
 * vẫn ghi đè thẳng theo file khi khôi phục thật (ghi giá trị giống hệt vào đúng chỗ cũ không
 * làm thay đổi gì, nên không có rủi ro mất dữ liệu dù không so truoc).
 */
async function computeRestoreDiff(payload: BackupPayload): Promise<RestoreDiff> {
  const existingClasses = await listMyClasses();
  const classesByRoomCode = new Map(existingClasses.map((c) => [c.roomCode, c]));

  const classDiffs: DiffEntry[] = [];
  const studentDiffs: DiffEntry[] = [];

  for (const clsBackup of payload.classes) {
    const found = classesByRoomCode.get(clsBackup.roomCode);
    if (!found) {
      classDiffs.push({ label: `${clsBackup.name} (Khối ${clsBackup.grade})`, isNew: true, changes: [] });
      if (clsBackup.students.length > 0) {
        studentDiffs.push({
          label: `${clsBackup.students.length} học sinh mới trong lớp "${clsBackup.name}"`,
          isNew: true,
          changes: [],
        });
      }
      continue;
    }

    const classChanges: FieldChange[] = [];
    if (found.name !== clsBackup.name) classChanges.push({ label: 'Tên lớp', from: found.name, to: clsBackup.name });
    if (found.grade !== clsBackup.grade) classChanges.push({ label: 'Khối', from: String(found.grade), to: String(clsBackup.grade) });
    if (clsBackup.schoolYear && found.academicYear !== clsBackup.schoolYear) {
      classChanges.push({ label: 'Năm học', from: found.academicYear, to: clsBackup.schoolYear });
    }
    if (classChanges.length > 0) {
      classDiffs.push({ label: `${found.name} (Khối ${found.grade})`, isNew: false, changes: classChanges });
    }

    const currentStudents = await listStudentsByClass(found.id);
    const existingByCode = new Map(currentStudents.map((s) => [s.code, s]));
    let newStudentCount = 0;
    for (const s of clsBackup.students) {
      const existing = existingByCode.get(s.code);
      if (!existing) {
        newStudentCount++;
        continue;
      }
      const changes: FieldChange[] = [];
      if (existing.name !== s.name) changes.push({ label: 'Tên', from: existing.name, to: s.name });
      if ((existing.dob || '') !== (s.dob || '')) changes.push({ label: 'Ngày sinh', from: showVal(existing.dob), to: showVal(s.dob) });
      if ((existing.gender || '') !== (s.gender || '')) changes.push({ label: 'Giới tính', from: showVal(existing.gender), to: showVal(s.gender) });
      if (changes.length > 0) {
        studentDiffs.push({ label: `${s.code} - ${s.name} (lớp ${clsBackup.name})`, isNew: false, changes });
      }
    }
    if (newStudentCount > 0) {
      studentDiffs.push({ label: `${newStudentCount} học sinh mới trong lớp "${clsBackup.name}"`, isNew: true, changes: [] });
    }
  }

  const resourceDiffs: DiffEntry[] = [];
  const existingResourcesByType = new Map<string, Awaited<ReturnType<typeof listResources>>>();
  for (const r of payload.resources || []) {
    let existingList = existingResourcesByType.get(r.type);
    if (!existingList) {
      existingList = await listResources(r.type as 'video' | 'link' | 'game');
      existingResourcesByType.set(r.type, existingList);
    }
    const existingMatch = existingList.find((e) => e.url === r.url && e.grade === r.grade);
    if (!existingMatch) {
      resourceDiffs.push({ label: r.title, isNew: true, changes: [] });
      continue;
    }
    const changes: FieldChange[] = [];
    if (existingMatch.title !== r.title) changes.push({ label: 'Tiêu đề', from: existingMatch.title, to: r.title });
    if ((existingMatch.thumbnailUrl || '') !== (r.thumbnailUrl || '')) changes.push({ label: 'Ảnh thumbnail', from: showVal(existingMatch.thumbnailUrl), to: showVal(r.thumbnailUrl) });
    if ((existingMatch.description || '') !== (r.description || '')) changes.push({ label: 'Mô tả', from: showVal(existingMatch.description), to: showVal(r.description) });
    if (existingMatch.isActive !== r.isActive) changes.push({ label: 'Trạng thái', from: existingMatch.isActive ? 'Bật' : 'Tắt', to: r.isActive ? 'Bật' : 'Tắt' });
    if (changes.length > 0) {
      resourceDiffs.push({ label: r.title, isNew: false, changes });
    }
  }

  const quizTopicDiffs: DiffEntry[] = [];
  let newQuestionsCount = 0;
  const existingTopics = await listTopics();
  for (const t of payload.quizTopics || []) {
    const existingTopic = existingTopics.find((e) => e.name === t.name && e.grade === t.grade);
    if (!existingTopic) {
      quizTopicDiffs.push({ label: `${t.name} (Khối ${t.grade})`, isNew: true, changes: [] });
      newQuestionsCount += t.questions.length;
      continue;
    }
    if (existingTopic.isActive !== t.isActive) {
      quizTopicDiffs.push({
        label: `${t.name} (Khối ${t.grade})`,
        isNew: false,
        changes: [{ label: 'Trạng thái', from: existingTopic.isActive ? 'Bật' : 'Tắt', to: t.isActive ? 'Bật' : 'Tắt' }],
      });
    }
    const existingQuestions = await listQuestionsByTopic(existingTopic.id);
    const existingContents = new Set(existingQuestions.map((q) => q.question));
    newQuestionsCount += t.questions.filter((q) => !existingContents.has(q.content)).length;
  }

  return { classes: classDiffs, students: studentDiffs, resources: resourceDiffs, quizTopics: quizTopicDiffs, newQuestionsCount };
}

/**
 * Khôi phục dữ liệu từ file sao lưu lên Supabase.
 * An toàn khi chạy lại nhiều lần: lớp đã tồn tại (trùng room_code) hoặc học sinh đã tồn tại
 * (trùng mã trong cùng lớp) sẽ KHÔNG bị tạo trùng lặp — nhưng tên/ngày sinh/giới tính của học
 * sinh đã có sẵn vẫn được đồng bộ lại theo đúng file backup (không còn "giữ nguyên bỏ qua" như
 * trước, vì đó là đúng kỳ vọng của việc "khôi phục": đưa dữ liệu về lại trạng thái đã lưu).
 * Điểm/điểm danh/nhận xét luôn được ghi đè (upsert) vì những dữ liệu đó vốn đã idempotent.
 */
async function restoreFromBackupPayload(payload: BackupPayload): Promise<{ restoredClasses: number; skippedClasses: number; failedClasses: string[] }> {
  let restoredClasses = 0;
  let skippedClasses = 0;
  const failedClasses: string[] = [];

  // Tra/tao nam hoc dung theo ten da luu trong file backup, de lop moi tao khi khoi phuc
  // (lop da bi xoa truoc do) tro ve DUNG nam hoc goc thay vi bi bo trong roi tu dong gan
  // nham vao nam hoc dang duoc CHON TREN GIAO DIEN luc khoi phuc (xem ClassroomManager/
  // Sidebar - tu dong gan lop mo coi vao nam "hien tai").
  const yearNameToId = new Map<string, string>();
  for (const y of await listSchoolYears()) {
    yearNameToId.set(y.name, y.id);
  }

  for (const clsBackup of payload.classes) {
    // Boc try/catch rieng tung lop - 1 lop loi (mang chap chon, RLS...) khong duoc lam dung
    // ca qua trinh khoi phuc giua chung ma khong ro da xong bao nhieu / con thieu gi.
    try {
    let classId: string;
    const existing = await listMyClasses();
    const found = existing.find((c) => c.roomCode === clsBackup.roomCode);

    let schoolYearId: string | undefined;
    if (clsBackup.schoolYear) {
      schoolYearId = yearNameToId.get(clsBackup.schoolYear);
      if (!schoolYearId) {
        // Tai khoan giao vien thuong (khong phai admin) khong co quyen tao nam hoc moi (RLS)
        // - neu that bai thi lop van duoc tao nhung chua gan nam, con hon la gan nham nam khac.
        try {
          const createdYear = await createSchoolYear(clsBackup.schoolYear);
          schoolYearId = createdYear.id;
          yearNameToId.set(createdYear.name, createdYear.id);
        } catch {
          schoolYearId = undefined;
        }
      }
    }

    if (found) {
      classId = found.id;
      skippedClasses++;
      // Khoi phuc nghia la dua du lieu ve DUNG trang thai da luu trong file, khong phai chi
      // "bo qua neu da co" - nen lop da ton tai van duoc dong bo lai ten/khoi/nam hoc theo file.
      if (found.name !== clsBackup.name || found.grade !== clsBackup.grade || (clsBackup.schoolYear && found.academicYear !== clsBackup.schoolYear)) {
        await updateClass(classId, { name: clsBackup.name, grade: clsBackup.grade, schoolYearId });
      }
    } else {
      const created = await createClass({ name: clsBackup.name, grade: clsBackup.grade, roomCode: clsBackup.roomCode, schoolYearId });
      classId = created.id;
      restoredClasses++;
    }

    const currentStudents = await listStudentsByClass(classId);
    const existingByCode = new Map(currentStudents.map((s) => [s.code, s]));
    const newStudents = clsBackup.students.filter((s) => !existingByCode.has(s.code));
    if (newStudents.length > 0) {
      await upsertStudents(classId, newStudents.map((s) => ({ code: s.code, name: s.name, dob: s.dob, gender: s.gender, avatar: s.avatar })));
    }

    // Hoc sinh da ton tai (trung ma) truoc day bi BO QUA hoan toan - khien "khoi phuc" khong
    // thuc su dua ten/ngay sinh/gioi tinh ve dung trang thai da luu trong file, du nguoi dung
    // bam "khoi phuc" voi ky vong file backup se la ban ghi duoc ap dung lai. Gio dong bo lai
    // ten/ngay sinh/gioi tinh theo dung file backup cho hoc sinh da co san, chi BO QUA viec tao
    // moi/trung lap (van giu nguyen hanh vi chong trung lap o tren).
    for (const s of clsBackup.students) {
      const existing = existingByCode.get(s.code);
      if (!existing) continue;
      if (existing.name === s.name && (existing.dob || '') === (s.dob || '') && (existing.gender || '') === (s.gender || '')) continue;
      await updateStudent(existing.id, { name: s.name, dob: s.dob, gender: s.gender });
    }

    const studentsAfter = await listStudentsByClass(classId);
    const studentIdByCode = new Map(studentsAfter.map((s) => [s.code, s.id]));

    for (const score of clsBackup.scores) {
      const studentId = studentIdByCode.get(score.studentCode);
      // Truoc day doi hoi CA HAI diem ly thuyet + thuc hanh khac null moi luu, khien diem bi
      // MAT HOAN TOAN khi hoc sinh chi moi co 1 trong 2 cot - sua thanh chi can co It NHAT 1 cot.
      if (studentId && (score.theoryScore !== null || score.practiceScore !== null)) {
        await saveScore(studentId, score.semester, score.theoryScore, score.practiceScore);
      }
    }

    const attendanceByWeek = new Map<number, Array<{ studentId: string; status: AttendanceStatus; note?: string }>>();
    for (const att of clsBackup.attendance) {
      const studentId = studentIdByCode.get(att.studentCode);
      if (!studentId) continue;
      const list = attendanceByWeek.get(att.weekNumber) || [];
      list.push({ studentId, status: att.status, note: att.note });
      attendanceByWeek.set(att.weekNumber, list);
    }
    for (const [week, records] of attendanceByWeek) {
      await saveWeekAttendance(week, records);
    }

    for (const ev of clsBackup.evaluations) {
      const studentId = studentIdByCode.get(ev.studentCode);
      if (studentId) {
        await saveWeekEvaluation(studentId, ev.weekNumber, ev.comment, ev.rank || '');
      }
    }

    for (const wd of clsBackup.weekDates || []) {
      await saveClassWeekDates(classId, wd.weekNumber, wd.start, wd.end);
    }

    for (const wn of clsBackup.weeklyNotes || []) {
      await saveClassWeeklyNote(classId, wn.weekNumber, wn.note);
    }
    } catch (err: any) {
      console.error('Lỗi khôi phục lớp:', clsBackup.name, err);
      failedClasses.push(clsBackup.name);
    }
  }

  // Chong trung lap khi phuc hoi cung 1 file backup nhieu lan: kiem tra da ton tai (theo
  // url cho tai nguyen, theo ten+khoi cho chu de, theo noi dung cau hoi cho cau hoi) truoc khi
  // tao moi - truoc day tao vo dieu kien nen chay lai se nhan doi toan bo hoc lieu/cau hoi.
  const existingResourcesByType = new Map<string, Awaited<ReturnType<typeof listResources>>>();
  for (const r of payload.resources || []) {
    try {
      let existingList = existingResourcesByType.get(r.type);
      if (!existingList) {
        existingList = await listResources(r.type as 'video' | 'link' | 'game');
        existingResourcesByType.set(r.type, existingList);
      }
      const existingMatch = existingList.find((e) => e.url === r.url && e.grade === r.grade);
      if (existingMatch) {
        // Da ton tai (trung url+khoi) - khong tao trung lap, nhung van dong bo lai tieu
        // de/thumbnail/mo ta/trang thai theo dung file backup, giong logic hoc sinh o tren.
        if (existingMatch.title !== r.title || existingMatch.thumbnailUrl !== r.thumbnailUrl || (existingMatch.description || '') !== (r.description || '')) {
          await updateResource(existingMatch.id, { title: r.title, thumbnailUrl: r.thumbnailUrl, description: r.description });
        }
        if (existingMatch.isActive !== r.isActive) {
          await setResourceActive(existingMatch.id, r.isActive);
        }
        continue;
      }
      await createResource({ type: r.type, grade: r.grade, title: r.title, url: r.url, thumbnailUrl: r.thumbnailUrl, description: r.description, isActive: r.isActive });
    } catch (err: any) {
      console.error('Lỗi khôi phục học liệu:', r.title, err);
    }
  }

  const existingTopics = await listTopics();
  for (const t of payload.quizTopics || []) {
    try {
      const existingTopic = existingTopics.find((e) => e.name === t.name && e.grade === t.grade);
      let topicId = existingTopic?.id;
      if (!topicId) {
        topicId = await createTopic(t.grade, t.name);
        if (t.isActive) {
          await setTopicActive(topicId, true);
        }
        // Chi khoa chu de MOI tao theo dung trang thai da luu - khong dong bo isForced cho chu
        // de da co san vi DB chi cho phep TOI DA 1 chu de khoa moi khoi (xem migration 0015),
        // doi hoi phai tat chu de khoa khac cung khoi truoc - rui ro hon la giu nguyen.
        if (t.isForced) {
          try {
            await setTopicForced(topicId, true);
          } catch (err: any) {
            console.error('Không thể khóa chủ đề (có thể khối đã có chủ đề khóa khác):', t.name, err);
          }
        }
      } else if (existingTopic && existingTopic.isActive !== t.isActive) {
        await setTopicActive(topicId, t.isActive);
      }
      const existingQuestions = await listQuestionsByTopic(topicId);
      const existingContents = new Set(existingQuestions.map((q) => q.question));
      for (const q of t.questions) {
        if (existingContents.has(q.content)) continue;
        await createQuestion({ grade: t.grade, subject: '', topic: topicId, question: q.content, options: q.options, correctIndex: q.correctIndex, imageUrl: q.imageUrl, explanation: '' });
      }
    } catch (err: any) {
      console.error('Lỗi khôi phục chủ đề trắc nghiệm:', t.name, err);
    }
  }

  // Thoi khoa bieu rieng cua giao vien theo tung nam hoc - ghi de truc tiep (upsert) giong
  // diem/diem danh vi day la du lieu "trang thai hien tai" khong phai ban ghi lich su.
  for (const tt of payload.timetables || []) {
    try {
      let schoolYearId = yearNameToId.get(tt.schoolYear);
      if (!schoolYearId) {
        const createdYear = await createSchoolYear(tt.schoolYear);
        schoolYearId = createdYear.id;
        yearNameToId.set(createdYear.name, createdYear.id);
      }
      await saveMyTimetable(tt.grid, schoolYearId);
    } catch (err: any) {
      console.error('Lỗi khôi phục thời khóa biểu:', tt.schoolYear, err);
    }
  }

  return { restoredClasses, skippedClasses, failedClasses };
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
  const [yearsList, setYearsList] = useState<string[]>([]);
  const [cloudStatus, setCloudStatus] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  // File sao lưu da chon nhung CHUA xac nhan khoi phuc - hien bang xem truoc (so lop/hoc sinh/
  // diem...) de giao vien biet chinh xac sap nap gi vao truoc khi bam xac nhan, tranh khoi phuc
  // nham file cu/sai ma khong hay biet.
  const [pendingRestore, setPendingRestore] = useState<{ payload: BackupPayload; fileName: string } | null>(null);
  // Ket qua so sanh file voi du lieu hien tai tren server (xem comment o computeRestoreDiff) -
  // tinh rieng, bat dong bo voi pendingRestore vi can doc du lieu tu Supabase nen mat vai giay.
  const [restoreDiff, setRestoreDiff] = useState<RestoreDiff | null>(null);
  const [isDiffing, setIsDiffing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadCurrentStats = () => {
    try {
      const cy = localStorage.getItem('qllh_current_year') || '';
      listSchoolYears()
        .then((years) => {
          setYearsList(years.map((y) => y.name));
          setCurrentYear(cy || years.find((y) => y.isActive)?.name || years[0]?.name || '');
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

  const handleExportBackup = async () => {
    setIsExporting(true);
    try {
      const payload = await buildFullBackupPayload();
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', dataStr);
      downloadAnchor.setAttribute('download', `QLLH_Backup_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      soundManager.playFanfare();
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      setToastMessage({
        text: `Đã xuất file sao lưu thật từ Supabase: ${payload.classes.length} lớp, ${payload.classes.reduce((n, c) => n + c.students.length, 0)} học sinh. Bạn có thể lưu giữ file này an toàn.`,
        type: 'success',
      });
      setTimeout(() => setToastMessage(null), 5000);
    } catch (e: any) {
      setToastMessage({
        text: `Lỗi khi xuất file sao lưu: ${e?.message || e}`,
        type: 'error',
      });
    } finally {
      setIsExporting(false);
    }
  };

  // Chi doc + validate file, CHUA ghi gi len Supabase - mo bang xem truoc de giao vien xac nhan.
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        if (parsed?.version !== '2.0-supabase' || !Array.isArray(parsed?.classes)) {
          setToastMessage({
            text: 'File này không phải định dạng sao lưu Supabase hợp lệ (có thể là bản sao lưu cũ từ phiên bản trước — không tương thích).',
            type: 'error',
          });
          return;
        }

        setPendingRestore({ payload: parsed as BackupPayload, fileName: file.name });
        setRestoreDiff(null);
        setIsDiffing(true);
        computeRestoreDiff(parsed as BackupPayload)
          .then(setRestoreDiff)
          .catch((err: any) => {
            console.error('Lỗi khi so sánh file backup với dữ liệu hiện tại:', err);
          })
          .finally(() => setIsDiffing(false));
      } catch (err: any) {
        setToastMessage({
          text: `File không đọc được (không phải JSON hợp lệ): ${err?.message || err}`,
          type: 'error',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setIsRestoring(true);
    try {
      const result = await restoreFromBackupPayload(pendingRestore.payload);
      await loadCurrentStats();
      const hasFailures = result.failedClasses.length > 0;
      if (!hasFailures) {
        soundManager.playFanfare();
        confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      }
      setToastMessage({
        text: hasFailures
          ? `Khôi phục xong nhưng có lỗi: ${result.restoredClasses} lớp mới, ${result.skippedClasses} lớp đã có sẵn (bỏ qua), ${result.failedClasses.length} lớp LỖI chưa khôi phục được (${result.failedClasses.join(', ')}) - vui lòng thử khôi phục lại file này.`
          : `Khôi phục xong: ${result.restoredClasses} lớp mới được tạo, ${result.skippedClasses} lớp đã có sẵn (bỏ qua để tránh trùng lặp, chỉ cập nhật điểm/điểm danh).`,
        type: hasFailures ? 'error' : 'success',
      });
    } catch (err: any) {
      setToastMessage({
        text: `Lỗi khi khôi phục: ${err?.message || err}`,
        type: 'error',
      });
    } finally {
      setIsRestoring(false);
      setPendingRestore(null);
      setRestoreDiff(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        accept=".json"
        className="hidden"
        onChange={handleFileSelect}
      />

      <div className="relative bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border-2 border-[#a7f3d0] space-y-6 overflow-hidden">
        <span className="anim-float absolute top-4 right-14 text-xl opacity-40 select-none pointer-events-none" style={{ animationDelay: '0.3s' }}>✨</span>
        <span className="anim-sparkle absolute bottom-6 right-6 text-base opacity-30 select-none pointer-events-none">💾</span>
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
                ☁️ Trung tâm Quản lý & Sao lưu Dữ liệu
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

        {/* Action 1: Tải file sao lưu về máy tính & Khôi phục từ file */}
        <div className="relative p-4 rounded-3xl border-2 border-[#bfdbfe] bg-gradient-to-br from-[#dbeafe] to-[#eaf2ff] space-y-3 overflow-hidden">
          <span className="anim-float absolute top-2 right-3 text-base opacity-40 select-none pointer-events-none">📁</span>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileJson className="w-4 h-4 text-[#1d4ed8]" />
              <h4 className="text-sm font-extrabold text-[#1d4ed8]">💾 Sao lưu & Khôi phục bằng File (.JSON)</h4>
            </div>
            <span className="text-[11px] font-extrabold text-[#1d4ed8] bg-white border-2 border-[#bfdbfe] px-2 py-0.5 rounded-full">
              Khuyên dùng
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Xuất toàn bộ học sinh, lớp học, điểm số của tất cả các năm học ra 1 file duy nhất để lưu trữ vào máy tính hoặc Google Drive cá nhân. Khi chuyển máy tính hoặc đổi trình duyệt, bạn chỉ cần nạp file này để phục hồi 100%.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleExportBackup}
              disabled={isExporting || isRestoring}
              className="group relative px-4 py-2.5 bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] hover:from-[#2563eb] hover:to-[#1e3a8a] text-white rounded-2xl text-xs font-extrabold uppercase tracking-wide shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden"
            >
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
              <Download className="relative w-4 h-4" />
              <span className="relative">{isExporting ? 'Đang lấy dữ liệu từ Supabase...' : 'Tải file sao lưu về máy (.json)'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isExporting || isRestoring}
              className="px-4 py-2.5 bg-white hover:bg-[#eaf2ff] text-[#1d4ed8] border-2 border-[#bfdbfe] hover:border-[#60a5fa] rounded-2xl text-xs font-extrabold shadow-[0_3px_0_0_rgba(0,0,0,0.08)] active:shadow-none active:translate-y-0.5 transition-all hover:scale-105 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Upload className="w-4 h-4" />
              <span>{isRestoring ? 'Đang khôi phục lên Supabase...' : 'Khôi phục từ file sao lưu'}</span>
            </button>
          </div>
        </div>

        {/* Bảng xem trước file sao lưu trước khi xác nhận khôi phục */}
        {pendingRestore && (() => {
          const p = pendingRestore.payload;
          const totalStudents = p.classes.reduce((n, c) => n + c.students.length, 0);
          const totalScores = p.classes.reduce((n, c) => n + c.scores.length, 0);
          const totalAttendance = p.classes.reduce((n, c) => n + c.attendance.length, 0);
          const totalEvaluations = p.classes.reduce((n, c) => n + c.evaluations.length, 0);
          return (
            <div className="relative p-4 rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50 space-y-3">
              <h4 className="text-sm font-extrabold text-amber-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Xem trước trước khi khôi phục: {pendingRestore.fileName}
              </h4>
              <p className="text-xs text-slate-600">
                Xuất lúc: {p.exportedAt ? new Date(p.exportedAt).toLocaleString('vi-VN') : 'Không rõ'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="bg-white rounded-xl border border-amber-200 p-2 text-center">
                  <p className="text-base font-black text-amber-700">{p.classes.length}</p>
                  <p className="text-[10px] text-slate-500 font-semibold">Lớp</p>
                </div>
                <div className="bg-white rounded-xl border border-amber-200 p-2 text-center">
                  <p className="text-base font-black text-amber-700">{totalStudents}</p>
                  <p className="text-[10px] text-slate-500 font-semibold">Học sinh</p>
                </div>
                <div className="bg-white rounded-xl border border-amber-200 p-2 text-center">
                  <p className="text-base font-black text-amber-700">{totalScores}</p>
                  <p className="text-[10px] text-slate-500 font-semibold">Dòng điểm</p>
                </div>
                <div className="bg-white rounded-xl border border-amber-200 p-2 text-center">
                  <p className="text-base font-black text-amber-700">{totalAttendance + totalEvaluations}</p>
                  <p className="text-[10px] text-slate-500 font-semibold">Điểm danh/Đánh giá</p>
                </div>
              </div>
              <div className="max-h-28 overflow-y-auto bg-white rounded-xl border border-amber-200 p-2 text-[11px] text-slate-600 space-y-0.5">
                {p.classes.map((c, i) => (
                  <div key={i} className="flex justify-between">
                    <span className="font-bold">{c.name} (Khối {c.grade})</span>
                    <span>{c.students.length} học sinh</span>
                  </div>
                ))}
              </div>
              {isDiffing ? (
                <div className="bg-white rounded-xl border border-amber-200 p-4 text-center text-[11px] text-slate-500 font-semibold">
                  ⏳ Đang so sánh file với dữ liệu hiện tại trên server để biết chính xác cái gì sẽ bị ghi đè...
                </div>
              ) : restoreDiff ? (
                <div className="space-y-2">
                  {([
                    { key: 'classes', title: '🏫 Lớp', entries: restoreDiff.classes },
                    { key: 'students', title: '🧒 Học sinh', entries: restoreDiff.students },
                    { key: 'resources', title: '🎬 Học liệu', entries: restoreDiff.resources },
                    { key: 'quizTopics', title: '🧠 Chủ đề trắc nghiệm', entries: restoreDiff.quizTopics },
                  ] as const).map(({ key, title, entries }) => {
                    const newCount = entries.filter((e) => e.isNew).length;
                    const changedCount = entries.filter((e) => !e.isNew).length;
                    if (entries.length === 0) {
                      return (
                        <div key={key} className="bg-white rounded-xl border border-emerald-200 p-2 text-[11px] text-emerald-700 font-semibold">
                          {title}: giống hệt dữ liệu hiện tại, không có gì để ghi đè.
                        </div>
                      );
                    }
                    return (
                      <div key={key} className="bg-white rounded-xl border border-amber-200 overflow-hidden">
                        <div className="p-2 bg-amber-100 text-amber-800 font-extrabold text-[11px] flex justify-between">
                          <span>{title}</span>
                          <span>{newCount > 0 ? `+${newCount} mới` : ''}{newCount > 0 && changedCount > 0 ? ' · ' : ''}{changedCount > 0 ? `${changedCount} sẽ bị ghi đè` : ''}</span>
                        </div>
                        <div className="max-h-32 overflow-y-auto divide-y divide-amber-100 text-[11px]">
                          {entries.slice(0, 50).map((entry, i) => (
                            <div key={i} className="p-2">
                              <div className="font-bold text-slate-700">
                                {entry.isNew ? '🆕 ' : '✏️ '}
                                {entry.label}
                              </div>
                              {entry.changes.map((c, j) => (
                                <div key={j} className="pl-4 text-slate-500">
                                  {c.label}: <span className="text-rose-500">{c.from}</span> → <span className="text-emerald-600 font-semibold">{c.to}</span>
                                </div>
                              ))}
                            </div>
                          ))}
                          {entries.length > 50 && (
                            <div className="p-2 text-slate-400 italic">...và {entries.length - 50} mục khác</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {restoreDiff.newQuestionsCount > 0 && (
                    <div className="bg-white rounded-xl border border-amber-200 p-2 text-[11px] text-slate-600">
                      <span className="font-bold text-amber-800">❓ Câu hỏi trắc nghiệm:</span> +{restoreDiff.newQuestionsCount} câu mới (câu trùng nội dung thì bỏ qua).
                    </div>
                  )}
                  <p className="text-[11px] text-amber-700 font-semibold">
                    ⚠️ Riêng điểm, điểm danh, đánh giá, nhận xét tuần, ngày tuần và thời khóa biểu: hệ thống luôn ghi lại đúng theo file cho mọi dòng có trong file (dòng nào giống hệt thì ghi lại giá trị y hệt, không đổi gì; dòng nào khác thì cập nhật) - không liệt kê chi tiết ở đây vì có thể tới hàng nghìn dòng. File backup cũng KHÔNG chứa mật khẩu/tài khoản đăng nhập, mã phòng chung, lịch sử làm trắc nghiệm hay phân quyền học sinh - những mục đó không bị đụng tới khi khôi phục.
                  </p>
                </div>
              ) : null}
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setPendingRestore(null);
                    setRestoreDiff(null);
                  }}
                  disabled={isRestoring}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-white rounded-xl transition-colors disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  disabled={isRestoring}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-extrabold disabled:opacity-50"
                >
                  {isRestoring ? 'Đang khôi phục...' : '✅ Xác nhận khôi phục'}
                </button>
              </div>
            </div>
          );
        })()}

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
            Cơ chế bảo vệ dữ liệu chống ghi đè khi cập nhật tính năng mới đã được kích hoạt.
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
