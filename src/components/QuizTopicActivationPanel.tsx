import React, { useState, useEffect } from 'react';
import { CheckSquare, Square, Plus, BookOpen, Layers, Check, Loader2, Lock, LockOpen, Pencil, Trash2, X } from 'lucide-react';
import { listTopics, setTopicActive, setTopicForced, createTopic, renameTopic, deleteTopic, QuizTopicItem } from '../services/quizService';

interface QuizTopicActivationPanelProps {
  grade: number | 'all';
  selectedTopicId?: string | null;
  onSelectTopic?: (topicId: string | null) => void;
}

export const QuizTopicActivationPanel: React.FC<QuizTopicActivationPanelProps> = ({
  grade,
  selectedTopicId = null,
  onSelectTopic,
}) => {
  const [topics, setTopics] = useState<QuizTopicItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicGrade, setNewTopicGrade] = useState<number>(grade === 'all' ? 1 : grade);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [forcingTopicId, setForcingTopicId] = useState<string | null>(null);
  const [renamingTopicId, setRenamingTopicId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [isSavingRename, setIsSavingRename] = useState(false);
  const [deletingTopicId, setDeletingTopicId] = useState<string | null>(null);

  const fetchTopics = async () => {
    setLoading(true);
    try {
      const data = await listTopics();
      setTopics(data);
    } catch (err: any) {
      console.error('Lỗi tải danh sách chủ đề:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTopics();
  }, []);

  useEffect(() => {
    if (grade !== 'all') {
      setNewTopicGrade(grade);
    }
  }, [grade]);

  const displayTopics = grade === 'all' ? topics : topics.filter((t) => t.grade === grade);
  const allActive = displayTopics.length > 0 && displayTopics.every((t) => t.isActive);

  const handleToggleOne = async (e: React.MouseEvent, topic: QuizTopicItem) => {
    e.stopPropagation();
    const nextStatus = !topic.isActive;
    try {
      await setTopicActive(topic.id, nextStatus);
      setTopics((prev) =>
        prev.map((t) => (t.id === topic.id ? { ...t, isActive: nextStatus } : t))
      );
    } catch (err: any) {
      alert(`Không thể đổi trạng thái chủ đề: ${err.message}`);
    }
  };

  const handleToggleForced = async (e: React.MouseEvent, topic: QuizTopicItem) => {
    e.stopPropagation();
    const nextForced = !topic.isForced;
    setForcingTopicId(topic.id);
    try {
      if (nextForced) {
        // Đảm bảo ràng buộc tối đa 1 chủ đề bị khóa mỗi khối: tắt các chủ đề khác
        // cùng khối trước (tuần tự, tránh xung đột unique partial index ở DB),
        // rồi mới khóa chủ đề này.
        const othersSameGradeForced = topics.filter(
          (t) => t.grade === topic.grade && t.id !== topic.id && t.isForced
        );
        for (const other of othersSameGradeForced) {
          await setTopicForced(other.id, false);
        }
        await setTopicForced(topic.id, true);
      } else {
        await setTopicForced(topic.id, false);
      }
      await fetchTopics();
    } catch (err: any) {
      alert(`Không thể cập nhật trạng thái khóa chủ đề: ${err.message}`);
    } finally {
      setForcingTopicId(null);
    }
  };

  const handleToggleAll = async () => {
    const nextStatus = !allActive;
    try {
      await Promise.all(displayTopics.map((t) => setTopicActive(t.id, nextStatus)));
      const updatedIds = new Set(displayTopics.map((t) => t.id));
      setTopics((prev) =>
        prev.map((t) => (updatedIds.has(t.id) ? { ...t, isActive: nextStatus } : t))
      );
    } catch (err: any) {
      alert(`Không thể cập nhật tất cả chủ đề: ${err.message}`);
    }
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicName.trim()) return;

    setIsSubmitting(true);
    try {
      const newId = await createTopic(newTopicGrade, newTopicName.trim());
      setTopics((prev) => [
        ...prev,
        {
          id: newId,
          grade: newTopicGrade,
          name: newTopicName.trim(),
          isActive: false,
          isForced: false,
          questionCount: 0,
        },
      ]);
      setNewTopicName('');
      setShowAddModal(false);
    } catch (err: any) {
      alert(`Lỗi tạo chủ đề mới: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const startRenameTopic = (e: React.MouseEvent, topic: QuizTopicItem) => {
    e.stopPropagation();
    setRenamingTopicId(topic.id);
    setRenameValue(topic.name);
  };

  const cancelRenameTopic = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setRenamingTopicId(null);
    setRenameValue('');
  };

  const saveRenameTopic = async (e: React.FormEvent | React.MouseEvent, topicId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!renameValue.trim()) return;
    setIsSavingRename(true);
    try {
      await renameTopic(topicId, renameValue.trim());
      setTopics((prev) =>
        prev.map((t) => (t.id === topicId ? { ...t, name: renameValue.trim() } : t))
      );
      setRenamingTopicId(null);
    } catch (err: any) {
      alert(`Không thể đổi tên chủ đề: ${err.message}`);
    } finally {
      setIsSavingRename(false);
    }
  };

  const handleDeleteTopic = async (e: React.MouseEvent, topic: QuizTopicItem) => {
    e.stopPropagation();
    if (
      !confirm(
        `Xóa chủ đề "${topic.name}"?\n\nToàn bộ ${topic.questionCount} câu hỏi trong chủ đề này sẽ bị xóa vĩnh viễn.`
      )
    ) {
      return;
    }
    setDeletingTopicId(topic.id);
    try {
      await deleteTopic(topic.id);
      setTopics((prev) => prev.filter((t) => t.id !== topic.id));
      if (selectedTopicId === topic.id && onSelectTopic) onSelectTopic(null);
    } catch (err: any) {
      alert(`Không thể xóa chủ đề: ${err.message}`);
    } finally {
      setDeletingTopicId(null);
    }
  };

  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-[#d1fae5] via-[#eafff4] to-[#bbf7d0] rounded-3xl p-5 border-2 border-[#34d399] shadow-[0_4px_0_0_rgba(0,0,0,0.05)] space-y-4">
      <span className="anim-float absolute top-3 right-6 text-lg opacity-40 select-none pointer-events-none" style={{ animationDelay: '0.4s' }}>🗂️</span>
      {/* Header */}
      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b-2 border-[#a7f3d0]">
        <div className="flex items-center gap-2.5">
          <div className="group w-10 h-10 rounded-2xl bg-gradient-to-br from-[#34d399] to-[#047857] text-white flex items-center justify-center shadow-sm transition-transform duration-300 hover:scale-110 hover:-rotate-6">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-[#047857] text-sm">🗂️ Quản lý & Kích hoạt chủ đề thi</h3>
            <p className="text-[11px] text-slate-600 font-medium">
              Tick chọn chủ đề để cho phép học sinh vào làm bài thi trực tuyến
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {displayTopics.length > 0 && (
            <button
              onClick={handleToggleAll}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border-2 transition-all cursor-pointer ${
                allActive
                  ? 'bg-[#059669] text-white border-[#047857] shadow-[0_3px_0_0_rgba(0,0,0,0.15)]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {allActive ? (
                <CheckSquare className="w-4 h-4" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              <span>{allActive ? 'Bỏ kích hoạt tất cả' : 'Kích hoạt tất cả'}</span>
            </button>
          )}

          <button
            onClick={() => setShowAddModal(true)}
            className="group relative overflow-hidden px-3 py-1.5 bg-gradient-to-r from-[#10b981] to-[#047857] hover:from-[#059669] hover:to-[#065f46] text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all cursor-pointer"
          >
            <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
            <Plus className="relative w-3.5 h-3.5" />
            <span className="relative">Thêm chủ đề</span>
          </button>
        </div>
      </div>

      {/* Topics List */}
      {loading ? (
        <div className="flex items-center justify-center py-6 text-[#047857] text-xs font-bold gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Đang tải danh sách chủ đề...</span>
        </div>
      ) : displayTopics.length === 0 ? (
        <div className="text-center py-6 text-xs text-[#047857] font-bold border-2 border-dashed border-[#a7f3d0] rounded-2xl bg-white/60">
          Chưa có chủ đề nào cho khối lớp này. Bấm "+ Thêm chủ đề" để bắt đầu.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {displayTopics.map((topic) => {
            const isSelected = selectedTopicId === topic.id;
            const isForcingThis = forcingTopicId === topic.id;
            return (
              <div
                key={topic.id}
                className={`group p-3 rounded-2xl border-2 transition-all duration-200 flex flex-col gap-2 hover:-translate-y-0.5 hover:shadow-[0_4px_10px_-3px_rgba(0,0,0,0.15)] ${
                  topic.isForced
                    ? 'border-amber-400 bg-gradient-to-br from-amber-50 to-[#fff7e8] shadow-[0_3px_0_0_rgba(0,0,0,0.08)]'
                    : isSelected
                    ? 'border-[#34d399] bg-gradient-to-br from-[#d1fae5] to-[#eafff4] shadow-[0_3px_0_0_rgba(0,0,0,0.08)]'
                    : 'border-[#d1fae5] hover:border-[#34d399] bg-white'
                }`}
              >
                {renamingTopicId === topic.id ? (
                  <form onSubmit={(e) => saveRenameTopic(e, topic.id)} className="flex items-center gap-1.5">
                    <input
                      autoFocus
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 min-w-0 px-2 py-1 text-xs font-bold border border-emerald-300 rounded-lg focus:outline-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={isSavingRename}
                      onClick={(e) => e.stopPropagation()}
                      className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 shrink-0 cursor-pointer disabled:opacity-50"
                      title="Lưu tên"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={cancelRenameTopic}
                      className="p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 shrink-0 cursor-pointer"
                      title="Hủy"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <div
                    onClick={() => onSelectTopic && onSelectTopic(isSelected ? null : topic.id)}
                    className="flex items-center justify-between gap-2.5 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#34d399] to-[#047857] text-white shrink-0 transition-transform duration-200 group-hover:scale-110">
                          K{topic.grade}
                        </span>
                        <h4 className="text-xs font-bold text-slate-800 truncate" title={topic.name}>
                          {topic.name}
                        </h4>
                        {topic.isForced && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-400 text-white flex items-center gap-1 shrink-0">
                            <Lock className="w-2.5 h-2.5" />
                            Đang khóa
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#047857] font-bold mt-0.5">
                        📝 {topic.questionCount} câu hỏi
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => startRenameTopic(e, topic)}
                        className="p-1.5 rounded-xl text-[#1d4ed8] bg-white hover:bg-blue-50 border-2 border-blue-200 transition-all cursor-pointer"
                        title="Đổi tên chủ đề"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteTopic(e, topic)}
                        disabled={deletingTopicId === topic.id}
                        className="p-1.5 rounded-xl text-rose-600 bg-white hover:bg-rose-50 border-2 border-rose-200 transition-all cursor-pointer disabled:opacity-50"
                        title="Xóa chủ đề"
                      >
                        {deletingTopicId === topic.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {/* Checkbox toggle status */}
                      <button
                        type="button"
                        onClick={(e) => handleToggleOne(e, topic)}
                        className={`px-2 py-1.5 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-1 ${
                          topic.isActive
                            ? 'bg-[#059669] text-white border-[#047857] shadow-[0_2px_0_0_rgba(0,0,0,0.15)]'
                            : 'bg-white text-slate-400 border-slate-200 hover:bg-slate-100'
                        }`}
                        title={topic.isActive ? 'Học sinh đang thấy chủ đề này - Bấm để ẩn đi' : 'Học sinh đang không thấy chủ đề này - Bấm để hiện ra'}
                      >
                        {topic.isActive ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                        <span className="text-[10px] font-extrabold whitespace-nowrap">
                          {topic.isActive ? 'Hiện' : 'Ẩn'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Công tắc khóa chủ đề - chỉ hiện với chủ đề đang active */}
                {topic.isActive && (
                  <button
                    type="button"
                    onClick={(e) => handleToggleForced(e, topic)}
                    disabled={isForcingThis}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border-2 transition-all cursor-pointer disabled:opacity-50 ${
                      topic.isForced
                        ? 'bg-amber-400 border-amber-500 text-white hover:bg-amber-500'
                        : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-100'
                    }`}
                    title="Khóa chủ đề này, ẩn các chủ đề khác với học sinh"
                  >
                    <span className="flex items-center gap-1.5">
                      {topic.isForced ? (
                        <Lock className="w-3 h-3 text-amber-700" />
                      ) : (
                        <LockOpen className="w-3 h-3 text-slate-400" />
                      )}
                      <span>Khóa chủ đề này cho học sinh (ẩn các chủ đề khác)</span>
                    </span>
                    {isForcingThis && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Add Topic Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="font-bold text-slate-900 text-base mb-1">Thêm chủ đề kiểm tra mới</h3>
            <p className="text-xs text-slate-500 mb-4">
              Tạo chủ đề để nhóm các câu hỏi trắc nghiệm theo bài học
            </p>

            <form onSubmit={handleAddTopic} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Khối lớp</label>
                <select
                  value={newTopicGrade}
                  onChange={(e) => setNewTopicGrade(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-emerald-500"
                >
                  {[1, 2, 3, 4, 5].map((g) => (
                    <option key={g} value={g}>
                      Khối lớp {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tên chủ đề</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Ôn tập phép cộng trong phạm vi 100"
                  value={newTopicName}
                  onChange={(e) => setNewTopicName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-emerald-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="group relative overflow-hidden px-4 py-2 bg-gradient-to-r from-[#10b981] to-[#047857] hover:from-[#059669] hover:to-[#065f46] text-white rounded-xl text-xs font-extrabold shadow-[0_3px_0_0_rgba(0,0,0,0.15)] active:shadow-none active:translate-y-0.5 transition-all disabled:opacity-60"
                >
                  <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                  <span className="relative">{isSubmitting ? 'Đang tạo...' : '✨ Tạo chủ đề'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
