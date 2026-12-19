'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  MessagesSquare,
  MessageSquare,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  Volume2,
  SearchCheck,
  Bookmark,
  Plus,
  X,
  BookOpen,
  Languages,
  CheckCheck,
} from 'lucide-react';
import type {
  BookData,
  ChatItem,
  DialogueItem,
  GrammarItem,
  LessonData,
  LetterItem,
  SavedBookmarkItem,
  SentenceObj,
  StoryItem,
  WordItem,
} from '../types';
import { findGrammarHit, hasRichAnalysis } from '../lib/analyzer';
import { speakGerman, uid } from '../lib/audio';
import { SentenceRow } from './SentenceRow';

type ReadingTab = 'all' | 'story' | 'dialogue' | 'chat' | 'letter';

type ReadingEntry =
  | { kind: 'story'; id: string; title: string; subtitle: string; count: number; analyzed: number; data: StoryItem }
  | { kind: 'dialogue'; id: string; title: string; subtitle: string; count: number; analyzed: number; data: DialogueItem }
  | { kind: 'chat'; id: string; title: string; subtitle: string; count: number; analyzed: number; data: ChatItem }
  | { kind: 'letter'; id: string; title: string; subtitle: string; count: number; analyzed: number; data: LetterItem };

interface ReadingViewProps {
  book: BookData | null;
  lesson: LessonData | null;
  initialTab?: string;
  onAnalyze: (sentence: SentenceObj, sourceLabel?: string) => void;
  onOpenWord: (word: WordItem, lesson: LessonData) => void;
  onOpenGrammar: (grammar: GrammarItem, lesson: LessonData) => void;
  onBookmark: (item: Omit<SavedBookmarkItem, 'key'>) => void;
  onToggleSentenceMark: (
    kind: 'story' | 'dialogue' | 'chat' | 'letter',
    parentId: string,
    sentenceId: string,
    mark: 'heart' | 'star' | 'fire'
  ) => void;
  onAddStory: (story: StoryItem) => void;
  onAddChat: (chat: ChatItem) => void;
}

const KIND_META: Record<
  Exclude<ReadingTab, 'all'>,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    headerBg: string;
    badgeCls: string;
  }
> = {
  story: {
    label: 'داستان',
    icon: FileText,
    headerBg: 'from-sky-500/18 to-indigo-500/8 dark:from-sky-500/20 dark:to-indigo-500/5',
    badgeCls: 'text-sky-600 dark:text-sky-300 bg-sky-500/15',
  },
  dialogue: {
    label: 'دیالوگ',
    icon: MessagesSquare,
    headerBg: 'from-violet-500/18 to-fuchsia-500/8 dark:from-violet-500/20 dark:to-fuchsia-500/5',
    badgeCls: 'text-violet-600 dark:text-violet-300 bg-violet-500/15',
  },
  chat: {
    label: 'چت واقعی',
    icon: MessageSquare,
    headerBg: 'from-emerald-500/18 to-teal-500/8 dark:from-emerald-500/20 dark:to-teal-500/5',
    badgeCls: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15',
  },
  letter: {
    label: 'نامه',
    icon: Mail,
    headerBg: 'from-amber-500/18 to-orange-500/8 dark:from-amber-500/20 dark:to-orange-500/5',
    badgeCls: 'text-amber-700 dark:text-amber-300 bg-amber-500/15',
  },
};

export const ReadingView: React.FC<ReadingViewProps> = ({
  book,
  lesson,
  initialTab,
  onAnalyze,
  onOpenWord,
  onOpenGrammar,
  onBookmark,
  onToggleSentenceMark,
  onAddStory,
  onAddChat,
}) => {
  const validInitial: ReadingTab =
    initialTab === 'story' || initialTab === 'dialogue' || initialTab === 'chat' || initialTab === 'letter'
      ? initialTab
      : 'all';

  const [tab, setTab] = useState<ReadingTab>(validInitial);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [showFa, setShowFa] = useState(true);
  const [showAdd, setShowAdd] = useState<'story' | 'chat' | null>(null);

  useEffect(() => {
    if (
      initialTab === 'all' ||
      initialTab === 'story' ||
      initialTab === 'dialogue' ||
      initialTab === 'chat' ||
      initialTab === 'letter'
    ) {
      setTab(initialTab);
      setSelectedKey(null);
    }
  }, [initialTab]);

  useEffect(() => {
    setSelectedKey(null);
  }, [lesson?.id]);

  const [customTitle, setCustomTitle] = useState('');
  const [customBody, setCustomBody] = useState('');

  const entries = useMemo<ReadingEntry[]>(() => {
    if (!lesson) return [];
    const list: ReadingEntry[] = [];
    for (const s of lesson.stories || []) {
      const sents = s.sentences || [];
      list.push({
        kind: 'story',
        id: s.id,
        title: s.title,
        subtitle: s.type === 'story' ? 'داستان کوتاه سطح‌بندی‌شده' : s.type,
        count: sents.length,
        analyzed: sents.filter(hasRichAnalysis).length,
        data: s,
      });
    }
    for (const d of lesson.dialogues || []) {
      const lines = d.lines || [];
      list.push({
        kind: 'dialogue',
        id: d.id,
        title: d.title,
        subtitle: 'دیالوگ روزمره با تفکیک گوینده',
        count: lines.length,
        analyzed: lines.filter(hasRichAnalysis).length,
        data: d,
      });
    }
    for (const c of lesson.chats || []) {
      const lines = c.lines || [];
      list.push({
        kind: 'chat',
        id: c.id,
        title: c.title,
        subtitle: c.description || 'گفت‌وگوی پیام‌رسانی طبیعی آلمانی',
        count: lines.length,
        analyzed: lines.filter(hasRichAnalysis).length,
        data: c,
      });
    }
    for (const lt of lesson.letters || []) {
      const sents = lt.sentences || [];
      list.push({
        kind: 'letter',
        id: lt.id,
        title: lt.title,
        subtitle: lt.type === 'letter-formal' ? 'نامه رسمی' : 'نامه غیررسمی',
        count: sents.length || 1,
        analyzed: sents.filter(hasRichAnalysis).length,
        data: lt,
      });
    }
    return list;
  }, [lesson]);

  const filtered = useMemo(
    () => (tab === 'all' ? entries : entries.filter((e) => e.kind === tab)),
    [entries, tab]
  );

  const activeEntry = useMemo(
    () => entries.find((e) => `${e.kind}:${e.id}` === selectedKey) || null,
    [entries, selectedKey]
  );

  if (!book || !lesson) return null;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim() || !customBody.trim() || !showAdd) return;
    const rawLines = customBody
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (showAdd === 'story') {
      const sentences: SentenceObj[] = rawLines.map((line, i) => {
        const [de, fa] = line.split('|').map((s) => s.trim());
        return { id: uid() + '-' + i, de: de || line, fa: fa || '' };
      });
      const story: StoryItem = {
        id: uid(),
        title: customTitle.trim(),
        type: 'story',
        sentences,
      };
      onAddStory(story);
      setSelectedKey(`story:${story.id}`);
    } else {
      const lines: SentenceObj[] = rawLines.map((line, i) => {
        const [speakerPart, rest] = line.includes(':') ? line.split(/:(.+)/) : ['', line];
        const speaker = line.includes(':') ? speakerPart.trim() : i % 2 === 0 ? 'Ich' : 'Freund';
        const [de, fa] = (rest || line).split('|').map((s) => s.trim());
        return { id: uid() + '-' + i, speaker, sender: speaker, de: de || '', fa: fa || '' };
      });
      const chat: ChatItem = {
        id: uid(),
        title: customTitle.trim(),
        type: 'chat',
        lines,
      };
      onAddChat(chat);
      setSelectedKey(`chat:${chat.id}`);
    }

    setCustomTitle('');
    setCustomBody('');
    setShowAdd(null);
  };

  if (activeEntry) {
    const linkedWords = (activeEntry.data.wordIds || [])
      .map((wid) => lesson.words.find((w) => w.id === wid))
      .filter((w): w is WordItem => Boolean(w));
    const linkedGrammars = (activeEntry.data.grammarIds || [])
      .map((gid) => findGrammarHit(gid, book, lesson))
      .filter((h): h is { grammar: GrammarItem; lesson: LessonData } => Boolean(h));

    const meta = KIND_META[activeEntry.kind];
    const MetaIcon = meta.icon;

    const lines =
      activeEntry.kind === 'chat' || activeEntry.kind === 'dialogue'
        ? activeEntry.data.lines || []
        : [];
    const distinctSpeakers = Array.from(
      new Set(lines.map((l) => (l.speaker || l.sender || '').trim()).filter(Boolean))
    );
    const rightSpeaker = distinctSpeakers[0] || '';

    return (
      <div className="space-y-3 sm:space-y-4">
        {/* Reader Header */}
        <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] overflow-hidden">
          {activeEntry.data.coverImage && (
            <img
              src={activeEntry.data.coverImage}
              alt={activeEntry.title}
              className="w-full h-36 sm:h-48 object-cover"
            />
          )}
          <div className="p-3 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedKey(null)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-bold border border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-500/20 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                بازگشت به فهرست متون
              </button>

              <button
                type="button"
                onClick={() => setShowFa((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                {showFa ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {showFa ? 'مخفی‌کردن ترجمه' : 'نمایش ترجمه'}
              </button>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11.5px] sm:text-[12px] text-slate-500 dark:text-slate-400">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold ${meta.badgeCls}`}>
                  <MetaIcon className="w-3.5 h-3.5" />
                  {meta.label}
                </span>
                <span className="tabular-nums">{activeEntry.count} جمله</span>
                <span>·</span>
                <span className="tabular-nums">{activeEntry.analyzed} تحلیل‌شده</span>
              </div>
              <h1 className="font-de text-[18px] sm:text-[22px] font-extrabold text-slate-900 dark:text-white break-words mt-1">
                {activeEntry.title}
              </h1>
            </div>

            {activeEntry.data.audio && (
              <div className="rounded-xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800 p-2.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  فایل صوتی اصلی متن:
                </p>
                <audio controls src={activeEntry.data.audio} className="w-full h-9" />
              </div>
            )}
          </div>
        </div>

        {/* Linked Words & Grammar */}
        {(linkedWords.length > 0 || linkedGrammars.length > 0) && (
          <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-3 sm:p-4 flex flex-col sm:flex-row gap-3 sm:gap-4">
            {linkedWords.length > 0 && (
              <div className="flex-1 min-w-0 space-y-2">
                <p className="text-[12px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Languages className="w-3.5 h-3.5 text-indigo-500" />
                  لغات کلیدی
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {linkedWords.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onOpenWord(w, lesson)}
                      className="font-de text-[12.5px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-100 hover:border-indigo-400 cursor-pointer"
                    >
                      {w.de}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {linkedGrammars.length > 0 && (
              <div className="flex-1 min-w-0 space-y-2">
                <p className="text-[12px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                  گرامرهای مرتبط
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {linkedGrammars.map(({ grammar, lesson: gLesson }) => (
                    <button
                      key={`${gLesson.id}:${grammar.id}`}
                      type="button"
                      onClick={() => onOpenGrammar(grammar, gLesson)}
                      className="text-[12.5px] font-semibold px-2.5 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                    >
                      {grammar.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Authentic Messaging Chat Reader */}
        {activeEntry.kind === 'chat' && (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-[#edf1f7] dark:bg-[#0b1020] overflow-hidden">
            {/* Chat contact bar */}
            <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800/90 bg-white/90 dark:bg-[#131a30]/90 backdrop-blur-sm flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex -space-x-2 space-x-reverse">
                  {distinctSpeakers.slice(0, 2).map((sp, i) => (
                    <span
                      key={sp}
                      className={`w-9 h-9 rounded-full border-2 border-white dark:border-[#131a30] flex items-center justify-center font-de text-[12px] font-extrabold text-white ${
                        i === 0 ? 'bg-indigo-600' : 'bg-emerald-600'
                      }`}
                    >
                      {sp.slice(0, 2).toUpperCase()}
                    </span>
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="font-de text-[14px] font-bold text-slate-900 dark:text-white truncate">
                    {distinctSpeakers.join(' · ') || activeEntry.title}
                  </p>
                  <p className="text-[11.5px] text-emerald-600 dark:text-emerald-400">
                    مکالمه روزمره آلمانی
                  </p>
                </div>
              </div>
              {activeEntry.data.description && (
                <p className="hidden md:block text-[12px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                  {activeEntry.data.description}
                </p>
              )}
            </div>

            <div className="chat-wallpaper p-4 sm:p-6 space-y-3.5">
              {lines.length === 0 ? (
                <p className="text-center text-[14px] text-slate-500 py-10">
                  پیامی در این چت ثبت نشده است.
                </p>
              ) : (
                lines.map((line, i) => {
                  const speaker = (line.speaker || line.sender || '').trim();
                  const isMine = speaker === rightSpeaker;
                  const fakeMin = String(12 + i * 2).padStart(2, '0');
                  return (
                    <div
                      key={line.id || i}
                      dir="ltr"
                      className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isMine && (
                        <span className="w-7 h-7 rounded-full bg-emerald-600/90 text-white font-de text-[10.5px] font-bold flex items-center justify-center shrink-0 mb-1">
                          {(speaker || 'B').slice(0, 2).toUpperCase()}
                        </span>
                      )}

                      <div
                        className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-3 border shadow-sm space-y-1.5 ${
                          isMine
                            ? 'bg-gradient-to-br from-[#2b3c7d] to-[#1e2d63] text-white border-indigo-400/25 rounded-br-sm'
                            : 'bg-white text-slate-900 border-slate-200 dark:bg-[#161e36] dark:text-slate-100 dark:border-slate-700/70 rounded-bl-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <span
                            className={`font-de text-[11px] font-bold ${
                              isMine ? 'text-indigo-200' : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {speaker || `Speaker ${i % 2 === 0 ? 'A' : 'B'}`}
                          </span>
                          <span className={`font-mono-num text-[10px] inline-flex items-center gap-1 ${isMine ? 'text-indigo-200/80' : 'text-slate-400'}`}>
                            19:{fakeMin}
                            {isMine && <CheckCheck className="w-3.5 h-3.5 text-sky-300" />}
                          </span>
                        </div>

                        <p className="font-de text-[15.5px] leading-relaxed text-left">
                          {line.de}
                        </p>

                        {showFa && line.fa && (
                          <p
                            dir="rtl"
                            className={`text-[13.5px] leading-relaxed text-right pt-1.5 border-t ${
                              isMine
                                ? 'border-white/15 text-indigo-50/95'
                                : 'border-slate-100 dark:border-slate-700/70 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {line.fa}
                          </p>
                        )}

                        <div className="flex items-center justify-end gap-3 pt-1" dir="rtl">
                          <button
                            type="button"
                            onClick={() => speakGerman(line.de, line.audio)}
                            className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer ${
                              isMine ? 'text-indigo-100 hover:text-white' : 'text-slate-500 hover:text-indigo-500 dark:text-slate-400'
                            }`}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            شنیدن
                          </button>
                          <button
                            type="button"
                            onClick={() => onAnalyze(line, activeEntry.title)}
                            className={`inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
                              isMine ? 'text-amber-300 hover:underline' : 'text-indigo-600 dark:text-indigo-400 hover:underline'
                            }`}
                          >
                            <SearchCheck className="w-3.5 h-3.5" />
                            تحلیل کامل
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onBookmark({
                                type: 'sentence',
                                refId: line.id,
                                bookId: book.id,
                                lessonId: lesson.id,
                                lessonTitle: lesson.title,
                                source: activeEntry.title,
                                de: line.de,
                                fa: line.fa || '',
                              })
                            }
                            className={`cursor-pointer ${isMine ? 'text-indigo-200 hover:text-white' : 'text-slate-400 hover:text-indigo-500'}`}
                            aria-label="ذخیره"
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Dialogue View */}
        {activeEntry.kind === 'dialogue' && (
          <div className="space-y-3">
            {lines.map((line, i) => {
              const speaker = (line.speaker || line.sender || '').trim();
              const isPrimary = speaker === rightSpeaker;
              return (
                <div
                  key={line.id || i}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-4 space-y-2"
                >
                  <p
                    className={`font-de text-[12px] font-bold ${
                      isPrimary ? 'text-indigo-600 dark:text-indigo-400' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {speaker || `شخص ${i % 2 === 0 ? 'A' : 'B'}`}
                  </p>
                  <SentenceRow
                    sentence={line}
                    showFa={showFa}
                    sourceLabel={activeEntry.title}
                    book={book}
                    lesson={lesson}
                    onAnalyze={onAnalyze}
                    onOpenWord={onOpenWord}
                    onBookmark={onBookmark}
                    onToggleMark={(mark) =>
                      onToggleSentenceMark('dialogue', activeEntry.id, line.id, mark)
                    }
                    hideBorder
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Story View */}
        {activeEntry.kind === 'story' && (
          <div className="space-y-3">
            {(activeEntry.data.sentences || []).map((sent, i) => (
              <SentenceRow
                key={sent.id || i}
                sentence={sent}
                index={i}
                showFa={showFa}
                sourceLabel={activeEntry.title}
                book={book}
                lesson={lesson}
                onAnalyze={onAnalyze}
                onOpenWord={onOpenWord}
                onBookmark={onBookmark}
                onToggleMark={(mark) =>
                  onToggleSentenceMark('story', activeEntry.id, sent.id, mark)
                }
              />
            ))}
          </div>
        )}

        {/* Letter View */}
        {activeEntry.kind === 'letter' && (
          <div className="space-y-4">
            {activeEntry.data.topic && (
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/8 px-4 py-3 text-[13.5px] text-slate-800 dark:text-amber-100">
                <span className="font-bold">موضوع نامه: </span>
                {activeEntry.data.topic}
              </div>
            )}
            {Array.isArray(activeEntry.data.sentences) && activeEntry.data.sentences.length > 0 ? (
              <div className="space-y-3">
                {activeEntry.data.sentences.map((sent, i) => (
                  <SentenceRow
                    key={sent.id || i}
                    sentence={sent}
                    index={i}
                    showFa={showFa}
                    sourceLabel={activeEntry.title}
                    book={book}
                    lesson={lesson}
                    onAnalyze={onAnalyze}
                    onOpenWord={onOpenWord}
                    onBookmark={onBookmark}
                    onToggleMark={(mark) =>
                      onToggleSentenceMark('letter', activeEntry.id, sent.id, mark)
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-6 space-y-4">
                <p dir="ltr" className="font-de text-[16px] leading-relaxed whitespace-pre-line text-slate-900 dark:text-slate-100 text-left">
                  {activeEntry.data.de}
                </p>
                {showFa && activeEntry.data.fa && (
                  <p className="text-[15px] leading-relaxed whitespace-pre-line text-slate-600 dark:text-slate-300 pt-4 border-t border-slate-200 dark:border-slate-800">
                    {activeEntry.data.fa}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Library Listing View
  return (
    <div className="space-y-3 sm:space-y-5">
      <div className="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-3.5 sm:p-5 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-extrabold text-slate-900 dark:text-white">
              متون، چت‌ها و نامه‌ها
            </h1>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {entries.length} محتوای خواندنی در {lesson.title} با تحلیل کلمه‌به‌کلمه
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(showAdd === 'story' ? null : 'story')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              داستان جدید
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(showAdd === 'chat' ? null : 'chat')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              چت جدید
            </button>
          </div>
        </div>

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                {showAdd === 'story' ? 'افزودن داستان دلخواه' : 'افزودن چت دلخواه'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={showAdd === 'story' ? 'عنوان داستان' : 'عنوان چت'}
              className="w-full px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100"
              required
            />
            <textarea
              rows={4}
              value={customBody}
              onChange={(e) => setCustomBody(e.target.value)}
              placeholder={
                showAdd === 'story'
                  ? 'هر خط یک جمله: جمله‌ی آلمانی | ترجمه فارسی'
                  : 'هر خط یک پیام: نام گوینده: متن آلمانی | ترجمه فارسی'
              }
              className="w-full px-3.5 py-2.5 rounded-xl text-[13px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131a30] text-slate-900 dark:text-slate-100 leading-relaxed"
              required
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(null)}
                className="px-3 py-1.5 rounded-xl text-[13px] text-slate-600 dark:text-slate-300"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl text-[13px] font-bold bg-indigo-600 text-white"
              >
                ذخیره و باز کردن
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-1 w-fit">
          {(
            [
              { id: 'all', label: `همه (${entries.length})` },
              { id: 'story', label: `داستان (${lesson.stories?.length || 0})` },
              { id: 'dialogue', label: `دیالوگ (${lesson.dialogues?.length || 0})` },
              { id: 'chat', label: `چت (${lesson.chats?.length || 0})` },
              { id: 'letter', label: `نامه (${lesson.letters?.length || 0})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                tab === t.id
                  ? 'bg-white dark:bg-indigo-500/25 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Magazine Card Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-12 text-center text-[14px] text-slate-500 dark:text-slate-400">
          موردی در این دسته وجود ندارد.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
          {filtered.map((entry) => {
            const meta = KIND_META[entry.kind];
            const Icon = meta.icon;
            const pct = entry.count ? Math.round((entry.analyzed / entry.count) * 100) : 0;
            return (
              <button
                key={`${entry.kind}:${entry.id}`}
                type="button"
                onClick={() => setSelectedKey(`${entry.kind}:${entry.id}`)}
                className="card-lift rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800/85 bg-white dark:bg-[#131a30] hover:border-indigo-400/50 overflow-hidden text-right flex flex-col cursor-pointer"
              >
                {entry.data.coverImage ? (
                  <img
                    src={entry.data.coverImage}
                    alt={entry.title}
                    className="w-full h-28 object-cover border-b border-slate-200/70 dark:border-slate-800/70"
                  />
                ) : (
                  <div
                    className={`px-3.5 py-3 sm:px-5 sm:py-4 bg-gradient-to-br ${meta.headerBg} border-b border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between`}
                  >
                    <span className={`inline-flex items-center gap-1.5 text-[11.5px] sm:text-[12px] font-bold px-2.5 py-1 rounded-lg ${meta.badgeCls}`}>
                      <Icon className="w-3.5 h-3.5" />
                      {meta.label}
                    </span>
                    <span className="font-mono-num text-[11.5px] sm:text-[12px] font-bold text-slate-600 dark:text-slate-300">
                      {entry.count} جمله
                    </span>
                  </div>
                )}

                <div className="p-3.5 sm:p-5 flex-1 flex flex-col justify-between gap-3 sm:gap-4">
                  <div className="space-y-1">
                    <h3 className="font-de text-[16px] sm:text-[17px] font-extrabold text-slate-900 dark:text-white leading-snug">
                      {entry.title}
                    </h3>
                    <p className="text-[12px] sm:text-[12.5px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {entry.subtitle}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        تحلیل کلمه‌به‌کلمه: {entry.analyzed}/{entry.count}
                      </span>
                      <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
