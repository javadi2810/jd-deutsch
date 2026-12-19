'use client';

import React, { useMemo, useState } from 'react';
import {
  Zap,
  Puzzle,
  Headphones,
  AlignLeft,
  Volume2,
  RotateCcw,
  CheckCircle2,
  Flame,
  Trophy,
} from 'lucide-react';
import type { BookData, LessonData, WordItem } from '../types';
import { speakGerman } from '../lib/audio';

interface PracticeViewProps {
  book: BookData | null;
  lesson: LessonData | null;
}

type PracticeMode = 'article' | 'match' | 'listen' | 'scramble';

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const PracticeView: React.FC<PracticeViewProps> = ({ book, lesson }) => {
  const [scope, setScope] = useState<'lesson' | 'book'>('lesson');
  const [mode, setMode] = useState<PracticeMode>('article');

  const pool = useMemo<WordItem[]>(() => {
    if (scope === 'book' && book) {
      return book.lessons.flatMap((l) => l.words || []);
    }
    return lesson?.words || [];
  }, [scope, book, lesson]);

  const nouns = useMemo(
    () => pool.filter((w) => ['der', 'die', 'das'].includes((w.art || '').toLowerCase())),
    [pool]
  );

  // Article Sprint
  const [artQueue, setArtQueue] = useState<WordItem[]>([]);
  const [artIdx, setArtIdx] = useState(0);
  const [artStreak, setArtStreak] = useState(0);
  const [artScore, setArtScore] = useState(0);
  const [artPick, setArtPick] = useState<string | null>(null);

  const activeArtList = artQueue.length ? artQueue : nouns;
  const currentArt = activeArtList[artIdx % Math.max(1, activeArtList.length)] || null;

  const pickArticle = (choice: 'der' | 'die' | 'das') => {
    if (!currentArt || artPick) return;
    setArtPick(choice);
    const right = currentArt.art.toLowerCase();
    const ok = choice === right;
    if (ok) {
      setArtScore((s) => s + 1);
      setArtStreak((s) => s + 1);
      speakGerman(`${right} ${currentArt.de}`, currentArt.audioUrl);
    } else {
      setArtStreak(0);
    }
    setTimeout(() => {
      setArtPick(null);
      setArtIdx((i) => i + 1);
    }, 850);
  };

  // Match Pairs
  const [matchSeed, setMatchSeed] = useState(0);
  const matchWords = useMemo(() => shuffleArr(pool).slice(0, 6), [pool, matchSeed]);
  const rightOptions = useMemo(() => shuffleArr(matchWords), [matchWords]);
  const [selDe, setSelDe] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Record<string, boolean>>({});
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);

  const handleMatchRight = (id: string) => {
    if (!selDe || matchedIds[id]) return;
    if (selDe === id) {
      const w = matchWords.find((x) => x.id === id);
      if (w) speakGerman(w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de, w.audioUrl);
      setMatchedIds((p) => ({ ...p, [id]: true }));
      setSelDe(null);
    } else {
      setWrongFlash(id);
      setTimeout(() => setWrongFlash(null), 500);
    }
  };

  // Listening Challenge
  const [listenSeed, setListenSeed] = useState(0);
  const listenWord = useMemo(() => {
    if (!pool.length) return null;
    return pool[(listenSeed * 7 + 3) % pool.length];
  }, [pool, listenSeed]);
  const listenOptions = useMemo(() => {
    if (!listenWord) return [];
    const others = shuffleArr(pool.filter((w) => w.id !== listenWord.id)).slice(0, 3);
    return shuffleArr([listenWord, ...others]);
  }, [listenWord, pool]);
  const [listenPick, setListenPick] = useState<string | null>(null);
  const [listenScore, setListenScore] = useState(0);

  // Sentence Scramble
  const sentencePool = useMemo(() => pool.filter((w) => w.ex && w.ex.trim().split(/\s+/).length >= 3 && w.ex.trim().split(/\s+/).length <= 10), [pool]);
  const [scramIdx, setScramIdx] = useState(0);
  const currentScram = sentencePool[scramIdx % Math.max(1, sentencePool.length)] || null;
  const targetTokens = useMemo(
    () => (currentScram?.ex ? currentScram.ex.trim().split(/\s+/) : []),
    [currentScram?.id]
  );
  const shuffledTokens = useMemo(
    () => shuffleArr(targetTokens.map((t, i) => ({ key: `${i}-${t}`, text: t }))),
    [currentScram?.id, targetTokens]
  );
  const [pickedTokens, setPickedTokens] = useState<Array<{ key: string; text: string }>>([]);

  const scramDone =
    pickedTokens.length === targetTokens.length && targetTokens.length > 0;
  const scramCorrect =
    scramDone && pickedTokens.map((p) => p.text).join(' ') === targetTokens.join(' ');

  if (!lesson) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Zap className="w-6 h-6 text-amber-500" />
            آزمایشگاه تمرین تعاملی
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
            ۴ بازی و تمرین سریع برای تثبیت آرتیکل‌ها، معنی، شنیدن و ساخت جمله
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1224] p-0.5 self-start">
          <button
            type="button"
            onClick={() => setScope('lesson')}
            className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold cursor-pointer ${scope === 'lesson' ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}
          >
            درس فعلی
          </button>
          <button
            type="button"
            onClick={() => setScope('book')}
            className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold cursor-pointer ${scope === 'book' ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}
          >
            کل کتاب
          </button>
        </div>
      </section>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { id: 'article' as const, label: 'اسپید آرتیکل', sub: 'der / die / das', icon: Zap, color: 'text-sky-500' },
          { id: 'match' as const, label: 'جفت‌سازی لغات', sub: 'اتصال آلمانی به فارسی', icon: Puzzle, color: 'text-emerald-500' },
          { id: 'listen' as const, label: 'چالش شنیداری', sub: 'تشخیص از روی صدا', icon: Headphones, color: 'text-violet-500' },
          { id: 'scramble' as const, label: 'جمله‌سازی', sub: 'مرتب‌سازی کلمات', icon: AlignLeft, color: 'text-amber-500' },
        ].map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`card-lift rounded-2xl border p-4 text-right space-y-1.5 cursor-pointer ${
                active
                  ? 'border-indigo-500 bg-indigo-500/12 ring-2 ring-indigo-500/20'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30]'
              }`}
            >
              <Icon className={`w-5 h-5 ${m.color}`} />
              <p className="text-[14.5px] font-bold text-slate-900 dark:text-white">{m.label}</p>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{m.sub}</p>
            </button>
          );
        })}
      </div>

      {/* === MODE 1: ARTICLE SPRINT === */}
      {mode === 'article' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-7 space-y-6 text-center">
          <div className="flex items-center justify-between text-[13px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-500">
              <Flame className="w-4 h-4" fill="currentColor" />
              رکورد متوالی: {artStreak}
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-500">
              <Trophy className="w-4 h-4" />
              امتیاز: {artScore}
            </span>
          </div>

          {!currentArt ? (
            <p className="text-slate-500 py-8">اسمی با آرتیکل در این درس پیدا نشد.</p>
          ) : (
            <>
              <div className="space-y-2 py-4">
                <p dir="ltr" className="font-de text-[36px] sm:text-[46px] font-extrabold text-slate-900 dark:text-white">
                  {artPick ? `${currentArt.art} ` : '___ '}
                  {currentArt.de}
                </p>
                <p className="text-[17px] text-slate-500 dark:text-slate-400">{currentArt.fa}</p>
              </div>

              <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                {(['der', 'die', 'das'] as const).map((art) => {
                  const isRight = currentArt.art.toLowerCase() === art;
                  let cls =
                    art === 'der'
                      ? 'border-sky-500/40 bg-sky-500/12 text-sky-600 dark:text-sky-300 hover:bg-sky-500 hover:text-white'
                      : art === 'die'
                      ? 'border-rose-500/40 bg-rose-500/12 text-rose-600 dark:text-rose-300 hover:bg-rose-500 hover:text-white'
                      : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500 hover:text-white';
                  if (artPick) {
                    if (isRight) cls = 'border-emerald-500 bg-emerald-600 text-white';
                    else if (artPick === art) cls = 'border-rose-500 bg-rose-600 text-white';
                    else cls = 'opacity-40 border-slate-300 dark:border-slate-700';
                  }
                  return (
                    <button
                      key={art}
                      type="button"
                      onClick={() => pickArticle(art)}
                      className={`py-4 rounded-2xl border font-de text-[22px] font-extrabold transition-all cursor-pointer ${cls}`}
                    >
                      {art}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setArtQueue(shuffleArr(nouns));
                  setArtIdx(0);
                  setArtPick(null);
                }}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-indigo-500 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                برهم‌زدن دوباره اسم‌ها
              </button>
            </>
          )}
        </div>
      )}

      {/* === MODE 2: MATCH PAIRS === */}
      {mode === 'match' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
              هر لغت آلمانی را به معنی فارسی آن وصل کنید
            </h2>
            <button
              type="button"
              onClick={() => {
                setMatchedIds({});
                setSelDe(null);
                setMatchSeed((s) => s + 1);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-bold bg-indigo-600 text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              دور جدید
            </button>
          </div>

          {Object.keys(matchedIds).length === matchWords.length && matchWords.length > 0 && (
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/35 p-4 flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300 font-bold">
              <CheckCircle2 className="w-5 h-5" />
              عالی! همه جفت‌ها را درست وصل کردید.
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2.5">
              {matchWords.map((w) => {
                const done = matchedIds[w.id];
                const active = selDe === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    disabled={done}
                    onClick={() => {
                      setSelDe(w.id);
                      speakGerman(w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de, w.audioUrl);
                    }}
                    dir="ltr"
                    className={`w-full py-3.5 px-4 rounded-2xl border font-de text-[15px] font-bold transition-all cursor-pointer ${
                      done
                        ? 'opacity-35 bg-emerald-500/15 border-emerald-500/30 line-through'
                        : active
                        ? 'border-indigo-500 bg-indigo-600 text-white shadow-md'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white'
                    }`}
                  >
                    {w.art && w.art !== '–' ? `${w.art} ${w.de}` : w.de}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {rightOptions.map((w) => {
                const done = matchedIds[w.id];
                const wrong = wrongFlash === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    disabled={done}
                    onClick={() => handleMatchRight(w.id)}
                    className={`w-full py-3.5 px-4 rounded-2xl border text-[14.5px] font-semibold transition-all cursor-pointer ${
                      done
                        ? 'opacity-35 bg-emerald-500/15 border-emerald-500/30 line-through'
                        : wrong
                        ? 'border-rose-500 bg-rose-500/20 text-rose-600'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-800 dark:text-slate-100 hover:border-indigo-400'
                    }`}
                  >
                    {w.fa}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* === MODE 3: LISTENING CHALLENGE === */}
      {mode === 'listen' && listenWord && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-7 space-y-6 text-center">
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-slate-500">به تلفظ گوش دهید و معنی درست را انتخاب کنید</span>
            <span className="font-bold text-emerald-500">امتیاز: {listenScore}</span>
          </div>

          <button
            type="button"
            onClick={() =>
              speakGerman(
                listenWord.art && listenWord.art !== '–'
                  ? `${listenWord.art} ${listenWord.de}`
                  : listenWord.de,
                listenWord.audioUrl,
                0.85
              )
            }
            className="w-24 h-24 rounded-3xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white mx-auto flex flex-col items-center justify-center gap-1 shadow-xl hover:scale-105 transition-transform cursor-pointer"
          >
            <Volume2 className="w-9 h-9" />
            <span className="text-[11px] font-bold">پخش صدا</span>
          </button>

          {listenPick && (
            <p dir="ltr" className="font-de text-[22px] font-extrabold text-indigo-500">
              {listenWord.art && listenWord.art !== '–' ? `${listenWord.art} ` : ''}
              {listenWord.de}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto">
            {listenOptions.map((opt) => {
              const isRight = opt.id === listenWord.id;
              let cls = 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224] text-slate-900 dark:text-white';
              if (listenPick) {
                if (isRight) cls = 'border-emerald-500 bg-emerald-600 text-white';
                else if (listenPick === opt.id) cls = 'border-rose-500 bg-rose-600 text-white';
                else cls = 'opacity-45 border-slate-300 dark:border-slate-700';
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (listenPick) return;
                    setListenPick(opt.id);
                    if (isRight) setListenScore((s) => s + 1);
                    setTimeout(() => {
                      setListenPick(null);
                      setListenSeed((s) => s + 1);
                    }, 1200);
                  }}
                  className={`py-4 px-4 rounded-2xl border text-[15px] font-bold cursor-pointer transition-all ${cls}`}
                >
                  {opt.fa}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* === MODE 4: SENTENCE SCRAMBLE === */}
      {mode === 'scramble' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131a30] p-6 space-y-5">
          {!currentScram ? (
            <p className="text-slate-500 text-center py-8">جمله مثالی برای مرتب‌سازی پیدا نشد.</p>
          ) : (
            <>
              <div className="space-y-1">
                <p className="text-[12.5px] font-semibold text-indigo-500">ترجمه فارسی جمله:</p>
                <p className="text-[17px] font-bold text-slate-900 dark:text-white">
                  {currentScram.exMean || currentScram.fa}
                </p>
              </div>

              <div
                dir="ltr"
                className={`min-h-[68px] rounded-2xl border-2 border-dashed p-3 flex flex-wrap gap-2 items-center ${
                  scramCorrect
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : scramDone
                    ? 'border-rose-500 bg-rose-500/10'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1224]'
                }`}
              >
                {pickedTokens.length === 0 && (
                  <span className="text-[13px] text-slate-400">روی کلمات پایین کلیک کنید تا جمله ساخته شود...</span>
                )}
                {pickedTokens.map((tk) => (
                  <button
                    key={tk.key}
                    type="button"
                    onClick={() => setPickedTokens((p) => p.filter((x) => x.key !== tk.key))}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-de text-[14.5px] font-semibold cursor-pointer"
                  >
                    {tk.text}
                  </button>
                ))}
              </div>

              <div dir="ltr" className="flex flex-wrap gap-2">
                {shuffledTokens
                  .filter((tk) => !pickedTokens.some((p) => p.key === tk.key))
                  .map((tk) => (
                    <button
                      key={tk.key}
                      type="button"
                      onClick={() => setPickedTokens((p) => [...p, tk])}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1a223d] text-slate-900 dark:text-white font-de text-[14.5px] font-semibold hover:border-indigo-400 cursor-pointer"
                    >
                      {tk.text}
                    </button>
                  ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakGerman(currentScram.ex || '', currentScram.exAudio)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[12.5px] font-semibold cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    شنیدن جمله
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickedTokens([])}
                    className="px-3 py-1.5 text-[12.5px] text-slate-500 cursor-pointer"
                  >
                    پاک کردن
                  </button>
                </div>

                {scramDone && (
                  <p className={`text-[13.5px] font-bold ${scramCorrect ? 'text-emerald-500' : 'text-rose-500'}`}>
                    {scramCorrect ? 'آفرین! کاملاً درست است.' : `پاسخ صحیح: ${currentScram.ex}`}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setPickedTokens([]);
                    setScramIdx((i) => i + 1);
                  }}
                  className="px-4 py-2 rounded-xl text-[13px] font-bold bg-indigo-600 text-white cursor-pointer"
                >
                  جمله بعدی
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
