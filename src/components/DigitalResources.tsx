import React, { useState, useEffect } from 'react';
import {
  Video,
  Play,
  FileText,
  Eye,
  Clock,
  Plus,
  ExternalLink,
  BookOpen,
  X,
  Share2,
  Pencil,
  Trash2,
  Power,
} from 'lucide-react';
import { DigitalResource, Resource } from '../types';
import { listResources, createResource, updateResource, deleteResource, setResourceActive } from '../services/resourcesService';
import { SaveLinkForm } from './resources/SaveLinkForm';

interface DigitalResourcesProps {
  isAdmin?: boolean;
}

const PLACEHOLDER_THUMBNAIL =
  'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&auto=format&fit=crop&q=80';

// Bảng màu xoay vòng cho thẻ "Liên kết trang web đã lưu" - gradient dam, nhieu mau cho de phan biet
const LINK_CARD_COLORS = [
  { bg: 'bg-gradient-to-br from-emerald-50 to-emerald-100', border: 'border-emerald-300', iconBg: 'bg-gradient-to-br from-emerald-200 to-emerald-300', iconText: 'text-emerald-600', badgeBg: 'bg-emerald-100', badgeText: 'text-emerald-700', deco: '🌱' },
  { bg: 'bg-gradient-to-br from-blue-50 to-blue-100', border: 'border-blue-300', iconBg: 'bg-gradient-to-br from-blue-200 to-blue-300', iconText: 'text-blue-600', badgeBg: 'bg-blue-100', badgeText: 'text-blue-700', deco: '🔷' },
  { bg: 'bg-gradient-to-br from-amber-50 to-amber-100', border: 'border-amber-300', iconBg: 'bg-gradient-to-br from-amber-200 to-amber-300', iconText: 'text-amber-600', badgeBg: 'bg-amber-100', badgeText: 'text-amber-700', deco: '⭐' },
  { bg: 'bg-gradient-to-br from-fuchsia-50 to-fuchsia-100', border: 'border-fuchsia-300', iconBg: 'bg-gradient-to-br from-fuchsia-200 to-fuchsia-300', iconText: 'text-fuchsia-600', badgeBg: 'bg-fuchsia-100', badgeText: 'text-fuchsia-700', deco: '🎀' },
  { bg: 'bg-gradient-to-br from-sky-50 to-sky-100', border: 'border-sky-300', iconBg: 'bg-gradient-to-br from-sky-200 to-sky-300', iconText: 'text-sky-600', badgeBg: 'bg-sky-100', badgeText: 'text-sky-700', deco: '💧' },
  { bg: 'bg-gradient-to-br from-rose-50 to-rose-100', border: 'border-rose-300', iconBg: 'bg-gradient-to-br from-rose-200 to-rose-300', iconText: 'text-rose-600', badgeBg: 'bg-rose-100', badgeText: 'text-rose-700', deco: '🌸' },
];

export const DigitalResources: React.FC<DigitalResourcesProps> = ({ isAdmin = true }) => {
  const [resources, setResources] = useState<DigitalResource[]>([]);
  const [links, setLinks] = useState<Resource[]>([]);
  const [selectedGrade, setSelectedGrade] = useState<number | 'all'>('all');
  const [activeVideo, setActiveVideo] = useState<DigitalResource | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSaveLinkForm, setShowSaveLinkForm] = useState(false);
  const [editingLink, setEditingLink] = useState<Resource | null>(null);
  const [editingVideo, setEditingVideo] = useState<DigitalResource | null>(null);

  // New resource form state
  const [newTitle, setNewTitle] = useState('');
  const [newGrade, setNewGrade] = useState(3);
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const refreshResources = async () => {
    try {
      const [videoData, linkData] = await Promise.all([listResources('video'), listResources('link')]);
      setResources(
        videoData.map((r) => ({
          id: r.id,
          grade: r.grade || 1,
          title: r.title,
          lessonNumber: '',
          subject: `Khối ${r.grade || 1}`,
          duration: '',
          videoUrl: r.url,
          description: r.description || '',
          thumbnail: r.thumbnailUrl || PLACEHOLDER_THUMBNAIL,
          views: 0,
          materialsCount: 0,
          isActive: r.isActive,
        }))
      );
      setLinks(linkData);
    } catch (err) {
      console.error('Lỗi tải học liệu số:', err);
    }
  };

  useEffect(() => {
    refreshResources();
  }, []);

  const filteredResources = resources.filter(
    (res) => selectedGrade === 'all' || res.grade === selectedGrade
  );
  // Liên kết trang web không còn phân theo khối lớp nữa nên luôn hiện hết, không lọc theo selectedGrade
  const filteredLinks = links;

  const handleDeleteLink = async (id: string) => {
    if (!confirm('Xóa liên kết này?')) return;
    try {
      if (editingLink?.id === id) setEditingLink(null);
      await deleteResource(id);
      await refreshResources();
    } catch (err: any) {
      alert(`Không thể xóa liên kết: ${err.message || 'Lỗi không xác định'}`);
    }
  };

  const handleAddResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      if (editingVideo) {
        await updateResource(editingVideo.id, {
          grade: newGrade,
          title: newTitle.trim(),
          url: newVideoUrl.trim() || editingVideo.videoUrl,
          description: newDescription.trim(),
        });
      } else {
        await createResource({
          type: 'video',
          grade: newGrade,
          title: newTitle.trim(),
          url: newVideoUrl.trim() || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          thumbnailUrl: PLACEHOLDER_THUMBNAIL,
          description: newDescription.trim(),
          isActive: true,
        });
      }
      await refreshResources();
      setShowAddModal(false);
      setEditingVideo(null);
      setNewTitle('');
      setNewVideoUrl('');
      setNewDescription('');
    } catch (err: any) {
      alert(`Không thể lưu học liệu: ${err.message || 'Lỗi không xác định'}`);
    }
  };

  const handleStartEditVideo = (res: DigitalResource) => {
    setEditingVideo(res);
    setNewTitle(res.title);
    setNewGrade(res.grade);
    setNewVideoUrl(res.videoUrl || '');
    setNewDescription(res.description || '');
    setShowAddModal(true);
  };

  const handleDeleteVideo = async (id: string) => {
    if (!confirm('Xóa video bài giảng này?')) return;
    try {
      await deleteResource(id);
      await refreshResources();
    } catch (err: any) {
      alert(`Không thể xóa video: ${err.message || 'Lỗi không xác định'}`);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-br from-[#ede9fe] via-[#f5f0ff] to-[#ddd1ff] p-5 rounded-3xl border-2 border-[#a78bfa] shadow-[0_4px_0_0_rgba(0,0,0,0.08)] overflow-hidden">
        <span className="anim-float absolute top-3 right-20 text-xl opacity-60 select-none pointer-events-none" style={{ animationDelay: '0.2s' }}>📚</span>
        <span className="anim-sparkle absolute bottom-3 right-6 text-lg opacity-50 select-none pointer-events-none">🌈</span>
        <span className="anim-float absolute top-4 left-1/3 text-lg opacity-40 select-none pointer-events-none hidden sm:inline" style={{ animationDelay: '0.7s' }}>🎥</span>
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white bg-gradient-to-r from-[#8b5cf6] to-[#6d28d9] px-2.5 py-0.5 rounded-full">
              🎬 Kho học liệu điện tử
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500 font-medium">Video bài giảng Khối 1 - 5</span>
          </div>
          <h2 className="text-2xl font-extrabold text-[#6d28d9] mt-1.5">Học liệu số 🎬</h2>
          <p className="text-xs text-slate-600 mt-0.5 font-medium">
            Quản lý liên kết video bài giảng, giáo án điện tử theo từng khối lớp
          </p>
        </div>

        {isAdmin && (
          <div className="relative flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                setEditingLink(null);
                setShowSaveLinkForm((prev) => !prev);
              }}
              className="group relative inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-gradient-to-r from-[#10b981] to-[#047857] hover:from-[#059669] hover:to-[#065f46] text-white rounded-xl text-xs font-extrabold uppercase tracking-wide shadow-[0_3px_0_0_rgba(0,0,0,0.2)] active:shadow-none active:translate-y-0.5 transition-all shrink-0 overflow-hidden"
            >
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
              <Plus className="relative w-4 h-4 transition-transform group-hover:rotate-90" />
              <span className="relative">Lưu link website</span>
            </button>
            <button
              onClick={() => {
                setEditingVideo(null);
                setNewTitle('');
                setNewVideoUrl('');
                setNewDescription('');
                setNewGrade(3);
                setShowAddModal(true);
              }}
              className="group relative inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-gradient-to-r from-[#8b5cf6] to-[#6d28d9] hover:from-[#7c3aed] hover:to-[#5b21b6] text-white rounded-xl text-xs font-extrabold uppercase tracking-wide shadow-[0_3px_0_0_rgba(0,0,0,0.2)] active:shadow-none active:translate-y-0.5 transition-all shrink-0 overflow-hidden"
            >
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
              <Plus className="relative w-4 h-4 transition-transform group-hover:rotate-90" />
              <span className="relative">Thêm liên kết video mới</span>
            </button>
          </div>
        )}
      </div>

      {(showSaveLinkForm || editingLink) && (
        <SaveLinkForm
          key={editingLink?.id || 'new'}
          type="link"
          editing={editingLink}
          onSaved={() => {
            setShowSaveLinkForm(false);
            setEditingLink(null);
            refreshResources();
          }}
          onCancel={() => {
            setShowSaveLinkForm(false);
            setEditingLink(null);
          }}
        />
      )}

      {/* Grade Selector Dropdown */}
      <div className="flex items-center gap-2 bg-white p-2.5 rounded-2xl border-2 border-[#ddd6fe] shadow-[0_3px_0_0_rgba(0,0,0,0.05)]">
        <select
          value={selectedGrade}
          onChange={(e) => setSelectedGrade(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="px-3 py-1.5 rounded-xl text-xs font-bold border-2 border-[#ddd6fe] bg-white text-[#6d28d9] cursor-pointer"
        >
          <option value="all">🌈 Tất cả các khối</option>
          {[1, 2, 3, 4, 5].map((grade) => (
            <option key={grade} value={grade}>
              Khối lớp {grade}
            </option>
          ))}
        </select>
        <span className="text-xs font-bold text-[#7c3aed] bg-gradient-to-r from-[#ede9fe] to-[#f5f0ff] px-2.5 py-1 rounded-full ml-auto mr-1 hidden sm:inline">
          🎞️ {filteredResources.length} video bài giảng
        </span>
      </div>

      {/* Saved Website Links (separate from video lessons) - to bang voi the video ben duoi */}
      {filteredLinks.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide flex items-center gap-2">
            <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#34d399] to-[#047857] flex items-center justify-center shrink-0 shadow-[0_2px_0_0_rgba(0,0,0,0.2)]">
              <Share2 className="w-4 h-4 text-white" />
            </span>
            🔗 Liên kết trang web đã lưu
            <span className="text-xs font-extrabold bg-[#eafff4] text-[#047857] border-2 border-[#a7f3d0] px-2.5 py-0.5 rounded-full">
              {filteredLinks.length}
            </span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredLinks.map((link, idx) => {
              const palette = LINK_CARD_COLORS[idx % LINK_CARD_COLORS.length];
              return (
                <div
                  key={link.id}
                  className={`group relative ${palette.bg} rounded-3xl border-2 ${palette.border} shadow-[0_4px_0_0_rgba(0,0,0,0.08)] hover:shadow-[0_8px_16px_-4px_rgba(0,0,0,0.18)] hover:-translate-y-1 hover:scale-[1.02] transition-all duration-200 overflow-hidden flex flex-col justify-between`}
                >
                  <span className="anim-float absolute top-2 right-2 z-10 text-base opacity-70 group-hover:opacity-100 transition-opacity select-none pointer-events-none">
                    {palette.deco}
                  </span>
                  <div>
                    {/* Thumbnail / Icon area - cung kich thuoc voi the video (aspect-video) */}
                    <a href={link.url} target="_blank" rel="noopener noreferrer">
                      <div className={`relative aspect-video w-full ${palette.iconBg} overflow-hidden cursor-pointer flex items-center justify-center`}>
                        {link.thumbnailUrl ? (
                          <img
                            src={link.thumbnailUrl}
                            alt={link.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <ExternalLink className={`w-14 h-14 ${palette.iconText} opacity-70`} />
                        )}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                          <div className="w-12 h-12 rounded-full bg-white/90 text-slate-700 flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                            <ExternalLink className="w-5 h-5" />
                          </div>
                        </div>
                        <div className="absolute top-2.5 right-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shadow-xs ${
                              link.isActive !== false ? 'bg-[#059669] text-white' : 'bg-slate-800/80 text-slate-300'
                            }`}
                          >
                            {link.isActive !== false ? '✅ Mở' : '🔒 Ẩn'}
                          </span>
                        </div>
                      </div>
                    </a>

                    {/* Information */}
                    <div className="p-4 space-y-1">
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block font-extrabold text-slate-900 text-base line-clamp-1 hover:text-emerald-700 transition-colors"
                      >
                        {link.title}
                      </a>
                      <span className="block text-xs text-slate-400 truncate">{link.url}</span>
                      {link.description && (
                        <p className="text-xs text-slate-600 line-clamp-2 pt-1">{link.description}</p>
                      )}
                    </div>
                  </div>

                  {/* Bottom Meta */}
                  <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${palette.iconText} hover:underline font-bold flex items-center gap-1.5`}
                    >
                      <span>Mở liên kết</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {isAdmin && (
                      <div className="flex items-center gap-3">
                        <button
                          onClick={async () => {
                            try {
                              await setResourceActive(link.id, link.isActive === false);
                              refreshResources();
                            } catch (err: any) {
                              alert(`Lỗi: ${err.message}`);
                            }
                          }}
                          className={`font-bold flex items-center gap-1 cursor-pointer ${
                            link.isActive !== false ? 'text-emerald-600 hover:text-emerald-800' : 'text-slate-400 hover:text-slate-600'
                          }`}
                          title={link.isActive !== false ? 'Đang mở cho học sinh - bấm để ẩn' : 'Đang ẩn khỏi học sinh - bấm để mở'}
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>{link.isActive !== false ? 'Ẩn' : 'Mở'}</span>
                        </button>
                        <button
                          onClick={() => {
                            setShowSaveLinkForm(false);
                            setEditingLink(link);
                          }}
                          className="text-indigo-500 hover:text-indigo-700 font-bold flex items-center gap-1 cursor-pointer"
                          title="Sửa liên kết"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Sửa</span>
                        </button>
                        <button
                          onClick={() => handleDeleteLink(link.id)}
                          className="text-slate-400 hover:text-rose-600 font-bold flex items-center gap-1 cursor-pointer"
                          title="Xóa liên kết"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Resources Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredResources.map((res) => (
          <div
            key={res.id}
            className="group relative bg-gradient-to-br from-white to-[#f5f0ff] rounded-3xl border-2 border-[#ddd6fe] shadow-[0_4px_0_0_rgba(0,0,0,0.08)] hover:shadow-[0_8px_16px_-4px_rgba(0,0,0,0.18)] hover:-translate-y-1 hover:scale-[1.02] hover:border-[#a78bfa] transition-all duration-200 overflow-hidden flex flex-col justify-between"
          >
            <span className="anim-sparkle absolute top-2 right-2 z-10 text-sm opacity-0 group-hover:opacity-80 transition-opacity select-none pointer-events-none">🎬</span>
            <div>
              {/* Thumbnail */}
              <div
                onClick={() => setActiveVideo(res)}
                className="relative aspect-video w-full bg-slate-900 overflow-hidden cursor-pointer"
              >
                <img
                  src={res.thumbnail}
                  alt={res.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-white/90 text-purple-600 flex items-center justify-center shadow-lg group-hover:scale-125 group-hover:rotate-12 transition-transform">
                    <Play className="w-5 h-5 fill-purple-600 ml-0.5" />
                  </div>
                </div>
                <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-purple-500 to-purple-700 text-white text-[11px] font-bold">
                  Khối {res.grade}
                </div>
                <div className="absolute top-2.5 right-2.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shadow-xs ${
                      res.isActive !== false ? 'bg-[#059669] text-white' : 'bg-slate-800/80 text-slate-300'
                    }`}
                  >
                    {res.isActive !== false ? '✅ Mở' : '🔒 Ẩn'}
                  </span>
                </div>
              </div>

              {/* Information */}
              <div className="p-4 space-y-2">
                <h4
                  onClick={() => setActiveVideo(res)}
                  className="font-bold text-slate-900 text-sm line-clamp-1 hover:text-purple-600 cursor-pointer"
                >
                  {res.title}
                </h4>
                {res.description && (
                  <p className="text-xs text-slate-500 line-clamp-2">{res.description}</p>
                )}
              </div>
            </div>

            {/* Bottom Meta */}
            <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <button
                onClick={() => setActiveVideo(res)}
                className="text-purple-600 hover:text-purple-700 font-semibold flex items-center gap-1"
              >
                <span>Xem bài giảng</span>
                <Play className="w-3 h-3 fill-purple-600" />
              </button>
              {isAdmin && (
                <div className="flex items-center gap-3">
                  <button
                    onClick={async () => {
                      try {
                        await setResourceActive(res.id, res.isActive === false);
                        refreshResources();
                      } catch (err: any) {
                        alert(`Lỗi: ${err.message}`);
                      }
                    }}
                    className={`font-bold flex items-center gap-1 cursor-pointer ${
                      res.isActive !== false ? 'text-emerald-600 hover:text-emerald-800' : 'text-slate-400 hover:text-slate-600'
                    }`}
                    title={res.isActive !== false ? 'Đang mở cho học sinh - bấm để ẩn' : 'Đang ẩn khỏi học sinh - bấm để mở'}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{res.isActive !== false ? 'Ẩn' : 'Mở'}</span>
                  </button>
                  <button
                    onClick={() => handleStartEditVideo(res)}
                    className="text-indigo-500 hover:text-indigo-700 font-bold flex items-center gap-1 cursor-pointer"
                    title="Sửa video bài giảng"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Sửa</span>
                  </button>
                  <button
                    onClick={() => handleDeleteVideo(res.id)}
                    className="text-slate-400 hover:text-rose-600 font-bold flex items-center gap-1 cursor-pointer"
                    title="Xóa video bài giảng"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Video Player Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="px-2 py-0.5 rounded bg-purple-600 text-xs font-bold">
                  Khối {activeVideo.grade}
                </span>
                <h3 className="font-bold text-sm sm:text-base truncate max-w-md">
                  {activeVideo.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveVideo(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Video Player Frame */}
            <div className="aspect-video bg-black w-full flex items-center justify-center relative">
              {activeVideo.videoUrl ? (
                <video
                  src={activeVideo.videoUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-white text-center p-6">
                  <Play className="w-12 h-12 mx-auto mb-2 text-purple-400" />
                  <p>Trình phát video bài giảng đang kết nối...</p>
                </div>
              )}
            </div>

            {/* Video details & teacher attachments */}
            <div className="p-6 space-y-4 bg-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h4 className="font-bold text-slate-800 text-lg">{activeVideo.title}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Khối {activeVideo.grade}</p>
                  {activeVideo.description && (
                    <p className="text-xs text-slate-600 mt-2">{activeVideo.description}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add New Resource Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-gradient-to-br from-white to-[#f5f0ff] rounded-3xl shadow-xl border-2 border-[#a78bfa] w-full max-w-md p-6 space-y-4">
            <h3 className="font-extrabold text-[#6d28d9] text-lg">
              {editingVideo ? '✏️ Sửa video bài giảng' : '🎬 Thêm video bài giảng mới'}
            </h3>
            <form onSubmit={handleAddResource} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Tên bài giảng</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Bài 3: Khám phá thế giới đa phương tiện"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Khối lớp</label>
                <select
                  value={newGrade}
                  onChange={(e) => setNewGrade(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  {[1, 2, 3, 4, 5].map((g) => (
                    <option key={g} value={g}>
                      Khối {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Đường dẫn Video (URL)</label>
                <input
                  type="text"
                  placeholder="https://... hoặc link bài giảng"
                  value={newVideoUrl}
                  onChange={(e) => setNewVideoUrl(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Ghi chú / mô tả (hiển thị cho học sinh)</label>
                <textarea
                  placeholder="Ví dụ: Bài giảng ôn tập chương 1, xem trước khi làm bài kiểm tra"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingVideo(null);
                  }}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="relative overflow-hidden px-4 py-2 text-xs font-extrabold uppercase tracking-wide bg-gradient-to-r from-[#8b5cf6] to-[#6d28d9] text-white rounded-xl hover:from-[#7c3aed] hover:to-[#5b21b6] shadow-[0_3px_0_0_rgba(0,0,0,0.2)] active:shadow-none active:translate-y-0.5 transition-all group"
                >
                  <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-12" />
                  <span className="relative">{editingVideo ? 'Cập nhật học liệu' : 'Lưu học liệu'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
