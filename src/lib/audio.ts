import type { SentenceObj, WordItem } from '../types';

let currentAudio: HTMLAudioElement | null = null;
let speakSessionId = 0;
let preferredGermanVoiceName = '';

export function setPreferredGermanVoice(name: string): void {
  preferredGermanVoiceName = (name || '').trim();
}

export function getGermanVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  return voices.filter((v) => v.lang.toLowerCase().startsWith('de'));
}

function pickVoice(langPrefix: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const prefix = langPrefix.toLowerCase();
  if (prefix === 'de-de') {
    if (preferredGermanVoiceName) {
      const chosen = voices.find((v) => v.name === preferredGermanVoiceName);
      if (chosen) return chosen;
    }
    const preferred = voices.find(
      (v) =>
        v.lang.toLowerCase().startsWith('de') &&
        /google|katja|conrad|anna|markus|helena|stefan|natural|neural/i.test(v.name)
    );
    if (preferred) return preferred;
  }
  const exact = voices.find((v) => v.lang.toLowerCase() === prefix);
  if (exact) return exact;
  return voices.find((v) => v.lang.toLowerCase().startsWith(prefix.slice(0, 2))) || null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  // Warm up voices list in Chrome/Safari
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.getVoices();
    };
  } catch {
    // ignore
  }
}

export function stopSpeaking(): void {
  speakSessionId += 1;
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.src = '';
    } catch {
      // ignore
    }
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function speakGerman(text: string, audioUrl?: string, rate = 0.92): void {
  void speakGermanAsync(text, audioUrl, rate);
}

export function speakGermanAsync(text: string, audioUrl?: string, rate = 0.92): Promise<void> {
  const clean = String(text || '').trim();
  stopSpeaking();
  const session = speakSessionId;

  if (!clean && !audioUrl) return Promise.resolve();

  const runTts = (): Promise<void> =>
    new Promise((resolve) => {
      if (session !== speakSessionId) return resolve();
      if (!clean || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return resolve();
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safety);
        resolve();
      };
      // Safety fallback in case a mobile browser skips onend
      const estMs = Math.max(2500, Math.min(20000, clean.length * 140));
      const safety = setTimeout(done, estMs);

      try {
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = 'de-DE';
        utter.rate = rate;
        const voice = pickVoice('de-DE');
        if (voice) utter.voice = voice;
        utter.onend = done;
        utter.onerror = done;
        window.speechSynthesis.speak(utter);
      } catch {
        done();
      }
    });

  if (audioUrl && audioUrl.trim()) {
    return new Promise((resolve) => {
      if (session !== speakSessionId) return resolve();
      try {
        const audio = new Audio(audioUrl.trim());
        currentAudio = audio;
        audio.playbackRate = Math.max(0.5, Math.min(2, rate));
        audio.onended = () => {
          if (currentAudio === audio) currentAudio = null;
          resolve();
        };
        audio.onerror = () => {
          if (currentAudio === audio) currentAudio = null;
          if (session === speakSessionId) {
            runTts().then(resolve);
          } else {
            resolve();
          }
        };
        audio.play().catch(() => {
          if (currentAudio === audio) currentAudio = null;
          if (session === speakSessionId) {
            runTts().then(resolve);
          } else {
            resolve();
          }
        });
      } catch {
        runTts().then(resolve);
      }
    });
  }

  return runTts();
}

export function speakPersianAsync(text: string, rate = 0.98): Promise<void> {
  const clean = String(text || '').trim();
  if (!clean || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve();
  }
  const faVoice = pickVoice('fa-IR');
  // Avoid robotic English reading of Persian script when no Persian voice exists
  if (!faVoice) return Promise.resolve();

  const session = speakSessionId;
  return new Promise((resolve) => {
    if (session !== speakSessionId) return resolve();
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      clearTimeout(safety);
      resolve();
    };
    const safety = setTimeout(done, Math.max(2000, Math.min(12000, clean.length * 130)));
    try {
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = faVoice.lang || 'fa-IR';
      utter.voice = faVoice;
      utter.rate = rate;
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
    } catch {
      done();
    }
  });
}

export function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface WordExampleEntry {
  sentence: SentenceObj;
  label: string;
}

const CONTEXT_TYPE_FA: Record<string, string> = {
  time: 'زمانی',
  place: 'مکانی',
  everyday: 'روزمره',
  formal: 'رسمی',
  informal: 'دوستانه',
  question: 'پرسشی',
  direction: 'مسیریابی',
  travel: 'سفر',
  work: 'کاری',
  shopping: 'خرید',
  health: 'سلامت',
  food: 'غذا',
  home: 'خانه',
};

/** Returns ALL deduplicated examples attached to a WordItem (ex, extraExamples, contextExamples). */
export function getWordExamples(word: WordItem): WordExampleEntry[] {
  const out: WordExampleEntry[] = [];
  const seen = new Set<string>();
  const push = (sent: SentenceObj, label: string) => {
    const key = String(sent.de || '').trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({ sentence: sent, label });
  };

  if (word.ex && word.ex.trim()) {
    push(
      {
        id: `${word.id}-ex`,
        de: word.ex,
        fa: word.exMean || '',
        audio: word.exAudio,
        ...(word.exAnalysis || {}),
      },
      'مثال اصلی'
    );
  }

  (word.extraExamples || []).forEach((ex, i) => {
    if (ex?.de) {
      push(
        {
          ...ex,
          id: ex.id || `${word.id}-extra-${i}`,
        },
        `تکمیلی ${i + 1}`
      );
    }
  });

  (word.contextExamples || []).forEach((ex, i) => {
    if (ex?.de) {
      const faType = ex.type ? CONTEXT_TYPE_FA[ex.type.toLowerCase()] || ex.type : '';
      push(
        {
          ...ex,
          id: ex.id || `${word.id}-ctx-${i}`,
        },
        faType ? `بافت: ${faType}` : `کاربردی ${i + 1}`
      );
    }
  });

  return out;
}

export function articleColorClass(art?: string): string {
  const a = String(art || '').trim().toLowerCase();
  if (a === 'der') return 'text-sky-600 dark:text-sky-400';
  if (a === 'die') return 'text-rose-600 dark:text-rose-400';
  if (a === 'das') return 'text-emerald-600 dark:text-emerald-400';
  return 'text-slate-600 dark:text-slate-400';
}

export function articleSoftBgClass(art?: string): string {
  const a = String(art || '').trim().toLowerCase();
  if (a === 'der') return 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300';
  if (a === 'die') return 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300';
  if (a === 'das') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300';
  return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300';
}

export function isNounArticle(art?: string): boolean {
  const a = String(art || '').trim().toLowerCase();
  return a === 'der' || a === 'die' || a === 'das';
}

export function formatPluralDisplay(plural?: string): string | null {
  const p = String(plural || '').trim();
  if (!p || p === '–' || p === '-') return null;
  if (/^(die|der|das)\s+/i.test(p)) return p;
  return `die ${p}`;
}

export function inferWbwType(item: { type?: string; role?: string }): string {
  if (item.type) return item.type;
  const role = String(item.role || '').toLowerCase();
  if (/hilfsverb|modalverb|partizip|verb|فعل/.test(role)) return 'verb';
  if (/präfix|prefix|پیشوند/.test(role)) return 'prefix';
  if (/possessivartikel|artikel|حرف تعریف/.test(role)) return 'article';
  if (/pronomen|ضمیر/.test(role)) return 'pronoun';
  if (/präposition|preposition|حرف اضافه/.test(role)) return 'prep';
  if (/konjunktion|conjunction|حرف ربط/.test(role)) return 'conj';
  if (/adjektiv|adverb|صفت|قید/.test(role)) return 'adj';
  if (/nomen|substantiv|subjekt|objekt|اسم|فاعل|مفعول/.test(role)) return 'noun';
  return 'other';
}

export function wbwCardAccent(type: string): string {
  switch (type) {
    case 'verb':
      return 'bg-indigo-50/70 border-indigo-200/80 dark:bg-indigo-500/10 dark:border-indigo-400/25';
    case 'noun':
      return 'bg-sky-50/70 border-sky-200/80 dark:bg-sky-500/10 dark:border-sky-400/25';
    case 'prep':
      return 'bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-400/25';
    case 'pronoun':
      return 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-400/25';
    case 'article':
      return 'bg-slate-50 border-slate-200 dark:bg-slate-800/70 dark:border-slate-700';
    case 'prefix':
      return 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-400/25';
    case 'conj':
      return 'bg-teal-50/70 border-teal-200/80 dark:bg-teal-500/10 dark:border-teal-400/25';
    case 'adj':
      return 'bg-violet-50/70 border-violet-200/80 dark:bg-violet-500/10 dark:border-violet-400/25';
    default:
      return 'bg-white border-slate-200 dark:bg-[#131a30] dark:border-slate-800';
  }
}

export function uid(): string {
  return 'id-' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}
