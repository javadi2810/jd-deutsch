'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Film,
  Headphones,
  Plus,
  Play,
  Trash2,
  X,
  Volume2,
  SearchCheck,
  Tv,
  Mic2,
  Pencil,
  ExternalLink,
  Check,
  Pause,
} from 'lucide-react';
import type {
  AudioCollection,
  BookData,
  LessonData,
  MediaEpisode,
  SentenceObj,
  VideoCollection,
} from '@/types';
import { speakGerman, uid } from '@/lib/audio';
import { CoverImagePicker } from './CoverImagePicker';
import { ColorSwatchPicker } from './ColorSwatchPicker';

interface LessonMediaViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  onAddVideo: (item: VideoCollection) => void;
  onUpdateVideo: (id: string, patch: Partial<VideoCollection>) => void;
  onDeleteVideo: (id: string) => void;
  onAddAudio: (item: AudioCollection) => void;
  onUpdateAudio: (id: string, patch: Partial<AudioCollection>) => void;
  onDeleteAudio: (id: string) => void;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
}

type MediaKind = 'audio' | 'podcast' | 'video' | 'series';

const MEDIA_COLORS = ['#4f46e5', '#059669', '#0284c7', '#e11d48', '#d97706', '#7c3aed'];

function toVideoEmbed(url?: string): string | null {
  if (!url) return null;
  const u = url.trim();
  const m1 = u.match(/youtube\.com\/watch\?v=([a-zA-Z0-9_-]{6,})/);
  if (m1) return `https://www.youtube.com/embed/${m1[1]}?autoplay=1&rel=0`;
  const m2 = u.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
  if (m2) return `https://www.youtube.com/embed/${m2[1]}?autoplay=1&rel=0`;
  const m3 = u.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{6,})/);
  if (m3) return `https://www.youtube.com/embed/${m3[1]}?autoplay=1&rel=0`;
  const m4 = u.match(/vimeo\.com\/(\d+)/);
  if (m4) return `https://player.vimeo.com/video/${m4[1]}?autoplay=1`;
  return null;
}

function isDirectVideo(url?: string): boolean {
  if (!url) return false;
  return /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url.trim());
}

const KIND_META: Record<
  MediaKind,
  { label: string; group: 'audio' | 'video'; icon: React.ComponentType<{ className?: string }> }
> = {
  audio: { label: 'فایل صوتی درس', group: 'audio', icon: Headphones },
  podcast: { label: 'پادکست / مجموعه صوتی', group: 'audio', icon: Mic2 },
  video: { label: 'ویدیو آموزشی', group: 'video', icon: Film },
  series: { label: 'فیلم و سریال', group: 'video', icon: Tv },
};

export const LessonMediaView: React.FC<LessonMediaViewProps> = ({
  book,
  lesson,
  onAddVideo,
  onUpdateVideo,
  onDeleteVideo,
  onAddAudio,
  onUpdateAudio,
  onDeleteAudio,
  onAnalyze,
}) => {
  const [filter, setFilter] = useState<'all' | 'audio' | 'video'>('all');

  // Add / Edit form
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<{ group: 'audio' | 'video'; id: string } | null>(null);
  const [kind, setKind] = useState<MediaKind>('audio');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [duration, setDuration] = useState('');
  const [description, setDescription] = useState('');
  const [poster, setPoster] = useState('');
  const [coverColor, setCoverColor] = useState(MEDIA_COLORS[0]);
  const [subDe, setSubDe] = useState('');
  const [subFa, setSubFa] = useState('');

  // Episode add form
  const [epTarget, setEpTarget] = useState<{ group: 'audio' | 'video'; id: string } | null>(null);
  const [epTitle, setEpTitle] = useState('');
  const [epUrl, setEpUrl] = useState('');
  const [epDuration, setEpDuration] = useState('');

  // Active video theater player
  const [theater, setTheater] = useState<{
    video: VideoCollection;
    epIndex: number;
  } | null>(null);

  // Active audio player
  const [playingAudio, setPlayingAudio] = useState<{
    title: string;
    subtitle?: string;
    url: string;
    id: string;
  } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const videos = useMemo(() => (Array.isArray(lesson?.videos) ? lesson!.videos! : []), [lesson]);
  const audios = useMemo(
    () => (Array.isArray(lesson?.audioCollections) ? lesson!.audioCollections! : []),
    [lesson]
  );

  if (!lesson || !book) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-10 text-center text-slate-500 dark:text-slate-400">
        ابتدا یک کتاب و درس را انتخاب کنید.
      </div>
    );
  }

  const resetForm = () => {
    setEditing(null);
    setKind('audio');
    setTitle('');
    setUrl('');
    setDuration('');
    setDescription('');
    setPoster('');
    setCoverColor(MEDIA_COLORS[0]);
    setSubDe('');
    setSubFa('');
    setShowForm(false);
  };

  const openAddForm = (preset: MediaKind = 'audio') => {
    resetForm();
    setKind(preset);
    setCoverColor(preset === 'audio' || preset === 'podcast' ? '#059669' : '#4f46e5');
    setShowForm(true);
  };

  const openEditVideo = (v: VideoCollection) => {
    setEditing({ group: 'video', id: v.id });
    setKind(v.isCollection || (v.episodes && v.episodes.length > 0) ? 'series' : 'video');
    setTitle(v.title);
    setUrl(v.url || '');
    setDuration('');
    setDescription(v.description || '');
    setPoster(v.poster || v.coverImage || '');
    setCoverColor(v.coverColor || '#4f46e5');
    setSubDe((v.dialogues || []).map((s) => s.de).join('\n'));
    setSubFa((v.dialogues || []).map((s) => s.fa || '').join('\n'));
    setShowForm(true);
  };

  const openEditAudio = (a: AudioCollection) => {
    const firstEp = a.episodes?.[0];
    const isSingle = a.episodes?.length === 1 && !firstEp?.description;
    setEditing({ group: 'audio', id: a.id });
    setKind(isSingle ? 'audio' : 'podcast');
    setTitle(a.title);
    setUrl(firstEp?.audioUrl || firstEp?.url || '');
    setDuration(firstEp?.duration || '');
    setDescription(a.description || '');
    setPoster(a.coverImage || '');
    setCoverColor(a.coverColor || '#059669');
    setSubDe((firstEp?.dialogues || []).map((s) => s.de).join('\n'));
    setSubFa((firstEp?.dialogues || []).map((s) => s.fa || '').join('\n'));
    setShowForm(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = title.trim();
    if (!cleanedTitle) return;

    const dialogues: SentenceObj[] = [];
    if (subDe.trim()) {
      const deLines = subDe.split('\n').map((s) => s.trim()).filter(Boolean);
      const faLines = subFa.split('\n').map((s) => s.trim());
      deLines.forEach((de, idx) => {
        dialogues.push({ id: uid(), de, fa: faLines[idx] || '' });
      });
    }

    if (kind === 'video' || kind === 'series') {
      const existing = editing?.group === 'video' ? videos.find((x) => x.id === editing.id) : null;
      const payload: VideoCollection = {
        id: existing?.id || uid(),
        title: cleanedTitle,
        description: description.trim() || undefined,
        isCollection: kind === 'series',
        url: url.trim() || undefined,
        poster: poster.trim() || undefined,
        coverImage: poster.trim() || undefined,
        coverColor,
        episodes: kind === 'series' ? existing?.episodes || [] : undefined,
        dialogues: dialogues.length > 0 ? dialogues : undefined,
      };
      if (existing) {
        onUpdateVideo(existing.id, payload);
      } else {
        onAddVideo(payload);
      }
    } else {
      const existing = editing?.group === 'audio' ? audios.find((x) => x.id === editing.id) : null;
      const cleanUrl = url.trim() || undefined;
      if (existing) {
        const nextEpisodes =
          existing.episodes && existing.episodes.length > 1
            ? existing.episodes
            : cleanUrl || dialogues.length > 0 || kind === 'audio'
              ? [
                  {
                    id: existing.episodes?.[0]?.id || uid(),
                    title: existing.episodes?.[0]?.title || cleanedTitle,
                    audioUrl: cleanUrl,
                    url: cleanUrl,
                    duration: duration.trim() || undefined,
                    dialogues: dialogues.length > 0 ? dialogues : undefined,
                  },
                ]
              : existing.episodes || [];
        onUpdateAudio(existing.id, {
          title: cleanedTitle,
          description: description.trim() || undefined,
          coverImage: poster.trim() || undefined,
          coverColor,
          episodes: nextEpisodes,
        });
      } else {
        const initialEpisodes: MediaEpisode[] =
          cleanUrl || dialogues.length > 0 || kind === 'audio'
            ? [
                {
                  id: uid(),
                  title: kind === 'audio' ? cleanedTitle : 'قسمت ۱',
                  audioUrl: cleanUrl,
                  url: cleanUrl,
                  duration: duration.trim() || undefined,
                  dialogues: dialogues.length > 0 ? dialogues : undefined,
                },
              ]
            : [];
        onAddAudio({
          id: uid(),
          title: cleanedTitle,
          description: description.trim() || undefined,
          coverImage: poster.trim() || undefined,
          coverColor,
          episodes: initialEpisodes,
        });
      }
    }

    resetForm();
  };

  const handleAddEpisode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!epTarget || !epTitle.trim()) return;
    const ep: MediaEpisode = {
      id: uid(),
      title: epTitle.trim(),
      url: epUrl.trim() || undefined,
      audioUrl: epUrl.trim() || undefined,
      duration: epDuration.trim() || undefined,
    };
    if (epTarget.group === 'video') {
      const target = videos.find((v) => v.id === epTarget.id);
      if (target) {
        onUpdateVideo(target.id, {
          isCollection: true,
          episodes: [...(target.episodes || []), ep],
        });
      }
    } else {
      const target = audios.find((a) => a.id === epTarget.id);
      if (target) {
        onUpdateAudio(target.id, {
          episodes: [...(target.episodes || []), ep],
        });
      }
    }
    setEpTitle('');
    setEpUrl('');
    setEpDuration('');
    setEpTarget(null);
  };

  const playAudioItem = (id: string, titleText: string, mediaUrl?: string, subtitle?: string) => {
    if (!mediaUrl) return;
    if (playingAudio?.id === id && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play().catch(() => setIsPlaying(false));
        setIsPlaying(true);
      }
      return;
    }
    setPlayingAudio({ id, title: titleText, subtitle, url: mediaUrl });
    setIsPlaying(true);
    setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.playbackRate = rate;
        audioRef.current.play().catch(() => setIsPlaying(false));
      }
    }, 40);
  };

  const changeRate = (next: number) => {
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const showAudios = filter === 'all' || filter === 'audio';
  const showVideos = filter === 'all' || filter === 'video';
  const totalCount = audios.length + videos.length;

  const activeTheaterEp =
    theater && theater.video.episodes && theater.video.episodes[theater.epIndex]
      ? theater.video.episodes[theater.epIndex]
      : null;
  const activeTheaterUrl = activeTheaterEp?.url || theater?.video.url || '';
  const activeTheaterEmbed = toVideoEmbed(activeTheaterUrl);
  const activeTheaterSubs = activeTheaterEp?.dialogues || theater?.video.dialogues || [];

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[12px] text-slate-500 dark:text-slate-400">
            <span className="font-de font-semibold">{book.name}</span> · رسانه اختصاصی درس
          </p>
          <h1 className="font-de text-[22px] sm:text-[25px] font-extrabold text-slate-900 dark:text-white truncate">
            {lesson.title}
          </h1>
          <p className="text-[13px] text-slate-600 dark:text-slate-300 tabular-nums">
            {audios.length} صوت و پادکست · {videos.length} ویدیو، فیلم و سریال
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openAddForm('audio')}
            className="inline-flex items-center gap-1.5 h-9.5 px-3.5 rounded-xl text-[13px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer whitespace-nowrap"
          >
            <Headphones className="w-4 h-4" />
            افزودن فایل صوتی
          </button>
          <button
            type="button"
            onClick={() => openAddForm('video')}
            className="inline-flex items-center gap-1.5 h-9.5 px-3.5 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer whitespace-nowrap"
          >
            <Film className="w-4 h-4" />
            افزودن ویدیو / سریال
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#11172a] border border-slate-200/70 dark:border-slate-800 w-fit">
        {(
          [
            { id: 'all', label: `همه (${totalCount})` },
            { id: 'audio', label: `صوت و پادکست (${audios.length})` },
            { id: 'video', label: `ویدیو، فیلم و سریال (${videos.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              filter === t.id
                ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmitForm}
          className="rounded-2xl border border-indigo-500/35 bg-white dark:bg-[#11172a] p-5 sm:p-6 space-y-4 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-extrabold text-slate-900 dark:text-white">
              {editing ? 'ویرایش رسانه درس' : `افزودن رسانه جدید به «${lesson.title}»`}
            </h2>
            <button
              type="button"
              onClick={resetForm}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!editing && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(Object.keys(KIND_META) as MediaKind[]).map((k) => {
                const Icon = KIND_META[k].icon;
                const active = kind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setKind(k);
                      setCoverColor(k === 'audio' || k === 'podcast' ? '#059669' : '#4f46e5');
                    }}
                    className={`flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-[12.5px] font-semibold border cursor-pointer transition-colors ${
                      active
                        ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-400/50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{KIND_META[k].label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان (مثلاً فایل صوتی درس ۱۳ یا سریال Nicos Weg)"
              className="sm:col-span-2 h-10 px-3.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
            />
            <input
              type="text"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="مدت زمان (مثلاً 03:45)"
              className="h-10 px-3.5 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/35"
            />
          </div>

          <input
            type="text"
            dir="ltr"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={
              kind === 'audio' || kind === 'podcast'
                ? 'لینک مستقیم فایل صوتی (https://... .mp3 / .m4a / .wav)'
                : 'لینک ویدیو، یوتیوب، ویمیو یا فایل mp4 (https://...)'
            }
            className="w-full h-10 px-3.5 rounded-xl text-[13px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/35 text-left"
          />

          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="توضیح کوتاه یا یادداشت مرتبط با این درس (اختیاری)..."
            className="w-full p-3 rounded-xl text-[13.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <CoverImagePicker
              value={poster}
              onChange={setPoster}
              fallbackColor={coverColor}
              aspect="media"
              label="پوستر یا تصویر کاور (اختیاری)"
              placeholder="آدرس پوستر یا تصویر..."
            />
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] h-fit self-end">
              <span className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
                رنگ کارت در صورت نبود پوستر
              </span>
              <ColorSwatchPicker
                value={coverColor}
                onChange={setCoverColor}
                colors={MEDIA_COLORS}
                size="sm"
                label="رنگ کارت"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <textarea
              rows={3}
              dir="ltr"
              value={subDe}
              onChange={(e) => setSubDe(e.target.value)}
              placeholder="متن آلمانی / زیرنویس (هر خط یک جمله — اختیاری)"
              className="w-full p-3 rounded-xl text-[12.5px] font-de border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white text-left"
            />
            <textarea
              rows={3}
              value={subFa}
              onChange={(e) => setSubFa(e.target.value)}
              placeholder="ترجمه فارسی هر خط به همان ترتیب (اختیاری)"
              className="w-full p-3 rounded-xl text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {editing ? 'ذخیره تغییرات' : 'افزودن به این درس'}
            </button>
          </div>
        </form>
      )}

      {/* Empty State */}
      {totalCount === 0 && !showForm && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] p-10 text-center space-y-3">
          <div className="flex items-center justify-center gap-2 text-slate-400">
            <Headphones className="w-6 h-6" />
            <Film className="w-6 h-6" />
          </div>
          <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
            هنوز رسانه‌ای برای این درس ثبت نشده است
          </h3>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            می‌توانید فایل‌های صوتی اصلی همین درس، پادکست‌های تمرینی یا حتی فیلم و سریال مرتبط را همین‌جا اضافه کنید و با متن و تحلیل جمله کار کنید.
          </p>
        </div>
      )}

      {/* Audio & Podcasts Section */}
      {showAudios && audios.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[17px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Headphones className="w-4.5 h-4.5 text-emerald-500" />
            فایل‌های صوتی و پادکست‌های درس ({audios.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {audios.map((ac) => {
              const eps = ac.episodes || [];
              const firstEp = eps[0];
              const singleUrl = firstEp?.audioUrl || firstEp?.url;
              return (
                <article
                  key={ac.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] overflow-hidden flex flex-col"
                >
                  <div className="p-4 flex items-start gap-3.5">
                    <div
                      className="w-16 h-16 rounded-xl overflow-hidden shrink-0 flex items-center justify-center text-white"
                      style={{
                        background: ac.coverImage
                          ? undefined
                          : `linear-gradient(135deg, ${ac.coverColor || '#059669'} 0%, #0f172a 100%)`,
                      }}
                    >
                      {ac.coverImage ? (
                        <img
                          src={ac.coverImage}
                          alt={ac.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Headphones className="w-6 h-6 opacity-90" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <h3 className="text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                        {ac.title}
                      </h3>
                      {ac.description && (
                        <p className="text-[12.5px] text-slate-600 dark:text-slate-300 line-clamp-2">
                          {ac.description}
                        </p>
                      )}
                      <p className="text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {eps.length} فایل صوتی
                        {firstEp?.duration ? ` · ${firstEp.duration}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditAudio(ac)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 cursor-pointer"
                        title="ویرایش"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAudio(ac.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Episodes list */}
                  <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-3 space-y-2 flex-1">
                    {eps.length === 0 ? (
                      <p className="text-[12px] text-slate-400">
                        هنوز قسمتی اضافه نشده است.
                      </p>
                    ) : (
                      eps.map((ep, idx) => {
                        const epMediaUrl = ep.audioUrl || ep.url;
                        const activeThis = playingAudio?.id === `${ac.id}:${ep.id}` && isPlaying;
                        return (
                          <div key={ep.id} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-[#0b1020] px-3 py-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <button
                                  type="button"
                                  disabled={!epMediaUrl}
                                  onClick={() =>
                                    playAudioItem(`${ac.id}:${ep.id}`, ep.title, epMediaUrl, ac.title)
                                  }
                                  className="w-7 h-7 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white flex items-center justify-center shrink-0 cursor-pointer"
                                  title="پخش"
                                >
                                  {activeThis ? (
                                    <Pause className="w-3.5 h-3.5" />
                                  ) : (
                                    <Play className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                                  {eps.length > 1 ? `${idx + 1}. ` : ''}
                                  {ep.title}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {ep.duration && (
                                  <span className="font-mono-num text-[11px] text-slate-400">
                                    {ep.duration}
                                  </span>
                                )}
                                {eps.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateAudio(ac.id, {
                                        episodes: eps.filter((x) => x.id !== ep.id),
                                      })
                                    }
                                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                                    title="حذف قسمت"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {ep.dialogues && ep.dialogues.length > 0 && (
                              <div className="space-y-1 pr-2">
                                {ep.dialogues.slice(0, 4).map((s) => (
                                  <div
                                    key={s.id}
                                    className="flex items-center justify-between gap-2 text-[12px] py-1 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0"
                                  >
                                    <div className="min-w-0">
                                      <p dir="ltr" className="font-de text-slate-800 dark:text-slate-200 text-left truncate">
                                        {s.de}
                                      </p>
                                      {s.fa && (
                                        <p className="text-slate-500 dark:text-slate-400 truncate">
                                          {s.fa}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-0.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => speakGerman(s.de)}
                                        className="p-1 text-slate-400 hover:text-indigo-500 cursor-pointer"
                                      >
                                        <Volume2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onAnalyze(s, ac.title)}
                                        className="p-1 text-slate-400 hover:text-indigo-500 cursor-pointer"
                                        title="تحلیل جمله"
                                      >
                                        <SearchCheck className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}

                    {/* Quick add episode */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setEpTarget(
                            epTarget?.group === 'audio' && epTarget.id === ac.id
                              ? null
                              : { group: 'audio', id: ac.id }
                          )
                        }
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        افزودن قسمت صوتی جدید
                      </button>
                      {singleUrl && (
                        <a
                          href={singleUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11.5px] text-slate-400 hover:text-indigo-500"
                        >
                          لینک مستقیم
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {epTarget?.group === 'audio' && epTarget.id === ac.id && (
                      <form onSubmit={handleAddEpisode} className="space-y-2 pt-2">
                        <input
                          type="text"
                          required
                          value={epTitle}
                          onChange={(e) => setEpTitle(e.target.value)}
                          placeholder="عنوان قسمت (مثلاً Track 14)"
                          className="w-full h-8.5 px-3 rounded-lg text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={epUrl}
                            onChange={(e) => setEpUrl(e.target.value)}
                            placeholder="https://... .mp3"
                            className="flex-1 min-w-0 h-8.5 px-3 rounded-lg text-[12px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white text-left"
                          />
                          <input
                            type="text"
                            value={epDuration}
                            onChange={(e) => setEpDuration(e.target.value)}
                            placeholder="02:30"
                            className="w-20 h-8.5 px-2.5 rounded-lg text-[12px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white"
                          />
                          <button
                            type="submit"
                            className="h-8.5 px-3 rounded-lg bg-emerald-600 text-white text-[12px] font-bold cursor-pointer shrink-0"
                          >
                            ثبت
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Videos, Movies & Series Section */}
      {showVideos && videos.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[17px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Film className="w-4.5 h-4.5 text-indigo-500" />
            ویدیوها، فیلم‌ها و سریال‌های درس ({videos.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {videos.map((v) => {
              const posterImg = v.poster || v.coverImage;
              const eps = v.episodes || [];
              const isSeries = Boolean(v.isCollection || eps.length > 0);
              return (
                <article
                  key={v.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11172a] overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setTheater({ video: v, epIndex: 0 })}
                    className="relative h-36 w-full flex items-center justify-center text-white overflow-hidden cursor-pointer group"
                    style={{
                      background: posterImg
                        ? undefined
                        : `linear-gradient(135deg, ${v.coverColor || '#4f46e5'} 0%, #0f172a 100%)`,
                    }}
                  >
                    {posterImg && (
                      <>
                        <img
                          src={posterImg}
                          alt={v.title}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-slate-950/35 group-hover:bg-slate-950/20 transition-colors" />
                      </>
                    )}
                    <span className="relative z-10 w-12 h-12 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                      <Play className="w-5 h-5 mr-[-2px]" />
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 z-10 text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-950/75 text-white">
                      {isSeries ? `سریال · ${eps.length} قسمت` : 'ویدیو'}
                    </span>
                  </button>

                  <div className="p-4 flex-1 flex flex-col space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                        {v.title}
                      </h3>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditVideo(v)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 cursor-pointer"
                          title="ویرایش"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteVideo(v.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {v.description && (
                      <p className="text-[12.5px] text-slate-600 dark:text-slate-300 line-clamp-2">
                        {v.description}
                      </p>
                    )}

                    <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setTheater({ video: v, epIndex: 0 })}
                        className="text-[12.5px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        تماشا و زیرنویس
                      </button>
                      {isSeries && (
                        <button
                          type="button"
                          onClick={() =>
                            setEpTarget(
                              epTarget?.group === 'video' && epTarget.id === v.id
                                ? null
                                : { group: 'video', id: v.id }
                            )
                          }
                          className="inline-flex items-center gap-1 text-[12px] font-semibold text-slate-500 hover:text-indigo-500 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          قسمت جدید
                        </button>
                      )}
                    </div>

                    {epTarget?.group === 'video' && epTarget.id === v.id && (
                      <form onSubmit={handleAddEpisode} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <input
                          type="text"
                          required
                          value={epTitle}
                          onChange={(e) => setEpTitle(e.target.value)}
                          placeholder="عنوان قسمت (مثلاً قسمت ۲)"
                          className="w-full h-8.5 px-3 rounded-lg text-[12.5px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={epUrl}
                            onChange={(e) => setEpUrl(e.target.value)}
                            placeholder="لینک ویدیو یا یوتیوب"
                            className="flex-1 min-w-0 h-8.5 px-3 rounded-lg text-[12px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1020] text-slate-900 dark:text-white text-left"
                          />
                          <button
                            type="submit"
                            className="h-8.5 px-3 rounded-lg bg-indigo-600 text-white text-[12px] font-bold cursor-pointer shrink-0"
                          >
                            ثبت
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Inline Sticky Audio Player */}
      {playingAudio && (
        <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-3 md:inset-x-auto md:left-6 md:w-[440px] z-40 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#11172a]/95 backdrop-blur-md shadow-2xl p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                {playingAudio.title}
              </p>
              {playingAudio.subtitle && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {playingAudio.subtitle}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {[0.75, 1, 1.25, 1.5].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => changeRate(r)}
                  className={`px-1.5 py-0.5 rounded-md font-mono-num text-[10.5px] font-bold cursor-pointer ${
                    rate === r
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {r}x
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  audioRef.current?.pause();
                  setPlayingAudio(null);
                  setIsPlaying(false);
                }}
                className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                aria-label="بستن پخش‌کننده"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <audio
            ref={audioRef}
            src={playingAudio.url}
            controls
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            className="w-full h-9"
          />
        </div>
      )}

      {/* Theater Video Modal */}
      {theater && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
          onClick={() => setTheater(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0b1020] text-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800">
              <div className="min-w-0">
                <h3 className="text-[16px] font-bold truncate">{theater.video.title}</h3>
                {activeTheaterEp && (
                  <p className="text-[12px] text-slate-400 truncate">{activeTheaterEp.title}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setTheater(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="aspect-video bg-black flex items-center justify-center">
              {activeTheaterEmbed ? (
                <iframe
                  src={activeTheaterEmbed}
                  className="w-full h-full"
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                  title={theater.video.title}
                />
              ) : isDirectVideo(activeTheaterUrl) ? (
                <video src={activeTheaterUrl} controls autoPlay className="w-full h-full" />
              ) : activeTheaterUrl ? (
                <a
                  href={activeTheaterUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13.5px] font-bold"
                >
                  باز کردن ویدیو در تب جدید
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <p className="text-slate-400 text-[13.5px]">لینک پخش برای این مورد ثبت نشده است.</p>
              )}
            </div>

            {(theater.video.episodes?.length || 0) > 0 && (
              <div className="p-4 border-t border-slate-800 space-y-2">
                <p className="text-[12px] font-bold text-slate-400">قسمت‌ها</p>
                <div className="flex flex-wrap gap-2">
                  {theater.video.episodes!.map((ep, idx) => (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => setTheater({ video: theater.video, epIndex: idx })}
                      className={`px-3 py-1.5 rounded-lg text-[12.5px] font-semibold cursor-pointer ${
                        idx === theater.epIndex
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {idx + 1}. {ep.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTheaterSubs.length > 0 && (
              <div className="p-4 border-t border-slate-800 space-y-2">
                <p className="text-[12px] font-bold text-slate-400">متن و زیرنویس (کلیک برای تحلیل جمله)</p>
                <div className="space-y-1.5">
                  {activeTheaterSubs.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl bg-slate-900/90 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p dir="ltr" className="font-de text-[14px] text-white text-left">
                          {s.de}
                        </p>
                        {s.fa && <p className="text-[12.5px] text-slate-400">{s.fa}</p>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => speakGerman(s.de)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTheater(null);
                            onAnalyze(s, theater.video.title);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/20 text-indigo-300 text-[11.5px] font-bold cursor-pointer"
                        >
                          <SearchCheck className="w-3.5 h-3.5" />
                          تحلیل
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
