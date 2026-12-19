import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Layers,
  MessageSquare,
  GraduationCap,
  Languages,
  ClipboardCheck,
  Sparkles,
  FileText,
  Mail,
  MessagesSquare,
  Volume2,
  SearchCheck,
  RefreshCw,
} from 'lucide-react';
import type { ActiveRoute, AppState, BookData, LessonData, SentenceObj } from '../types';
import { collectLessonSentences, hasRichAnalysis } from '../lib/analyzer';
import { articleSoftBgClass, formatPluralDisplay, speakGerman } from '../lib/audio';
import heroImg from '../assets/images/berlin_study_hero_1797685575492.jpg';

interface OverviewViewProps {
  state: AppState;
  book: BookData | null;
  lesson: LessonData | null;
  onNavigate: (route: ActiveRoute, options?: { readingTab?: string; flashMode?: string }) => void;
  onOpenLibrary: () => void;
  onAnalyze?: (sentence: SentenceObj, sourceLabel?: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  state,
  book,
  lesson,
  onNavigate,
  onOpenLibrary,
  onAnalyze,
}) => {
  const [spotlightIdx, setSpotlightIdx] = useState(0);

  const spotlightPool = useMemo(() => {
    const words = lesson?.words || [];
    const withEx = words.filter((w) => w.ex);
    return withEx.length > 0 ? withEx : words;
  }, [lesson]);

  if (!book || !lesson) {
    return (
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-12 text-center space-y-4">
        <p className="text-[17px] font-bold text-slate-900 dark:text-slate-100">
          هنوز درسی بارگذاری نشده است.
        </p>
        <p className="text-[14px] text-slate-500 dark:text-slate-400">
          یک فایل JSON کتاب وارد کنید یا کتابخانه را باز کنید.
        </p>
        <button
          type="button"
          onClick={onOpenLibrary}
          className="px-5 py-2.5 rounded-xl text-[13.5px] font-semibold bg-indigo-600 text-white hover:bg-indigo-500 transition-colors"
        >
          باز کردن کتابخانه
        </button>
      </div>
    );
  }

  const now = Date.now();
  const words = lesson.words || [];
  const dueCount = words.filter((w) => !w.srs?.nextReview || w.srs.nextReview <= now).length;
  const masteredCount = words.filter((w) => w.status === 'mastered').length;
  const masteryPct = words.length ? Math.round((masteredCount / words.length) * 100) : 0;

  const derCount = words.filter((w) => w.art?.toLowerCase() === 'der').length;
  const dieCount = words.filter((w) => w.art?.toLowerCase() === 'die').length;
  const dasCount = words.filter((w) => w.art?.toLowerCase() === 'das').length;
  const otherCount = Math.max(0, words.length - derCount - dieCount - dasCount);
  const totalSafe = Math.max(1, words.length);

  const grammarList = lesson.grammar || [];
  const grammarStudied = grammarList.filter((g) => state.grammarSeen[`${book.id}:${lesson.id}:${g.id}`]).length;
  const verbsCount = lesson.verbs?.length || 0;
  const storiesCount = lesson.stories?.length || 0;
  const dialoguesCount = lesson.dialogues?.length || 0;
  const chatsCount = lesson.chats?.length || 0;
  const lettersCount = lesson.letters?.length || 0;
  const totalReading = storiesCount + dialoguesCount + chatsCount + lettersCount;
  const exercisesCount = (lesson.exercises?.length || 0) + (lesson.quiz?.questions?.length || 0);

  const allLessonSentences = collectLessonSentences(lesson);
  const analyzedSentences = allLessonSentences.filter((s) => hasRichAnalysis(s)).length;

  const recentQuizzes = (state.quizHistory || []).filter(
    (q) => q.bookId === book.id && q.lessonId === lesson.id
  );
  const lastQuiz = recentQuizzes[0];

  const spotlight = spotlightPool[spotlightIdx % Math.max(1, spotlightPool.length)] || null;

  // SVG mastery ring math
  const ringR = 40;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC - (masteryPct / 100) * ringC;

  return (
    <div className="space-y-6">
      {/* Hero Banner with bespoke Berlin twilight illustration */}
      <section className="relative overflow-hidden rounded-3xl border border-indigo-500/20 dark:border-indigo-400/20 bg-[#10162d] text-white min-h-[250px] flex flex-col justify-between">
        <img
          src={heroImg}
          alt=""
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-[#0b1024]/95 via-[#0f1632]/82 to-[#0b1024]/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b1024]/85 via-transparent to-transparent" />

        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-[12.5px] font-medium text-indigo-200/90">
              {book.name} · سطح {book.level} · {analyzedSentences} جمله تحلیل‌شده
            </p>
            <h1 className="font-de text-[26px] sm:text-[34px] font-extrabold tracking-tight leading-tight text-white">
              {lesson.title}
            </h1>
            <p className="text-[14px] text-slate-200/90 leading-relaxed max-w-xl">
              همه‌ی لغات، صرف افعال، نکات گرامر، داستان‌ها و چت‌های واقعی این درس همراه با ترجمه و تحلیل کلمه‌به‌کلمه آماده یادگیری است.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('flashcards', { flashMode: 'due' })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-[14px] font-bold bg-indigo-500 hover:bg-indigo-400 text-white shadow-lg shadow-indigo-950/50 transition-all cursor-pointer whitespace-nowrap"
              >
                <Layers className="w-4.5 h-4.5" />
                شروع مرور SRS
                <span className="font-mono-num text-[12px] bg-white/20 px-2 py-0.5 rounded-lg">
                  {dueCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reading', { readingTab: 'chat' })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-[14px] font-semibold bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-white transition-all cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-4.5 h-4.5" />
                خواندن چت‌ها و داستان‌ها
              </button>
            </div>
          </div>

          {/* Circular Mastery Ring */}
          <div className="flex items-center gap-4 bg-slate-950/45 backdrop-blur-md border border-white/12 rounded-2xl px-5 py-4 self-start lg:self-center shrink-0">
            <div className="relative w-24 h-24 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r={ringR}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={ringR}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringC}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-num text-[21px] font-extrabold text-white">
                  {masteryPct}%
                </span>
                <span className="text-[10px] text-emerald-300/90 font-medium">تسلط</span>
              </div>
            </div>
            <div className="space-y-1 text-right">
              <p className="text-[13px] font-bold text-white tabular-nums">
                {masteredCount} از {words.length} لغت
              </p>
              <p className="text-[12px] text-slate-300 tabular-nums">
                {grammarStudied} / {grammarList.length} گرامر
              </p>
              <p className="text-[12px] text-emerald-300/90 tabular-nums">
                هدف روزانه: {state.settings?.dailyGoal ?? 20} کارت
              </p>
              <p className="text-[12px] text-slate-300 tabular-nums">
                {lastQuiz ? `آخرین آزمون: ${lastQuiz.pct}%` : `${exercisesCount} تمرین آماده`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Row: Article DNA + Word Spotlight */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Article Breakdown DNA Card */}
        <div className="lg:col-span-5 rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                ترکیب لغات درس
              </h2>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                تفکیک جنسیت و نوع {words.length} واژه
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('words')}
              className="text-[12.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
            >
              همه لغات
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Stacked visual bar */}
          <div className="h-3.5 rounded-full overflow-hidden flex gap-0.5 bg-slate-100 dark:bg-slate-800/80">
            {derCount > 0 && (
              <div
                className="bg-sky-500 h-full transition-all"
                style={{ width: `${(derCount / totalSafe) * 100}%` }}
                title={`der: ${derCount}`}
              />
            )}
            {dieCount > 0 && (
              <div
                className="bg-rose-500 h-full transition-all"
                style={{ width: `${(dieCount / totalSafe) * 100}%` }}
                title={`die: ${dieCount}`}
              />
            )}
            {dasCount > 0 && (
              <div
                className="bg-emerald-500 h-full transition-all"
                style={{ width: `${(dasCount / totalSafe) * 100}%` }}
                title={`das: ${dasCount}`}
              />
            )}
            {otherCount > 0 && (
              <div
                className="bg-indigo-400 h-full transition-all"
                style={{ width: `${(otherCount / totalSafe) * 100}%` }}
                title={`سایر: ${otherCount}`}
              />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: 'der', sub: 'مذکر', count: derCount, color: 'text-sky-600 dark:text-sky-400', dot: 'bg-sky-500' },
              { label: 'die', sub: 'مونث', count: dieCount, color: 'text-rose-600 dark:text-rose-400', dot: 'bg-rose-500' },
              { label: 'das', sub: 'خنثی', count: dasCount, color: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
              { label: 'سایر', sub: 'بدون آرتیکل', count: otherCount, color: 'text-indigo-600 dark:text-indigo-400', dot: 'bg-indigo-400' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-slate-50 dark:bg-[#0d1224] border border-slate-200/70 dark:border-slate-800/80 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className={`font-de text-[12.5px] font-bold ${item.color}`}>{item.label}</span>
                  <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                </div>
                <p className="font-mono-num text-[20px] font-extrabold text-slate-900 dark:text-white mt-1.5">
                  {item.count}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Word Spotlight Card */}
        {spotlight && (
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-gradient-to-br from-white via-indigo-50/40 to-white dark:from-[#161e38] dark:via-[#131a30] dark:to-[#11172b] p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4.5 h-4.5 text-amber-500" />
                <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white">
                  پیشنهاد مرور سریع
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSpotlightIdx((i) => i + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                لغت بعدی
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5" dir="ltr">
                <div className="flex items-center gap-2.5 flex-wrap">
                  {spotlight.art && spotlight.art !== '–' && (
                    <span className={`font-de text-[15px] font-bold px-2.5 py-0.5 rounded-lg ${articleSoftBgClass(spotlight.art)}`}>
                      {spotlight.art}
                    </span>
                  )}
                  <span className="font-de text-[28px] sm:text-[32px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {spotlight.de}
                  </span>
                  {(state.settings?.showPlural ?? true) && (() => {
                    const pluralText = formatPluralDisplay(spotlight.plural);
                    if (!pluralText) return null;
                    return (
                      <span dir="rtl" className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[12.5px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                        <span className="text-[11px] opacity-80">جمع:</span>
                        <span dir="ltr" className="font-de font-bold">{pluralText}</span>
                      </span>
                    );
                  })()}
                </div>
                <p dir="rtl" className="text-[19px] font-bold text-indigo-700 dark:text-indigo-300 text-right">
                  {spotlight.fa}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  speakGerman(
                    spotlight.speak ||
                      (spotlight.art && spotlight.art !== '–'
                        ? `${spotlight.art} ${spotlight.de}`
                        : spotlight.de),
                    spotlight.audioUrl
                  )
                }
                className="w-12 h-12 rounded-2xl flex items-center justify-center bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-900/30 transition-all cursor-pointer shrink-0"
                aria-label="تلفظ"
              >
                <Volume2 className="w-5.5 h-5.5" />
              </button>
            </div>

            {spotlight.ex && (
              <div className="rounded-2xl bg-slate-100/80 dark:bg-[#0d1224]/85 border border-slate-200/80 dark:border-slate-800/80 p-4 space-y-2">
                <p dir="ltr" className="font-de text-[15px] font-medium text-slate-900 dark:text-slate-100 text-left">
                  {spotlight.ex}
                </p>
                {spotlight.exMean && (
                  <p className="text-[13.5px] text-slate-600 dark:text-slate-300">
                    {spotlight.exMean}
                  </p>
                )}
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => speakGerman(spotlight.ex!, spotlight.exAudio)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-500"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    شنیدن جمله
                  </button>
                  {onAnalyze && (
                    <button
                      type="button"
                      onClick={() =>
                        onAnalyze(
                          {
                            id: `${spotlight.id}-ex`,
                            de: spotlight.ex!,
                            fa: spotlight.exMean || '',
                            audio: spotlight.exAudio,
                            ...(spotlight.exAnalysis || {}),
                          },
                          `مثال ${spotlight.de}`
                        )
                      }
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      <SearchCheck className="w-3.5 h-3.5" />
                      تحلیل کلمه‌به‌کلمه
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Rich Module Bento Grid */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-slate-900 dark:text-white">
            بخش‌های آموزشی درس
          </h2>
          <span className="text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums">
            {totalReading} متن · {grammarList.length} گرامر · {verbsCount} فعل
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: 'داستان‌ها',
              count: storiesCount,
              unit: 'داستان',
              desc: 'متون روایی سطح‌بندی‌شده با تحلیل کامل هر جمله',
              icon: FileText,
              tint: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/20',
              action: () => onNavigate('reading', { readingTab: 'story' }),
            },
            {
              title: 'چت‌های روزمره',
              count: chatsCount,
              unit: 'چت واقعی',
              desc: 'مکالمات طبیعی واتساپی آلمانی با تحلیل واژه‌به‌واژه',
              icon: MessageSquare,
              tint: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
              action: () => onNavigate('reading', { readingTab: 'chat' }),
            },
            {
              title: 'دیالوگ‌ها و نامه‌ها',
              count: dialoguesCount + lettersCount,
              unit: 'متن',
              desc: `${dialoguesCount} دیالوگ روزمره · ${lettersCount} نامه رسمی و غیررسمی`,
              icon: Mail,
              tint: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/20',
              action: () => onNavigate('reading', { readingTab: 'dialogue' }),
            },
            {
              title: 'گرامر و قواعد',
              count: grammarList.length,
              unit: 'درس',
              desc: 'توضیح روان فارسی، قواعد کلیدی و اشتباهات رایج',
              icon: GraduationCap,
              tint: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
              action: () => onNavigate('grammar'),
            },
            {
              title: 'استودیوی افعال',
              count: verbsCount,
              unit: 'فعل',
              desc: 'جدول صرف حال، گذشته، پرفکت و تلفظ تک‌تک صیغه‌ها',
              icon: Languages,
              tint: 'bg-violet-500/12 text-violet-600 dark:text-violet-400 border-violet-500/20',
              action: () => onNavigate('verbs'),
            },
            {
              title: 'آزمون و تمرین',
              count: exercisesCount,
              unit: 'سؤال',
              desc: '۵ حالت آزمون: رسمی، گرامر، آرتیکل، صرف و لغت',
              icon: ClipboardCheck,
              tint: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/20',
              action: () => onNavigate('quiz'),
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={card.action}
                className="card-lift rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] hover:border-indigo-400/50 dark:hover:border-indigo-400/40 p-5 text-right flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${card.tint}`}>
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="text-left">
                    <span className="font-mono-num text-[24px] font-extrabold text-slate-900 dark:text-white leading-none">
                      {card.count}
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {card.unit}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-[16px] font-bold text-slate-900 dark:text-white">
                    {card.title}
                  </h3>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Lesson Switch Preview */}
      {book.lessons.length > 1 && (
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#131a30] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-500" />
              درس‌های کتاب {book.name}
            </h2>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="text-[12.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              تغییر درس
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {book.lessons.map((l) => {
              const isCurrent = l.id === lesson.id;
              return (
                <div
                  key={l.id}
                  className={`rounded-2xl border px-4 py-3 ${
                    isCurrent
                      ? 'border-indigo-500/50 bg-indigo-500/8 dark:bg-indigo-500/12'
                      : 'border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#0d1224]'
                  }`}
                >
                  <p className="font-de text-[13.5px] font-bold text-slate-900 dark:text-white truncate">
                    {l.title}
                  </p>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    {l.words?.length || 0} لغت · {(l.stories?.length || 0) + (l.chats?.length || 0) + (l.dialogues?.length || 0) + (l.letters?.length || 0)} متن · {l.verbs?.length || 0} فعل
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
