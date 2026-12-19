import type { BookData, GrammarItem, LessonData, RichSentenceAnalysis, SentenceObj, WordByWordItem, WordItem } from '../types';

export function normDe(s?: string): string {
  return String(s || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function cleanToken(raw: string): string {
  return String(raw || '')
    .replace(/^[.,!?;:()"'«»„“”–—\-]+|[.,!?;:()"'«»„“”–—\-]+$/g, '')
    .trim();
}

export function hasRichAnalysis(sent?: RichSentenceAnalysis | null): boolean {
  if (!sent) return false;
  return (
    (Array.isArray(sent.wordByWord) && sent.wordByWord.length > 0) ||
    Boolean(sent.structure) ||
    (Array.isArray(sent.grammarPoints) && sent.grammarPoints.length > 0)
  );
}

export function collectLessonSentences(lesson?: LessonData | null): SentenceObj[] {
  if (!lesson) return [];
  const all: SentenceObj[] = [];
  for (const s of lesson.stories || []) for (const x of s.sentences || []) if (x?.de) all.push(x);
  for (const d of lesson.dialogues || []) for (const x of d.lines || []) if (x?.de) all.push(x);
  for (const c of lesson.chats || []) for (const x of c.lines || []) if (x?.de) all.push(x);
  for (const lt of lesson.letters || []) for (const x of lt.sentences || []) if (x?.de) all.push(x);
  for (const g of lesson.grammar || []) for (const x of g.examples || []) if (x?.de) all.push(x);
  for (const v of lesson.verbs || []) for (const x of v.examples || []) if (x?.de) all.push(x);
  for (const w of lesson.words || []) {
    if (w.ex && w.exAnalysis) {
      all.push({
        id: w.id + '-ex',
        de: w.ex,
        fa: w.exMean || '',
        audio: w.exAudio || '',
        ...w.exAnalysis,
      });
    }
    for (const x of w.extraExamples || []) if (x?.de) all.push(x);
    for (const x of w.contextExamples || []) if (x?.de) all.push(x);
  }
  return all;
}

export function findGrammarHit(
  gid: string,
  book: BookData | null,
  preferredLesson?: LessonData | null
): { grammar: GrammarItem; lesson: LessonData } | null {
  if (!gid) return null;
  if (preferredLesson) {
    const hit = (preferredLesson.grammar || []).find((g) => g.id === gid);
    if (hit) return { grammar: hit, lesson: preferredLesson };
  }
  if (book) {
    for (const l of book.lessons || []) {
      const hit = (l.grammar || []).find((g) => g.id === gid);
      if (hit) return { grammar: hit, lesson: l };
    }
  }
  return null;
}

export function findWordAnywhere(
  token: string,
  book: BookData | null,
  preferredLesson?: LessonData | null
): { word: WordItem; lesson: LessonData } | null {
  const cd = cleanToken(token).toLowerCase();
  if (!cd) return null;
  const lessons: LessonData[] = [];
  if (preferredLesson) lessons.push(preferredLesson);
  if (book) {
    for (const l of book.lessons || []) {
      if (!lessons.some((x) => x.id === l.id)) lessons.push(l);
    }
  }
  for (const l of lessons) {
    const hit = (l.words || []).find(
      (w) =>
        w.de.toLowerCase() === cd ||
        (w.plural && w.plural !== '–' && w.plural.toLowerCase() === cd) ||
        (w.forms &&
          Object.values(w.forms).some(
            (fv) => typeof fv === 'string' && fv.toLowerCase().split(/[\s/]+/).includes(cd)
          ))
    );
    if (hit) return { word: hit, lesson: l };
  }
  return null;
}

const AUTO_LEX: Record<string, { role: string; fa: string }> = {
  ich: { role: 'Personalpronomen (Nom)', fa: 'من' },
  du: { role: 'Personalpronomen (Nom)', fa: 'تو' },
  er: { role: 'Personalpronomen (Nom)', fa: 'او (مذکر)' },
  es: { role: 'Personalpronomen (Nom)', fa: 'آن / او' },
  wir: { role: 'Personalpronomen (Nom)', fa: 'ما' },
  ihr: { role: 'Personalpronomen (Nom)', fa: 'شما (جمع)' },
  mich: { role: 'Pronomen (Akk)', fa: 'مرا / خودم را' },
  dich: { role: 'Pronomen (Akk)', fa: 'تو را' },
  sich: { role: 'Reflexivpronomen', fa: 'خودش' },
  uns: { role: 'Pronomen (Akk/Dat)', fa: 'ما را / به ما' },
  mir: { role: 'Pronomen (Dat)', fa: 'به من' },
  dir: { role: 'Pronomen (Dat)', fa: 'به تو' },
  ihm: { role: 'Pronomen (Dat)', fa: 'به او' },
  ihnen: { role: 'Pronomen (Dat)', fa: 'به آن‌ها / شما' },
  der: { role: 'Artikel', fa: 'ـ' },
  die: { role: 'Artikel', fa: 'ـ' },
  das: { role: 'Artikel / Pronomen', fa: 'این / ـ' },
  den: { role: 'Artikel (Akk mask / Dat Pl)', fa: 'ـ' },
  dem: { role: 'Artikel (Dativ)', fa: 'ـ' },
  ein: { role: 'Unbest. Artikel', fa: 'یک' },
  eine: { role: 'Unbest. Artikel', fa: 'یک' },
  einen: { role: 'Unbest. Artikel (Akk)', fa: 'یک' },
  einem: { role: 'Unbest. Artikel (Dat)', fa: 'یک' },
  einer: { role: 'Unbest. Artikel (Dat fem)', fa: 'یک' },
  kein: { role: 'Negationsartikel', fa: 'هیچ ... نه' },
  keine: { role: 'Negationsartikel', fa: 'هیچ ... نه' },
  mein: { role: 'Possessivartikel', fa: 'مال من' },
  meine: { role: 'Possessivartikel', fa: 'مال من' },
  meinen: { role: 'Possessivartikel (Akk)', fa: 'مال من' },
  meinem: { role: 'Possessivartikel (Dat)', fa: 'مال من' },
  meiner: { role: 'Possessivartikel (Dat fem)', fa: 'مال من' },
  dein: { role: 'Possessivartikel', fa: 'مال تو' },
  deine: { role: 'Possessivartikel', fa: 'مال تو' },
  ab: { role: 'Präposition (Dat)', fa: 'از (به بعد)' },
  aus: { role: 'Präposition (Dat)', fa: 'از' },
  außer: { role: 'Präposition (Dat)', fa: 'به‌جز' },
  bei: { role: 'Präposition (Dat)', fa: 'پیشِ / نزدِ' },
  beim: { role: 'Präp + Artikel (bei+dem)', fa: 'پیشِ / در' },
  mit: { role: 'Präposition (Dat)', fa: 'با' },
  nach: { role: 'Präposition (Dat)', fa: 'بعد از / به' },
  seit: { role: 'Präposition (Dat)', fa: 'از ... (تاکنون)' },
  von: { role: 'Präposition (Dat)', fa: 'از' },
  vom: { role: 'Präp + Artikel (von+dem)', fa: 'ازِ' },
  zu: { role: 'Präposition (Dat)', fa: 'به' },
  zum: { role: 'Präp + Artikel (zu+dem)', fa: 'به' },
  zur: { role: 'Präp + Artikel (zu+der)', fa: 'به' },
  bis: { role: 'Präposition (Akk)', fa: 'تا' },
  durch: { role: 'Präposition (Akk)', fa: 'از میانِ' },
  für: { role: 'Präposition (Akk)', fa: 'برایِ' },
  gegen: { role: 'Präposition (Akk)', fa: 'به سمت / علیه' },
  ohne: { role: 'Präposition (Akk)', fa: 'بدونِ' },
  um: { role: 'Präposition (Akk)', fa: 'دورِ / ساعت' },
  an: { role: 'Wechselpräposition', fa: 'کنارِ / به' },
  am: { role: 'Präp + Artikel (an+dem)', fa: 'کنارِ / در' },
  ins: { role: 'Präp + Artikel (in+das)', fa: 'به' },
  im: { role: 'Präp + Artikel (in+dem)', fa: 'در' },
  in: { role: 'Wechselpräposition', fa: 'در / به' },
  auf: { role: 'Wechselpräposition', fa: 'رویِ' },
  aufs: { role: 'Präp + Artikel (auf+das)', fa: 'به رویِ' },
  hinter: { role: 'Wechselpräposition', fa: 'پشتِ' },
  neben: { role: 'Wechselpräposition', fa: 'کنارِ' },
  über: { role: 'Wechselpräposition', fa: 'بالایِ' },
  unter: { role: 'Wechselpräposition', fa: 'زیرِ' },
  vor: { role: 'Wechselpräposition', fa: 'جلویِ' },
  zwischen: { role: 'Wechselpräposition', fa: 'بینِ' },
  und: { role: 'Konjunktion', fa: 'و' },
  oder: { role: 'Konjunktion', fa: 'یا' },
  aber: { role: 'Konjunktion', fa: 'اما / ولی' },
  dass: { role: 'Konjunktion', fa: 'که' },
  weil: { role: 'Konjunktion', fa: 'چون' },
  wenn: { role: 'Konjunktion', fa: 'وقتی / اگر' },
  nicht: { role: 'Negationspartikel', fa: 'نه / نمی‌...' },
  ja: { role: 'Antwortpartikel', fa: 'بله' },
  nein: { role: 'Antwortpartikel', fa: 'نه' },
  wo: { role: 'Fragewort', fa: 'کجا' },
  wie: { role: 'Fragewort', fa: 'چطور' },
  was: { role: 'Fragewort', fa: 'چه / چی' },
  wann: { role: 'Fragewort', fa: 'کی' },
  hier: { role: 'Adverb (Ort)', fa: 'اینجا' },
  da: { role: 'Adverb (Ort)', fa: 'آنجا' },
  heute: { role: 'Adverb (Zeit)', fa: 'امروز' },
  bin: { role: 'Verb (sein)', fa: 'هستم' },
  bist: { role: 'Verb (sein)', fa: 'هستی' },
  ist: { role: 'Verb (sein)', fa: 'است' },
  sind: { role: 'Verb (sein)', fa: 'هستیم / هستند' },
  habe: { role: 'Verb (haben)', fa: 'دارم' },
  hast: { role: 'Verb (haben)', fa: 'داری' },
  hat: { role: 'Verb (haben)', fa: 'دارد' },
  haben: { role: 'Verb (haben)', fa: 'داشتن / داریم' },
};

export function resolveSentenceAnalysis(
  sentenceDe: string,
  provided: SentenceObj | null,
  book: BookData | null,
  lesson: LessonData | null
): { analysis: RichSentenceAnalysis; isCurated: boolean; ownerLesson: LessonData | null } {
  if (provided && hasRichAnalysis(provided)) {
    return {
      analysis: {
        wordByWord: provided.wordByWord || [],
        structure: provided.structure || null,
        grammarPoints: provided.grammarPoints || [],
        grammarLevel: provided.grammarLevel || null,
        lessonIntroduced: provided.lessonIntroduced || null,
      },
      isCurated: true,
      ownerLesson: lesson,
    };
  }

  const target = normDe(sentenceDe);
  const lessonsToSearch: LessonData[] = [];
  if (lesson) lessonsToSearch.push(lesson);
  if (book) {
    for (const l of book.lessons || []) {
      if (!lessonsToSearch.some((x) => x.id === l.id)) lessonsToSearch.push(l);
    }
  }

  for (const l of lessonsToSearch) {
    const sents = collectLessonSentences(l);
    const hit = sents.find((s) => normDe(s.de) === target && hasRichAnalysis(s));
    if (hit) {
      return {
        analysis: {
          wordByWord: hit.wordByWord || [],
          structure: hit.structure || null,
          grammarPoints: hit.grammarPoints || [],
          grammarLevel: hit.grammarLevel || null,
          lessonIntroduced: hit.lessonIntroduced || null,
        },
        isCurated: true,
        ownerLesson: l,
      };
    }
  }

  // Fallback smart analyzer for custom/user-added sentences
  const bookLex = new Map<string, WordByWordItem>();
  for (const l of lessonsToSearch) {
    for (const s of collectLessonSentences(l)) {
      for (const wb of s.wordByWord || []) {
        const k = cleanToken(wb.word).toLowerCase();
        if (k && wb.fa && wb.fa !== '—' && !bookLex.has(k)) bookLex.set(k, wb);
      }
    }
  }

  const wordByWord: WordByWordItem[] = String(sentenceDe || '')
    .split(/\s+/)
    .map(cleanToken)
    .filter(Boolean)
    .map((tok) => {
      const cd = tok.toLowerCase();
      if (cd === 'sie') {
        return tok === 'Sie'
          ? { word: tok, role: 'Pronomen (Höflichkeitsform)', fa: 'شما (رسمی)' }
          : { word: tok, role: 'Personalpronomen', fa: 'او / آن‌ها' };
      }
      if (AUTO_LEX[cd]) return { word: tok, ...AUTO_LEX[cd] };
      const wHit = findWordAnywhere(tok, book, lesson);
      if (wHit) {
        return {
          word: tok,
          fa: wHit.word.fa,
          role: wHit.word.art && wHit.word.art !== '–' ? `Nomen (${wHit.word.art})` : 'Wort',
          article: wHit.word.art && wHit.word.art !== '–' ? wHit.word.art : null,
        };
      }
      if (bookLex.has(cd)) return { ...bookLex.get(cd)!, word: tok };
      return { word: tok, role: 'Wort', fa: '—' };
    });

  return {
    analysis: {
      wordByWord,
      structure: sentenceDe.trim().endsWith('?')
        ? 'Frage: Verb / Fragewort + Subjekt + ...'
        : 'Subjekt + Verb + Ergänzung',
      grammarPoints: [],
      grammarLevel: 'A1.2',
      lessonIntroduced: lesson?.title || null,
    },
    isCurated: false,
    ownerLesson: lesson,
  };
}
