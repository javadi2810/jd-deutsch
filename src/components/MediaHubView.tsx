'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Film,
  Headphones,
  ListMusic,
  Plus,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Heart,
  Flame,
  Trash2,
  X,
  Volume2,
  SearchCheck,
  Repeat,
  Shuffle,
  ArrowUp,
  ArrowDown,
  Tv,
  Mic2,
  Maximize2,
  Search,
  FolderPlus,
} from 'lucide-react';
import type {
  GlobalMediaItem,
  LessonData,
  MediaEpisode,
  MediaPlaylist,
  MediaPlaylistItem,
  SentenceObj,
} from '../types';
import { speakGerman, uid } from '../lib/audio';

interface MediaHubViewProps {
  lesson: LessonData | null;
  globalMedia: GlobalMediaItem[];
  playlists: MediaPlaylist[];
  initialTab?: 'video' | 'audio' | 'playlist';
  onAddGlobalMedia: (item: GlobalMediaItem) => void;
  onUpdateGlobalMedia: (id: string, patch: Partial<GlobalMediaItem>) => void;
  onDeleteGlobalMedia: (id: string) => void;
  onCreatePlaylist: (name: string, color: string, description?: string) => void;
  onDeletePlaylist: (id: string) => void;
  onAddToPlaylist: (playlistId: string, item: MediaPlaylistItem) => void;
  onRemoveFromPlaylist: (playlistId: string, itemId: string) => void;
  onReorderPlaylist: (playlistId: string, nextItems: MediaPlaylistItem[]) => void;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
}

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#0ea5e9', '#a855f7'];

function toYoutubeEmbed(url?: string): string | null {
  if (!url) return null;
  const u = url.trim();
  const m1 = u.match(/youtube\.com\/watch\?v=([a-zA-Z0-9_-]{6,})/);
  if (m1) return `https://www.youtube.com/embed/${m1[1]}?autoplay=1&rel=0`;
  const m2 = u.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
  if (m2) return `https://www.youtube.com/embed/${m2[1]}?autoplay=1&rel=0`;
  const m3 = u.match(/vimeo\.com\/(\d+)/);
  if (m3) return `https://player.vimeo.com/video/${m3[1]}?autoplay=1`;
  return null;
}

export const MediaHubView: React.FC<MediaHubViewProps> = ({
  lesson,
  globalMedia,
  playlists,
  initialTab = 'video',
  onAddGlobalMedia,
  onUpdateGlobalMedia,
  onDeleteGlobalMedia,
  onCreatePlaylist,
  onDeletePlaylist,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onReorderPlaylist,
  onAnalyze,
}) => {
  const [tab, setTab] = useState<'video' | 'audio' | 'playlist'>(initialTab);
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [onlyFav, setOnlyFav] = useState(false);

  // Add media form
  const [showAdd, setShowAdd] = useState(false);
  const [formKind, setFormKind] = useState<'video' | 'series' | 'audio' | 'podcast'>('video');
  const [formTitle, setFormTitle] = useState('');
  const [formLevel, setFormLevel] = useState('A1.2');
  const [formArtist, setFormArtist] = useState('');
  const [formDuration, setFormDuration] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formPoster, setFormPoster] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formSubDe, setFormSubDe] = useState('');
  const [formSubFa, setFormSubFa] = useState('');

  // Add episode inline
  const [addingEpForId, setAddingEpForId] = useState<string | null>(null);
  const [epTitle, setEpTitle] = useState('');
  const [epUrl, setEpUrl] = useState('');
  const [epDuration, setEpDuration] = useState('');

  // Theater Mode (Video / Series)
  const [theaterItem, setTheaterItem] = useState<{
    media: GlobalMediaItem;
    activeEpIndex: number;
  } | null>(null);

  // Playlist picker modal for adding any media item
  const [playlistTarget, setPlaylistTarget] = useState<MediaPlaylistItem | null>(null);

  // Create Playlist form
  const [plName, setPlName] = useState('');
  const [plColor, setPlColor] = useState(COLORS[0]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(playlists[0]?.id || null);

  // Audio / Queue Mini Player
  const [audioQueue, setAudioQueue] = useState<MediaPlaylistItem[]>([]);
  const [queueIdx, setQueueIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioRate, setAudioRate] = useState(1);
  const [loopQueue, setLoopQueue] = useState(false);
  const [shuffleQueue, setShuffleQueue] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Merge lesson-embedded videos/audios into unified GlobalMediaItem cards
  const allVideos = useMemo<GlobalMediaItem[]>(() => {
    const lessonVids: GlobalMediaItem[] = (lesson?.videos || []).map((v) => ({
      id: `lesson-vid-${v.id}`,
      kind: v.isCollection || (v.episodes && v.episodes.length > 0) ? 'series' : 'video',
      title: v.title,
      level: lesson?.title || 'درس',
      description: v.description,
      url: v.url,
      poster: v.poster || v.coverImage,
      coverColor: v.coverColor || '#4f46e5',
      episodes: v.episodes,
      subtitles: v.dialogues,
      createdAt: 0,
    }));
    const globalVids = globalMedia.filter((m) => m.kind === 'video' || m.kind === 'series');
    return [...globalVids, ...lessonVids];
  }, [globalMedia, lesson]);

  const allAudios = useMemo<GlobalMediaItem[]>(() => {
    const lessonAuds: GlobalMediaItem[] = (lesson?.audioCollections || []).map((ac) => ({
      id: `lesson-aud-${ac.id}`,
      kind: 'podcast',
      title: ac.title,
      level: lesson?.title || 'درس',
      description: ac.description,
      poster: ac.coverImage,
      coverColor: ac.coverColor || '#059669',
      episodes: ac.episodes,
      createdAt: 0,
    }));
    const globalAuds = globalMedia.filter((m) => m.kind === 'audio' || m.kind === 'podcast');
    return [...globalAuds, ...lessonAuds];
  }, [globalMedia, lesson]);

  const filterList = (list: GlobalMediaItem[]) => {
    const q = query.trim().toLowerCase();
    return list.filter((m) => {
      if (levelFilter !== 'all' && m.level !== levelFilter) return false;
      if (onlyFav && !m.favorite && !m.fire) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q) ||
        (m.artist || '').toLowerCase().includes(q) ||
        (m.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  };

  const filteredVideos = filterList(allVideos);
  const filteredAudios = filterList(allAudios);
  const activePlaylist = playlists.find((p) => p.id === selectedPlaylistId) || playlists[0] || null;
  const currentTrack = audioQueue[queueIdx] || null;

  const handleAddMediaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const subtitles: SentenceObj[] = [];
    if (formSubDe.trim()) {
      const deLines = formSubDe.split('\n').map((s) => s.trim()).filter(Boolean);
      const faLines = formSubFa.split('\n').map((s) => s.trim());
      deLines.forEach((de, i) => {
        subtitles.push({ id: uid(), de, fa: faLines[i] || '' });
      });
    }
    const item: GlobalMediaItem = {
      id: uid(),
      kind: formKind,
      title: formTitle.trim(),
      level: formLevel,
      artist: formArtist.trim() || undefined,
      duration: formDuration.trim() || undefined,
      url: formUrl.trim() || undefined,
      poster: formPoster.trim() || undefined,
      description: formDesc.trim() || undefined,
      coverColor: formKind === 'video' || formKind === 'series' ? '#6366f1' : '#10b981',
      episodes: formKind === 'series' || formKind === 'podcast' ? [] : undefined,
      subtitles: subtitles.length > 0 ? subtitles : undefined,
      createdAt: Date.now(),
    };
    onAddGlobalMedia(item);
    setFormTitle('');
    setFormArtist('');
    setFormDuration('');
    setFormUrl('');
    setFormPoster('');
    setFormDesc('');
    setFormSubDe('');
    setFormSubFa('');
    setShowAdd(false);
  };

  const handleAddEpisode = (e: React.FormEvent, media: GlobalMediaItem) => {
    e.preventDefault();
    if (!epTitle.trim()) return;
    const ep: MediaEpisode = {
      id: uid(),
      title: epTitle.trim(),
      url: epUrl.trim() || undefined,
      audioUrl: epUrl.trim() || undefined,
      duration: epDuration.trim() || undefined,
    };
    onUpdateGlobalMedia(media.id, {
      episodes: [...(media.episodes || []), ep],
    });
    setEpTitle('');
    setEpUrl('');
    setEpDuration('');
    setAddingEpForId(null);
  };

  const startAudioQueue = (items: MediaPlaylistItem[], startIdx = 0) => {
    if (!items.length) return;
    setAudioQueue(items);
    setQueueIdx(startIdx);
    setIsPlaying(true);
    setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.playbackRate = audioRate;
        audioRef.current.play().catch(() => {
          // If no playable URL, gracefully stay ready
          setIsPlaying(false);
        });
      }
    }, 30);
  };

  const nextTrack = () => {
    if (!audioQueue.length) return;
    if (shuffleQueue && audioQueue.length > 1) {
      let r = queueIdx;
      while (r === queueIdx) r = Math.floor(Math.random() * audioQueue.length);
      setQueueIdx(r);
      return;
    }
    if (queueIdx + 1 < audioQueue.length) {
      setQueueIdx(queueIdx + 1);
    } else if (loopQueue) {
      setQueueIdx(0);
    } else {
      setIsPlaying(false);
    }
  };

  const prevTrack = () => {
    if (!audioQueue.length) return;
    setQueueIdx((i) => (i - 1 + audioQueue.length) % audioQueue.length);
  };

  const movePlaylistItem = (pl: MediaPlaylist, idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= pl.items.length) return;
    const copy = [...pl.items];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onReorderPlaylist(pl.id, copy);
  };

  return (
    <div className={`space-y-6 ${currentTrack ? 'pb-28' : ''}`}>
      {/* Banner Header */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-[#10162d] text-white min-h-[168px] flex flex-col justify-end">
        <img
          src={
            tab === 'audio'
              ? '/images/audio_podcast_banner_1797689446462.jpg'
              : '/images/media_cinema_banner_1797689445010.jpg'
          }
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-[#0b1024]/95 via-[#0f1632]/82 to-[#0b1024]/45" />
        <div className="relative z-10 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-[24px] font-extrabold text-white flex items-center gap-2.5">
              <Film className="w-6 h-6 text-indigo-300" />
              فیلم، سریال، صوت و پلی‌لیست‌ها
            </h1>
            <p className="text-[13px] text-slate-200/85 tabular-nums">
              {allVideos.length} ویدیو و سریال · {allAudios.length} آدیو و پادکست · {playlists.length} پلی‌لیست — آماده برای YouTube، Vimeo، MP4 و MP3 با زیرنویس تعاملی
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormKind(tab === 'audio' ? 'audio' : 'video');
              setShowAdd((v) => !v);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold bg-indigo-500 hover:bg-indigo-400 text-white shadow-md cursor-pointer whitespace-nowrap self-start lg:self-auto"
          >
            {showAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAdd ? 'بستن فرم' : 'افزودن فیلم / سریال / صوت'}
          </button>
        </div>
      </section>

      {/* Add Media Form */}
      {showAdd && (
        <form
          onSubmit={handleAddMediaSubmit}
          className="rounded-3xl border border-indigo-500/35 bg-white dark:bg-[#131a30] p-6 space-y-4"
        >
          <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
            افزودن رسانه جدید به کتابخانه سراسری
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={formKind}
              onChange={(e) => setFormKind(e.target.value as typeof formKind)}
              className="px-3 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            >
              <option value="video">فیلم / ویدیو تکی</option>
              <option value="series">سریال / دوره چندقسمتی</option>
              <option value="audio">فایل صوتی تکی (MP3)</option>
              <option value="podcast">پادکست چندقسمتی</option>
            </select>
            <input
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="عنوان (مثل Nicos Weg A1 یا Dark)"
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
              required
            />
            <select
              value={formLevel}
              onChange={(e) => setFormLevel(e.target.value)}
              className="px-3 py-2.5 rounded-xl text-[13px] font-de border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            >
              <option value="A1.1">A1.1</option>
              <option value="A1.2">A1.2</option>
              <option value="A2.1">A2.1</option>
              <option value="A2.2">A2.2</option>
              <option value="B1">B1</option>
              <option value="B2">B2</option>
              <option value="C1">C1</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="url"
              dir="ltr"
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder="لینک ویدیو/صوت (MP4 / MP3 / YouTube / Vimeo)"
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={formDuration}
              onChange={(e) => setFormDuration(e.target.value)}
              placeholder="مدت زمان (مثل 12:30)"
              className="px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={formArtist}
              onChange={(e) => setFormArtist(e.target.value)}
              placeholder="سازنده / گوینده / شبکه (مثل DW, Netflix)"
              className="px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />
            <input
              type="url"
              dir="ltr"
              value={formPoster}
              onChange={(e) => setFormPoster(e.target.value)}
              placeholder="لینک تصویر کاور / پوستر (اختیاری)"
              className="px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />
          </div>

          <textarea
            value={formDesc}
            onChange={(e) => setFormDesc(e.target.value)}
            rows={2}
            placeholder="توضیحات کوتاه..."
            className="w-full px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <textarea
              dir="ltr"
              value={formSubDe}
              onChange={(e) => setFormSubDe(e.target.value)}
              rows={3}
              placeholder="متن/زیرنویس آلمانی (اختیاری — هر خط یک جمله)"
              className="px-3.5 py-2.5 rounded-xl text-[13px] font-de border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />
            <textarea
              value={formSubFa}
              onChange={(e) => setFormSubFa(e.target.value)}
              rows={3}
              placeholder="ترجمه فارسی زیرنویس (اختیاری — متناظر با هر خط)"
              className="px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 text-[13px] text-slate-500 cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              ذخیره رسانه
            </button>
          </div>
        </form>
      )}

      {/* Tabs + Search Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-0.5 self-start max-w-full overflow-x-auto no-scrollbar">
          {[
            { id: 'video' as const, label: `فیلم و سریال (${allVideos.length})`, icon: Film },
            { id: 'audio' as const, label: `آدیو و پادکست (${allAudios.length})`, icon: Headphones },
            { id: 'playlist' as const, label: `پلی‌لیست‌ها (${playlists.length})`, icon: ListMusic },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-bold cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab !== 'playlist' && (
          <div className="flex flex-wrap items-center gap-2 flex-1 md:max-w-md">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجوی عنوان یا سازنده..."
                className="w-full pr-9 pl-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
              />
            </div>
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="px-2.5 py-2 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200"
            >
              <option value="all">همه سطوح</option>
              <option value="A1.1">A1.1</option>
              <option value="A1.2">A1.2</option>
              <option value="A2.1">A2.1</option>
              <option value="A2.2">A2.2</option>
              <option value="B1">B1</option>
              <option value="B2">B2</option>
              <option value="C1">C1</option>
            </select>
            <button
              type="button"
              onClick={() => setOnlyFav((f) => !f)}
              className={`p-2 rounded-xl border cursor-pointer ${
                onlyFav
                  ? 'border-rose-500 bg-rose-500/15 text-rose-500'
                  : 'border-slate-200 dark:border-slate-700 text-slate-400'
              }`}
              title="فقط علاقه‌مندی‌ها"
            >
              <Heart className="w-4 h-4" fill={onlyFav ? 'currentColor' : 'none'} />
            </button>
          </div>
        )}
      </div>

      {/* === VIDEOS & SERIES === */}
      {tab === 'video' && (
        filteredVideos.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-12 text-center space-y-3">
            <Tv className="w-12 h-12 text-indigo-400 mx-auto" />
            <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
              هنوز فیلم یا سریالی اضافه نشده است
            </h3>
            <p className="text-[13.5px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              هر لینک YouTube، Vimeo یا MP4 همراه با قسمت‌های سریال و زیرنویس آلمانی-فارسی را می‌توانید اضافه و در «حالت تئاتر» تماشا کنید.
            </p>
            <button
              type="button"
              onClick={() => {
                setFormKind('series');
                setShowAdd(true);
              }}
              className="px-5 py-2.5 rounded-xl text-[13.5px] font-bold bg-indigo-600 text-white cursor-pointer"
            >
              افزودن اولین فیلم یا سریال
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredVideos.map((v) => {
              const isGlobal = !v.id.startsWith('lesson-vid-');
              return (
                <div
                  key={v.id}
                  className="card-lift rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div
                      onClick={() => setTheaterItem({ media: v, activeEpIndex: 0 })}
                      className="relative h-44 bg-gradient-to-br from-indigo-900 via-[#1a2248] to-slate-900 flex items-center justify-center cursor-pointer group overflow-hidden"
                    >
                      {v.poster ? (
                        <img src={v.poster} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      ) : (
                        <Tv className="w-12 h-12 text-indigo-300/60" />
                      )}
                      <div className="absolute inset-0 bg-black/30 group-hover:bg-black/45 transition-colors flex items-center justify-center">
                        <span className="w-13 h-13 rounded-full bg-white/90 text-indigo-700 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                          <Play className="w-5.5 h-5.5 mr-0.5" fill="currentColor" />
                        </span>
                      </div>
                      <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-black/60 backdrop-blur-sm text-white">
                        {v.kind === 'series' ? `سریال · ${v.episodes?.length || 0} قسمت` : 'فیلم / ویدیو'}
                      </span>
                      <span className="absolute top-3 left-3 px-2 py-0.5 rounded-lg font-de text-[11px] font-bold bg-indigo-600 text-white">
                        {v.level}
                      </span>
                    </div>

                    <div className="p-5 space-y-2">
                      <h3 className="font-de text-[17px] font-extrabold text-slate-900 dark:text-white">
                        {v.title}
                      </h3>
                      {(v.artist || v.duration) && (
                        <p className="text-[12px] text-indigo-500 font-semibold">
                          {[v.artist, v.duration].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      {v.description && (
                        <p className="text-[13px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {v.description}
                        </p>
                      )}
                      {isGlobal && v.kind === 'series' && addingEpForId === v.id && (
                        <form
                          onSubmit={(e) => handleAddEpisode(e, v)}
                          className="pt-2 space-y-2"
                        >
                          <input
                            type="text"
                            value={epTitle}
                            onChange={(e) => setEpTitle(e.target.value)}
                            placeholder="نام قسمت (مثل Episode 1)"
                            className="w-full px-3 py-1.5 rounded-lg text-[12.5px] border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                            required
                          />
                          <input
                            type="url"
                            dir="ltr"
                            value={epUrl}
                            onChange={(e) => setEpUrl(e.target.value)}
                            placeholder="لینک ویدیو"
                            className="w-full px-3 py-1.5 rounded-lg text-[12.5px] border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                          />
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setAddingEpForId(null)} className="text-[12px] text-slate-500">انصراف</button>
                            <button type="submit" className="px-3 py-1 rounded-lg text-[12px] font-bold bg-indigo-600 text-white">ذخیره</button>
                          </div>
                        </form>
                      )}
                    </div>
                  </div>

                  <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setTheaterItem({ media: v, activeEpIndex: 0 })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-bold bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      حالت تئاتر
                    </button>

                    <div className="flex items-center gap-1">
                      {isGlobal && v.kind === 'series' && (
                        <button
                          type="button"
                          onClick={() => setAddingEpForId((x) => (x === v.id ? null : v.id))}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 cursor-pointer"
                          title="افزودن قسمت"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setPlaylistTarget({
                            id: uid(),
                            kind: 'video',
                            refId: v.id,
                            title: v.title,
                            url: v.url || v.episodes?.[0]?.url,
                            poster: v.poster,
                            duration: v.duration,
                            artist: v.artist,
                          })
                        }
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-500 cursor-pointer"
                        title="افزودن به پلی‌لیست"
                      >
                        <ListMusic className="w-4 h-4" />
                      </button>
                      {isGlobal && (
                        <>
                          <button
                            type="button"
                            onClick={() => onUpdateGlobalMedia(v.id, { favorite: !v.favorite })}
                            className={`p-1.5 rounded-lg cursor-pointer ${v.favorite ? 'text-rose-500' : 'text-slate-400'}`}
                          >
                            <Heart className="w-4 h-4" fill={v.favorite ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateGlobalMedia(v.id, { fire: !v.fire })}
                            className={`p-1.5 rounded-lg cursor-pointer ${v.fire ? 'text-orange-500' : 'text-slate-400'}`}
                          >
                            <Flame className="w-4 h-4" fill={v.fire ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGlobalMedia(v.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* === AUDIOS & PODCASTS === */}
      {tab === 'audio' && (
        filteredAudios.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-12 text-center space-y-3">
            <Mic2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <h3 className="text-[17px] font-bold text-slate-900 dark:text-white">
              هنوز فایل صوتی یا پادکستی ثبت نشده است
            </h3>
            <p className="text-[13.5px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              لینک‌های صوتی MP3 یا پادکست‌های چندقسمتی آلمانی را اضافه کنید و با پخش‌کننده کوچک پایین صفحه و پلی‌لیست پشت‌سرهم گوش دهید.
            </p>
            <button
              type="button"
              onClick={() => {
                setFormKind('podcast');
                setShowAdd(true);
              }}
              className="px-5 py-2.5 rounded-xl text-[13.5px] font-bold bg-emerald-600 text-white cursor-pointer"
            >
              افزودن اولین پادکست یا آدیو
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAudios.map((a) => {
              const isGlobal = !a.id.startsWith('lesson-aud-');
              const queueItems: MediaPlaylistItem[] =
                a.episodes && a.episodes.length > 0
                  ? a.episodes.map((ep) => ({
                      id: ep.id,
                      kind: 'audio',
                      refId: ep.id,
                      title: `${a.title} — ${ep.title}`,
                      url: ep.audioUrl || ep.url,
                      duration: ep.duration,
                      artist: ep.artist || a.artist,
                    }))
                  : [
                      {
                        id: a.id,
                        kind: 'audio',
                        refId: a.id,
                        title: a.title,
                        url: a.url,
                        duration: a.duration,
                        artist: a.artist,
                      },
                    ];
              return (
                <div
                  key={a.id}
                  className="card-lift rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-5 space-y-4"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-md">
                      <Headphones className="w-7 h-7" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-de text-[17px] font-extrabold text-slate-900 dark:text-white truncate">
                          {a.title}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md font-de text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                          {a.level}
                        </span>
                      </div>
                      <p className="text-[12px] text-slate-500 dark:text-slate-400">
                        {[a.artist, a.duration, a.episodes ? `${a.episodes.length} قسمت` : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {a.description && (
                        <p className="text-[13px] text-slate-600 dark:text-slate-300 line-clamp-2">
                          {a.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {a.episodes && a.episodes.length > 0 && (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {a.episodes.map((ep, idx) => (
                        <button
                          key={ep.id}
                          type="button"
                          onClick={() => startAudioQueue(queueItems, idx)}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0d1224] hover:bg-emerald-500/10 text-right cursor-pointer"
                        >
                          <span className="flex items-center gap-2 text-[13px] font-medium text-slate-800 dark:text-slate-100 truncate">
                            <Play className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="currentColor" />
                            {ep.title}
                          </span>
                          <span className="font-mono-num text-[11.5px] text-slate-400 shrink-0">
                            {ep.duration || ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {isGlobal && a.kind === 'podcast' && addingEpForId === a.id && (
                    <form onSubmit={(e) => handleAddEpisode(e, a)} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={epTitle}
                          onChange={(e) => setEpTitle(e.target.value)}
                          placeholder="عنوان قسمت"
                          className="px-3 py-1.5 rounded-lg text-[12.5px] border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                          required
                        />
                        <input
                          type="text"
                          value={epDuration}
                          onChange={(e) => setEpDuration(e.target.value)}
                          placeholder="مدت (مثل 08:40)"
                          className="px-3 py-1.5 rounded-lg text-[12.5px] border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                        />
                      </div>
                      <input
                        type="url"
                        dir="ltr"
                        value={epUrl}
                        onChange={(e) => setEpUrl(e.target.value)}
                        placeholder="لینک MP3 قسمت"
                        className="w-full px-3 py-1.5 rounded-lg text-[12.5px] border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
                      />
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setAddingEpForId(null)} className="text-[12px] text-slate-500">انصراف</button>
                        <button type="submit" className="px-3 py-1 rounded-lg text-[12px] font-bold bg-emerald-600 text-white">ذخیره قسمت</button>
                      </div>
                    </form>
                  )}

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => startAudioQueue(queueItems, 0)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" fill="currentColor" />
                      پخش
                    </button>

                    <div className="flex items-center gap-1">
                      {isGlobal && a.kind === 'podcast' && (
                        <button
                          type="button"
                          onClick={() => setAddingEpForId((x) => (x === a.id ? null : a.id))}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-500 cursor-pointer"
                          title="افزودن قسمت"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPlaylistTarget(queueItems[0])}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 cursor-pointer"
                        title="افزودن به پلی‌لیست"
                      >
                        <ListMusic className="w-4 h-4" />
                      </button>
                      {isGlobal && (
                        <>
                          <button
                            type="button"
                            onClick={() => onUpdateGlobalMedia(a.id, { favorite: !a.favorite })}
                            className={`p-1.5 rounded-lg cursor-pointer ${a.favorite ? 'text-rose-500' : 'text-slate-400'}`}
                          >
                            <Heart className="w-4 h-4" fill={a.favorite ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGlobalMedia(a.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* === PLAYLISTS === */}
      {tab === 'playlist' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-4 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!plName.trim()) return;
                onCreatePlaylist(plName.trim(), plColor);
                setPlName('');
              }}
              className="space-y-2.5"
            >
              <input
                type="text"
                value={plName}
                onChange={(e) => setPlName(e.target.value)}
                placeholder="نام پلی‌لیست جدید..."
                className="w-full px-3 py-2 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPlColor(c)}
                      className={`w-5 h-5 rounded-full border-2 cursor-pointer ${plColor === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12.5px] font-bold bg-indigo-600 text-white cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  ساخت
                </button>
              </div>
            </form>

            <div className="space-y-1.5">
              {playlists.length === 0 ? (
                <p className="text-[12.5px] text-slate-500 text-center py-6">
                  هنوز پلی‌لیستی ندارید.
                </p>
              ) : (
                playlists.map((pl) => (
                  <div
                    key={pl.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border cursor-pointer ${
                      activePlaylist?.id === pl.id
                        ? 'border-indigo-500 bg-indigo-500/12'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedPlaylistId(pl.id)}
                      className="flex-1 text-right flex items-center gap-2 min-w-0 cursor-pointer"
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: pl.color }} />
                      <span className="text-[13.5px] font-bold text-slate-900 dark:text-white truncate">
                        {pl.name}
                      </span>
                    </button>
                    <span className="font-mono-num text-[11.5px] text-slate-400">{pl.items.length}</span>
                    <button
                      type="button"
                      onClick={() => onDeletePlaylist(pl.id)}
                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-5 space-y-4">
            {!activePlaylist ? (
              <p className="text-[14px] text-slate-500 text-center py-12">
                یک پلی‌لیست بسازید یا از ستون کنار انتخاب کنید.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-4 h-4 rounded-full" style={{ backgroundColor: activePlaylist.color }} />
                    <h2 className="text-[18px] font-extrabold text-slate-900 dark:text-white">
                      {activePlaylist.name}
                    </h2>
                  </div>
                  {activePlaylist.items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => startAudioQueue(activePlaylist.items, 0)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                    >
                      <Play className="w-4 h-4" fill="currentColor" />
                      پخش صف ({activePlaylist.items.length})
                    </button>
                  )}
                </div>

                {activePlaylist.items.length === 0 ? (
                  <p className="text-[13.5px] text-slate-500 py-8 text-center">
                    این پلی‌لیست خالی است. از تب فیلم یا آدیو روی آیکون لیست کلیک کنید تا به این پلی‌لیست اضافه شود.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activePlaylist.items.map((it, idx) => (
                      <div key={it.id} className="py-3 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => startAudioQueue(activePlaylist.items, idx)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-right cursor-pointer"
                        >
                          <span className="font-mono-num text-[12px] text-slate-400 w-5">{idx + 1}</span>
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">
                              {it.title}
                            </p>
                            <p className="text-[11.5px] text-slate-500">
                              {it.kind === 'video' ? 'ویدیو' : 'صوتی'}{it.artist ? ` · ${it.artist}` : ''}
                            </p>
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button type="button" onClick={() => movePlaylistItem(activePlaylist, idx, -1)} className="p-1 text-slate-400 hover:text-indigo-500 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => movePlaylistItem(activePlaylist, idx, 1)} className="p-1 text-slate-400 hover:text-indigo-500 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => onRemoveFromPlaylist(activePlaylist.id, it.id)} className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* === THEATER MODE MODAL === */}
      {theaterItem && (() => {
        const m = theaterItem.media;
        const eps = m.episodes || [];
        const activeEp = eps[theaterItem.activeEpIndex];
        const src = activeEp?.url || activeEp?.audioUrl || m.url || '';
        const embed = toYoutubeEmbed(src);
        const transcript = activeEp?.dialogues || m.subtitles || [];

        return (
          <div
            className="fixed inset-0 z-[70] bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setTheaterItem(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-5xl max-h-[92dvh] overflow-y-auto rounded-2xl sm:rounded-3xl border border-slate-700 bg-[#0d1224] text-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
                <div>
                  <h2 className="font-de text-[18px] font-extrabold">{m.title}</h2>
                  {activeEp && <p className="text-[12.5px] text-indigo-300">{activeEp.title}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setTheaterItem(null)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="aspect-video bg-black flex items-center justify-center">
                {embed ? (
                  <iframe
                    src={embed}
                    title={m.title}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : src ? (
                  <video src={src} poster={m.poster} controls autoPlay className="w-full h-full" />
                ) : (
                  <div className="text-center p-8 space-y-2 text-slate-400">
                    <Tv className="w-12 h-12 mx-auto opacity-50" />
                    <p className="text-[14px]">هنوز لینک ویدیو برای این آیتم ثبت نشده است.</p>
                  </div>
                )}
              </div>

              <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                {eps.length > 0 && (
                  <div className="lg:col-span-4 space-y-2">
                    <h3 className="text-[14px] font-bold text-indigo-200">قسمت‌ها ({eps.length})</h3>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto">
                      {eps.map((ep, idx) => (
                        <button
                          key={ep.id}
                          type="button"
                          onClick={() => setTheaterItem({ media: m, activeEpIndex: idx })}
                          className={`w-full px-3 py-2 rounded-xl text-right text-[13px] cursor-pointer ${
                            idx === theaterItem.activeEpIndex
                              ? 'bg-indigo-600 text-white font-bold'
                              : 'bg-white/5 hover:bg-white/10 text-slate-300'
                          }`}
                        >
                          {ep.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className={`${eps.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-2`}>
                  <h3 className="text-[14px] font-bold text-emerald-300">
                    زیرنویس و دیالوگ تعاملی ({transcript.length})
                  </h3>
                  {transcript.length === 0 ? (
                    <p className="text-[13px] text-slate-400">
                      زیرنویسی برای این آیتم ثبت نشده است.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pl-1">
                      {transcript.map((s) => (
                        <div key={s.id} className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p dir="ltr" className="font-de text-[14px] font-semibold text-white text-left flex-1">
                              {s.de}
                            </p>
                            <button
                              type="button"
                              onClick={() => speakGerman(s.de)}
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {s.fa && <p className="text-[12.5px] text-slate-300">{s.fa}</p>}
                          <button
                            type="button"
                            onClick={() => {
                              setTheaterItem(null);
                              onAnalyze(s, m.title);
                            }}
                            className="inline-flex items-center gap-1 text-[11.5px] font-bold text-amber-300 hover:underline cursor-pointer"
                          >
                            <SearchCheck className="w-3 h-3" />
                            تحلیل جمله
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* === ADD TO PLAYLIST MODAL === */}
      {playlistTarget && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPlaylistTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131a30] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                افزودن به پلی‌لیست
              </h3>
              <button type="button" onClick={() => setPlaylistTarget(null)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 truncate">{playlistTarget.title}</p>
            <div className="space-y-1.5">
              {playlists.length === 0 ? (
                <p className="text-[12.5px] text-slate-500">ابتدا در تب پلی‌لیست‌ها یک لیست بسازید.</p>
              ) : (
                playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      onAddToPlaylist(pl.id, playlistTarget);
                      setPlaylistTarget(null);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-indigo-500/10 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-900 dark:text-white">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: pl.color }} />
                      {pl.name}
                    </span>
                    <span className="font-mono-num text-[11.5px] text-slate-400">{pl.items.length}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* === DOCKED MINI AUDIO PLAYER === */}
      {currentTrack && (
        <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[min(calc(100vw-2rem),1212px)] z-40 rounded-2xl border border-emerald-500/35 bg-white/95 dark:bg-[#10172d]/95 backdrop-blur-lg shadow-2xl p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <audio
            ref={audioRef}
            src={currentTrack.url}
            onEnded={nextTrack}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
          />
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={prevTrack} className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"><SkipForward className="w-4 h-4" /></button>
            <button
              type="button"
              onClick={() => {
                if (!audioRef.current) return;
                if (isPlaying) {
                  audioRef.current.pause();
                } else {
                  audioRef.current.play().catch(() => {});
                }
              }}
              className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4.5 h-4.5" /> : <Play className="w-4.5 h-4.5" fill="currentColor" />}
            </button>
            <button type="button" onClick={nextTrack} className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"><SkipBack className="w-4 h-4" /></button>
            <div className="min-w-0">
              <p className="text-[14px] font-bold text-slate-900 dark:text-white truncate">{currentTrack.title}</p>
              <p className="text-[11.5px] text-slate-500 font-mono-num">
                {queueIdx + 1}/{audioQueue.length} {currentTrack.url ? '' : '· لینک صوتی ثبت نشده'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={audioRate}
              onChange={(e) => {
                const r = Number(e.target.value);
                setAudioRate(r);
                if (audioRef.current) audioRef.current.playbackRate = r;
              }}
              className="px-2 py-1.5 rounded-lg text-[12px] font-mono-num border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]"
            >
              <option value={0.75}>0.75×</option>
              <option value={1}>1×</option>
              <option value={1.25}>1.25×</option>
              <option value={1.5}>1.5×</option>
            </select>
            <button
              type="button"
              onClick={() => setLoopQueue((l) => !l)}
              className={`p-2 rounded-lg border cursor-pointer ${loopQueue ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500' : 'border-slate-200 dark:border-slate-700 text-slate-400'}`}
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShuffleQueue((s) => !s)}
              className={`p-2 rounded-lg border cursor-pointer ${shuffleQueue ? 'border-indigo-500 bg-indigo-500/15 text-indigo-500' : 'border-slate-200 dark:border-slate-700 text-slate-400'}`}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setAudioQueue([]);
                setIsPlaying(false);
              }}
              className="p-2 rounded-lg border border-rose-500/30 text-rose-500 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
