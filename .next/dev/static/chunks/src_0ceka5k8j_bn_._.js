(()=>{"use strict";(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,"[project]/src/hooks/usePWAInstall.ts [app-client] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "usePWAInstall",
    ()=>usePWAInstall
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/compiled/react/index.js [app-client] (ecmascript)");
var _s = __turbopack_context__.k.signature();
'use client';
;
function usePWAInstall() {
    _s();
    const [deferredPrompt, setDeferredPrompt] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(null);
    const [isInstalled, setIsInstalled] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(false);
    const [isIOS, setIsIOS] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useState"])(false);
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$compiled$2f$react$2f$index$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["useEffect"])({
        "usePWAInstall.useEffect": ()=>{
            const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
            setIsInstalled(isStandalone);
            const ua = window.navigator.userAgent.toLowerCase();
            const isIOSDevice = /iphone|ipad|ipod/.test(ua) || ua.includes('macintosh') && 'ontouchend' in document;
            setIsIOS(isIOSDevice);
            const handleBeforeInstallPrompt = {
                "usePWAInstall.useEffect.handleBeforeInstallPrompt": (e)=>{
                    e.preventDefault();
                    setDeferredPrompt(e);
                }
            }["usePWAInstall.useEffect.handleBeforeInstallPrompt"];
            const handleAppInstalled = {
                "usePWAInstall.useEffect.handleAppInstalled": ()=>{
                    setIsInstalled(true);
                    setDeferredPrompt(null);
                }
            }["usePWAInstall.useEffect.handleAppInstalled"];
            window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            window.addEventListener('appinstalled', handleAppInstalled);
            return ({
                "usePWAInstall.useEffect": ()=>{
                    window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
                    window.removeEventListener('appinstalled', handleAppInstalled);
                }
            })["usePWAInstall.useEffect"];
        }
    }["usePWAInstall.useEffect"], []);
    const install = async ()=>{
        if (!deferredPrompt) return false;
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            setIsInstalled(true);
            setDeferredPrompt(null);
            return true;
        }
        return false;
    };
    return {
        isInstallable: Boolean(deferredPrompt),
        isInstalled,
        isIOS,
        install
    };
}
_s(usePWAInstall, "/2xM5emdwqq0JFEEIwkjF8/D/VE=");
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),"[project]/src/lib/analyzer.ts [app-client] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "cleanToken",
    ()=>cleanToken,
    "collectLessonSentences",
    ()=>collectLessonSentences,
    "findGrammarHit",
    ()=>findGrammarHit,
    "findWordAnywhere",
    ()=>findWordAnywhere,
    "hasRichAnalysis",
    ()=>hasRichAnalysis,
    "normDe",
    ()=>normDe,
    "resolveSentenceAnalysis",
    ()=>resolveSentenceAnalysis
]);
function normDe(s) {
    return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
}
function cleanToken(raw) {
    return String(raw || '').replace(/^[.,!?;:()"'«»„“”–—\-]+|[.,!?;:()"'«»„“”–—\-]+$/g, '').trim();
}
function hasRichAnalysis(sent) {
    if (!sent) return false;
    return Array.isArray(sent.wordByWord) && sent.wordByWord.length > 0 || Boolean(sent.structure) || Array.isArray(sent.grammarPoints) && sent.grammarPoints.length > 0;
}
function collectLessonSentences(lesson) {
    if (!lesson) return [];
    const all = [];
    for (const s of lesson.stories || [])for (const x of s.sentences || [])if (x?.de) all.push(x);
    for (const d of lesson.dialogues || [])for (const x of d.lines || [])if (x?.de) all.push(x);
    for (const c of lesson.chats || [])for (const x of c.lines || [])if (x?.de) all.push(x);
    for (const lt of lesson.letters || [])for (const x of lt.sentences || [])if (x?.de) all.push(x);
    for (const g of lesson.grammar || [])for (const x of g.examples || [])if (x?.de) all.push(x);
    for (const v of lesson.verbs || [])for (const x of v.examples || [])if (x?.de) all.push(x);
    for (const w of lesson.words || []){
        if (w.ex && w.exAnalysis) {
            all.push({
                id: w.id + '-ex',
                de: w.ex,
                fa: w.exMean || '',
                audio: w.exAudio || '',
                ...w.exAnalysis
            });
        }
        for (const x of w.extraExamples || [])if (x?.de) all.push(x);
        for (const x of w.contextExamples || [])if (x?.de) all.push(x);
    }
    return all;
}
function findGrammarHit(gid, book, preferredLesson) {
    if (!gid) return null;
    if (preferredLesson) {
        const hit = (preferredLesson.grammar || []).find((g)=>g.id === gid);
        if (hit) return {
            grammar: hit,
            lesson: preferredLesson
        };
    }
    if (book) {
        for (const l of book.lessons || []){
            const hit = (l.grammar || []).find((g)=>g.id === gid);
            if (hit) return {
                grammar: hit,
                lesson: l
            };
        }
    }
    return null;
}
function findWordAnywhere(token, book, preferredLesson) {
    const cd = cleanToken(token).toLowerCase();
    if (!cd) return null;
    const lessons = [];
    if (preferredLesson) lessons.push(preferredLesson);
    if (book) {
        for (const l of book.lessons || []){
            if (!lessons.some((x)=>x.id === l.id)) lessons.push(l);
        }
    }
    for (const l of lessons){
        const hit = (l.words || []).find((w)=>w.de.toLowerCase() === cd || w.plural && w.plural !== '–' && w.plural.toLowerCase() === cd || w.forms && Object.values(w.forms).some((fv)=>typeof fv === 'string' && fv.toLowerCase().split(/[\s/]+/).includes(cd)));
        if (hit) return {
            word: hit,
            lesson: l
        };
    }
    return null;
}
const AUTO_LEX = {
    ich: {
        role: 'Personalpronomen (Nom)',
        fa: 'من'
    },
    du: {
        role: 'Personalpronomen (Nom)',
        fa: 'تو'
    },
    er: {
        role: 'Personalpronomen (Nom)',
        fa: 'او (مذکر)'
    },
    es: {
        role: 'Personalpronomen (Nom)',
        fa: 'آن / او'
    },
    wir: {
        role: 'Personalpronomen (Nom)',
        fa: 'ما'
    },
    ihr: {
        role: 'Personalpronomen (Nom)',
        fa: 'شما (جمع)'
    },
    mich: {
        role: 'Pronomen (Akk)',
        fa: 'مرا / خودم را'
    },
    dich: {
        role: 'Pronomen (Akk)',
        fa: 'تو را'
    },
    sich: {
        role: 'Reflexivpronomen',
        fa: 'خودش'
    },
    uns: {
        role: 'Pronomen (Akk/Dat)',
        fa: 'ما را / به ما'
    },
    mir: {
        role: 'Pronomen (Dat)',
        fa: 'به من'
    },
    dir: {
        role: 'Pronomen (Dat)',
        fa: 'به تو'
    },
    ihm: {
        role: 'Pronomen (Dat)',
        fa: 'به او'
    },
    ihnen: {
        role: 'Pronomen (Dat)',
        fa: 'به آن‌ها / شما'
    },
    der: {
        role: 'Artikel',
        fa: 'ـ'
    },
    die: {
        role: 'Artikel',
        fa: 'ـ'
    },
    das: {
        role: 'Artikel / Pronomen',
        fa: 'این / ـ'
    },
    den: {
        role: 'Artikel (Akk mask / Dat Pl)',
        fa: 'ـ'
    },
    dem: {
        role: 'Artikel (Dativ)',
        fa: 'ـ'
    },
    ein: {
        role: 'Unbest. Artikel',
        fa: 'یک'
    },
    eine: {
        role: 'Unbest. Artikel',
        fa: 'یک'
    },
    einen: {
        role: 'Unbest. Artikel (Akk)',
        fa: 'یک'
    },
    einem: {
        role: 'Unbest. Artikel (Dat)',
        fa: 'یک'
    },
    einer: {
        role: 'Unbest. Artikel (Dat fem)',
        fa: 'یک'
    },
    kein: {
        role: 'Negationsartikel',
        fa: 'هیچ ... نه'
    },
    keine: {
        role: 'Negationsartikel',
        fa: 'هیچ ... نه'
    },
    mein: {
        role: 'Possessivartikel',
        fa: 'مال من'
    },
    meine: {
        role: 'Possessivartikel',
        fa: 'مال من'
    },
    meinen: {
        role: 'Possessivartikel (Akk)',
        fa: 'مال من'
    },
    meinem: {
        role: 'Possessivartikel (Dat)',
        fa: 'مال من'
    },
    meiner: {
        role: 'Possessivartikel (Dat fem)',
        fa: 'مال من'
    },
    dein: {
        role: 'Possessivartikel',
        fa: 'مال تو'
    },
    deine: {
        role: 'Possessivartikel',
        fa: 'مال تو'
    },
    ab: {
        role: 'Präposition (Dat)',
        fa: 'از (به بعد)'
    },
    aus: {
        role: 'Präposition (Dat)',
        fa: 'از'
    },
    außer: {
        role: 'Präposition (Dat)',
        fa: 'به‌جز'
    },
    bei: {
        role: 'Präposition (Dat)',
        fa: 'پیشِ / نزدِ'
    },
    beim: {
        role: 'Präp + Artikel (bei+dem)',
        fa: 'پیشِ / در'
    },
    mit: {
        role: 'Präposition (Dat)',
        fa: 'با'
    },
    nach: {
        role: 'Präposition (Dat)',
        fa: 'بعد از / به'
    },
    seit: {
        role: 'Präposition (Dat)',
        fa: 'از ... (تاکنون)'
    },
    von: {
        role: 'Präposition (Dat)',
        fa: 'از'
    },
    vom: {
        role: 'Präp + Artikel (von+dem)',
        fa: 'ازِ'
    },
    zu: {
        role: 'Präposition (Dat)',
        fa: 'به'
    },
    zum: {
        role: 'Präp + Artikel (zu+dem)',
        fa: 'به'
    },
    zur: {
        role: 'Präp + Artikel (zu+der)',
        fa: 'به'
    },
    bis: {
        role: 'Präposition (Akk)',
        fa: 'تا'
    },
    durch: {
        role: 'Präposition (Akk)',
        fa: 'از میانِ'
    },
    für: {
        role: 'Präposition (Akk)',
        fa: 'برایِ'
    },
    gegen: {
        role: 'Präposition (Akk)',
        fa: 'به سمت / علیه'
    },
    ohne: {
        role: 'Präposition (Akk)',
        fa: 'بدونِ'
    },
    um: {
        role: 'Präposition (Akk)',
        fa: 'دورِ / ساعت'
    },
    an: {
        role: 'Wechselpräposition',
        fa: 'کنارِ / به'
    },
    am: {
        role: 'Präp + Artikel (an+dem)',
        fa: 'کنارِ / در'
    },
    ins: {
        role: 'Präp + Artikel (in+das)',
        fa: 'به'
    },
    im: {
        role: 'Präp + Artikel (in+dem)',
        fa: 'در'
    },
    in: {
        role: 'Wechselpräposition',
        fa: 'در / به'
    },
    auf: {
        role: 'Wechselpräposition',
        fa: 'رویِ'
    },
    aufs: {
        role: 'Präp + Artikel (auf+das)',
        fa: 'به رویِ'
    },
    hinter: {
        role: 'Wechselpräposition',
        fa: 'پشتِ'
    },
    neben: {
        role: 'Wechselpräposition',
        fa: 'کنارِ'
    },
    über: {
        role: 'Wechselpräposition',
        fa: 'بالایِ'
    },
    unter: {
        role: 'Wechselpräposition',
        fa: 'زیرِ'
    },
    vor: {
        role: 'Wechselpräposition',
        fa: 'جلویِ'
    },
    zwischen: {
        role: 'Wechselpräposition',
        fa: 'بینِ'
    },
    und: {
        role: 'Konjunktion',
        fa: 'و'
    },
    oder: {
        role: 'Konjunktion',
        fa: 'یا'
    },
    aber: {
        role: 'Konjunktion',
        fa: 'اما / ولی'
    },
    dass: {
        role: 'Konjunktion',
        fa: 'که'
    },
    weil: {
        role: 'Konjunktion',
        fa: 'چون'
    },
    wenn: {
        role: 'Konjunktion',
        fa: 'وقتی / اگر'
    },
    nicht: {
        role: 'Negationspartikel',
        fa: 'نه / نمی‌...'
    },
    ja: {
        role: 'Antwortpartikel',
        fa: 'بله'
    },
    nein: {
        role: 'Antwortpartikel',
        fa: 'نه'
    },
    wo: {
        role: 'Fragewort',
        fa: 'کجا'
    },
    wie: {
        role: 'Fragewort',
        fa: 'چطور'
    },
    was: {
        role: 'Fragewort',
        fa: 'چه / چی'
    },
    wann: {
        role: 'Fragewort',
        fa: 'کی'
    },
    hier: {
        role: 'Adverb (Ort)',
        fa: 'اینجا'
    },
    da: {
        role: 'Adverb (Ort)',
        fa: 'آنجا'
    },
    heute: {
        role: 'Adverb (Zeit)',
        fa: 'امروز'
    },
    bin: {
        role: 'Verb (sein)',
        fa: 'هستم'
    },
    bist: {
        role: 'Verb (sein)',
        fa: 'هستی'
    },
    ist: {
        role: 'Verb (sein)',
        fa: 'است'
    },
    sind: {
        role: 'Verb (sein)',
        fa: 'هستیم / هستند'
    },
    habe: {
        role: 'Verb (haben)',
        fa: 'دارم'
    },
    hast: {
        role: 'Verb (haben)',
        fa: 'داری'
    },
    hat: {
        role: 'Verb (haben)',
        fa: 'دارد'
    },
    haben: {
        role: 'Verb (haben)',
        fa: 'داشتن / داریم'
    }
};
function resolveSentenceAnalysis(sentenceDe, provided, book, lesson) {
    if (provided && hasRichAnalysis(provided)) {
        return {
            analysis: {
                wordByWord: provided.wordByWord || [],
                structure: provided.structure || null,
                grammarPoints: provided.grammarPoints || [],
                grammarLevel: provided.grammarLevel || null,
                lessonIntroduced: provided.lessonIntroduced || null
            },
            isCurated: true,
            ownerLesson: lesson
        };
    }
    const target = normDe(sentenceDe);
    const lessonsToSearch = [];
    if (lesson) lessonsToSearch.push(lesson);
    if (book) {
        for (const l of book.lessons || []){
            if (!lessonsToSearch.some((x)=>x.id === l.id)) lessonsToSearch.push(l);
        }
    }
    for (const l of lessonsToSearch){
        const sents = collectLessonSentences(l);
        const hit = sents.find((s)=>normDe(s.de) === target && hasRichAnalysis(s));
        if (hit) {
            return {
                analysis: {
                    wordByWord: hit.wordByWord || [],
                    structure: hit.structure || null,
                    grammarPoints: hit.grammarPoints || [],
                    grammarLevel: hit.grammarLevel || null,
                    lessonIntroduced: hit.lessonIntroduced || null
                },
                isCurated: true,
                ownerLesson: l
            };
        }
    }
    // Fallback smart analyzer for custom/user-added sentences
    const bookLex = new Map();
    for (const l of lessonsToSearch){
        for (const s of collectLessonSentences(l)){
            for (const wb of s.wordByWord || []){
                const k = cleanToken(wb.word).toLowerCase();
                if (k && wb.fa && wb.fa !== '—' && !bookLex.has(k)) bookLex.set(k, wb);
            }
        }
    }
    const wordByWord = String(sentenceDe || '').split(/\s+/).map(cleanToken).filter(Boolean).map((tok)=>{
        const cd = tok.toLowerCase();
        if (cd === 'sie') {
            return tok === 'Sie' ? {
                word: tok,
                role: 'Pronomen (Höflichkeitsform)',
                fa: 'شما (رسمی)'
            } : {
                word: tok,
                role: 'Personalpronomen',
                fa: 'او / آن‌ها'
            };
        }
        if (AUTO_LEX[cd]) return {
            word: tok,
            ...AUTO_LEX[cd]
        };
        const wHit = findWordAnywhere(tok, book, lesson);
        if (wHit) {
            return {
                word: tok,
                fa: wHit.word.fa,
                role: wHit.word.art && wHit.word.art !== '–' ? `Nomen (${wHit.word.art})` : 'Wort',
                article: wHit.word.art && wHit.word.art !== '–' ? wHit.word.art : null
            };
        }
        if (bookLex.has(cd)) return {
            ...bookLex.get(cd),
            word: tok
        };
        return {
            word: tok,
            role: 'Wort',
            fa: '—'
        };
    });
    return {
        analysis: {
            wordByWord,
            structure: sentenceDe.trim().endsWith('?') ? 'Frage: Verb / Fragewort + Subjekt + ...' : 'Subjekt + Verb + Ergänzung',
            grammarPoints: [],
            grammarLevel: 'A1.2',
            lessonIntroduced: lesson?.title || null
        },
        isCurated: false,
        ownerLesson: lesson
    };
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),"[project]/src/lib/audio.ts [app-client] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "articleColorClass",
    ()=>articleColorClass,
    "articleSoftBgClass",
    ()=>articleSoftBgClass,
    "formatPluralDisplay",
    ()=>formatPluralDisplay,
    "getGermanVoices",
    ()=>getGermanVoices,
    "getWordExamples",
    ()=>getWordExamples,
    "inferWbwType",
    ()=>inferWbwType,
    "isNounArticle",
    ()=>isNounArticle,
    "setPreferredGermanVoice",
    ()=>setPreferredGermanVoice,
    "speakGerman",
    ()=>speakGerman,
    "speakGermanAsync",
    ()=>speakGermanAsync,
    "speakPersianAsync",
    ()=>speakPersianAsync,
    "stopSpeaking",
    ()=>stopSpeaking,
    "uid",
    ()=>uid,
    "waitMs",
    ()=>waitMs,
    "wbwCardAccent",
    ()=>wbwCardAccent
]);
let currentAudio = null;
let speakSessionId = 0;
let preferredGermanVoiceName = '';
function setPreferredGermanVoice(name) {
    preferredGermanVoiceName = (name || '').trim();
}
function getGermanVoices() {
    if (("TURBOPACK compile-time value", "object") === 'undefined' || !('speechSynthesis' in window)) return [];
    const voices = window.speechSynthesis.getVoices() || [];
    return voices.filter((v)=>v.lang.toLowerCase().startsWith('de'));
}
function pickVoice(langPrefix) {
    if (("TURBOPACK compile-time value", "object") === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;
    const prefix = langPrefix.toLowerCase();
    if (prefix === 'de-de') {
        if (preferredGermanVoiceName) {
            const chosen = voices.find((v)=>v.name === preferredGermanVoiceName);
            if (chosen) return chosen;
        }
        const preferred = voices.find((v)=>v.lang.toLowerCase().startsWith('de') && /google|katja|conrad|anna|markus|helena|stefan|natural|neural/i.test(v.name));
        if (preferred) return preferred;
    }
    const exact = voices.find((v)=>v.lang.toLowerCase() === prefix);
    if (exact) return exact;
    return voices.find((v)=>v.lang.toLowerCase().startsWith(prefix.slice(0, 2))) || null;
}
if (("TURBOPACK compile-time value", "object") !== 'undefined' && 'speechSynthesis' in window) {
    // Warm up voices list in Chrome/Safari
    try {
        window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = ()=>{
            window.speechSynthesis.getVoices();
        };
    } catch  {
    // ignore
    }
}
function stopSpeaking() {
    speakSessionId += 1;
    if (currentAudio) {
        try {
            currentAudio.pause();
            currentAudio.src = '';
        } catch  {
        // ignore
        }
        currentAudio = null;
    }
    if (("TURBOPACK compile-time value", "object") !== 'undefined' && 'speechSynthesis' in window) {
        try {
            window.speechSynthesis.cancel();
        } catch  {
        // ignore
        }
    }
}
function speakGerman(text, audioUrl, rate = 0.92) {
    void speakGermanAsync(text, audioUrl, rate);
}
function speakGermanAsync(text, audioUrl, rate = 0.92) {
    const clean = String(text || '').trim();
    stopSpeaking();
    const session = speakSessionId;
    if (!clean && !audioUrl) return Promise.resolve();
    const runTts = ()=>new Promise((resolve)=>{
            if (session !== speakSessionId) return resolve();
            if (!clean || ("TURBOPACK compile-time value", "object") === 'undefined' || !('speechSynthesis' in window)) {
                return resolve();
            }
            let settled = false;
            const done = ()=>{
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
            } catch  {
                done();
            }
        });
    if (audioUrl && audioUrl.trim()) {
        return new Promise((resolve)=>{
            if (session !== speakSessionId) return resolve();
            try {
                const audio = new Audio(audioUrl.trim());
                currentAudio = audio;
                audio.playbackRate = Math.max(0.5, Math.min(2, rate));
                audio.onended = ()=>{
                    if (currentAudio === audio) currentAudio = null;
                    resolve();
                };
                audio.onerror = ()=>{
                    if (currentAudio === audio) currentAudio = null;
                    if (session === speakSessionId) {
                        runTts().then(resolve);
                    } else {
                        resolve();
                    }
                };
                audio.play().catch(()=>{
                    if (currentAudio === audio) currentAudio = null;
                    if (session === speakSessionId) {
                        runTts().then(resolve);
                    } else {
                        resolve();
                    }
                });
            } catch  {
                runTts().then(resolve);
            }
        });
    }
    return runTts();
}
function speakPersianAsync(text, rate = 0.98) {
    const clean = String(text || '').trim();
    if (!clean || ("TURBOPACK compile-time value", "object") === 'undefined' || !('speechSynthesis' in window)) {
        return Promise.resolve();
    }
    const faVoice = pickVoice('fa-IR');
    // Avoid robotic English reading of Persian script when no Persian voice exists
    if (!faVoice) return Promise.resolve();
    const session = speakSessionId;
    return new Promise((resolve)=>{
        if (session !== speakSessionId) return resolve();
        let settled = false;
        const done = ()=>{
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
        } catch  {
            done();
        }
    });
}
function waitMs(ms) {
    return new Promise((resolve)=>setTimeout(resolve, ms));
}
const CONTEXT_TYPE_FA = {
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
    home: 'خانه'
};
function getWordExamples(word) {
    const out = [];
    const seen = new Set();
    const push = (sent, label)=>{
        const key = String(sent.de || '').trim().toLowerCase();
        if (!key || seen.has(key)) return;
        seen.add(key);
        out.push({
            sentence: sent,
            label
        });
    };
    if (word.ex && word.ex.trim()) {
        push({
            id: `${word.id}-ex`,
            de: word.ex,
            fa: word.exMean || '',
            audio: word.exAudio,
            ...word.exAnalysis || {}
        }, 'مثال اصلی');
    }
    (word.extraExamples || []).forEach((ex, i)=>{
        if (ex?.de) {
            push({
                ...ex,
                id: ex.id || `${word.id}-extra-${i}`
            }, `تکمیلی ${i + 1}`);
        }
    });
    (word.contextExamples || []).forEach((ex, i)=>{
        if (ex?.de) {
            const faType = ex.type ? CONTEXT_TYPE_FA[ex.type.toLowerCase()] || ex.type : '';
            push({
                ...ex,
                id: ex.id || `${word.id}-ctx-${i}`
            }, faType ? `بافت: ${faType}` : `کاربردی ${i + 1}`);
        }
    });
    return out;
}
function articleColorClass(art) {
    const a = String(art || '').trim().toLowerCase();
    if (a === 'der') return 'text-sky-600 dark:text-sky-400';
    if (a === 'die') return 'text-rose-600 dark:text-rose-400';
    if (a === 'das') return 'text-emerald-600 dark:text-emerald-400';
    return 'text-slate-600 dark:text-slate-400';
}
function articleSoftBgClass(art) {
    const a = String(art || '').trim().toLowerCase();
    if (a === 'der') return 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300';
    if (a === 'die') return 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300';
    if (a === 'das') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300';
    return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300';
}
function isNounArticle(art) {
    const a = String(art || '').trim().toLowerCase();
    return a === 'der' || a === 'die' || a === 'das';
}
function formatPluralDisplay(plural) {
    const p = String(plural || '').trim();
    if (!p || p === '–' || p === '-') return null;
    if (/^(die|der|das)\s+/i.test(p)) return p;
    return `die ${p}`;
}
function inferWbwType(item) {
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
function wbwCardAccent(type) {
    switch(type){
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
function uid() {
    return 'id-' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),"[project]/src/lib/idb.ts [app-client] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "estimateBrowserStorage",
    ()=>estimateBrowserStorage,
    "formatBytesFa",
    ()=>formatBytesFa,
    "idbDelete",
    ()=>idbDelete,
    "idbGet",
    ()=>idbGet,
    "idbSet",
    ()=>idbSet
]);
/**
 * Native IndexedDB key-value store designed to hold thousands of books,
 * media catalogs, playlists, and per-user progress without hitting the 5MB localStorage limit.
 */ const DB_NAME = 'jd_deutsch_scalable_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
let dbPromise = null;
function openDb() {
    if (("TURBOPACK compile-time value", "object") === 'undefined' || !('indexedDB' in window)) {
        return Promise.reject(new Error('IndexedDB unavailable'));
    }
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject)=>{
        const req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = ()=>{
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };
        req.onsuccess = ()=>resolve(req.result);
        req.onerror = ()=>{
            dbPromise = null;
            reject(req.error || new Error('IndexedDB open failed'));
        };
    });
    return dbPromise;
}
async function idbGet(key) {
    try {
        const db = await openDb();
        return await new Promise((resolve, reject)=>{
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(key);
            req.onsuccess = ()=>resolve(req.result === undefined ? null : req.result);
            req.onerror = ()=>reject(req.error);
        });
    } catch  {
        return null;
    }
}
async function idbSet(key, value) {
    try {
        const db = await openDb();
        await new Promise((resolve, reject)=>{
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.put(value, key);
            req.onsuccess = ()=>resolve();
            req.onerror = ()=>reject(req.error);
        });
        return true;
    } catch  {
        return false;
    }
}
async function idbDelete(key) {
    try {
        const db = await openDb();
        await new Promise((resolve, reject)=>{
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.delete(key);
            req.onsuccess = ()=>resolve();
            req.onerror = ()=>reject(req.error);
        });
    } catch  {
    // ignore
    }
}
async function estimateBrowserStorage() {
    try {
        if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
            const est = await navigator.storage.estimate();
            return {
                usedBytes: est.usage || 0,
                quotaBytes: est.quota || 0
            };
        }
    } catch  {
    // ignore
    }
    return {
        usedBytes: 0,
        quotaBytes: 0
    };
}
function formatBytesFa(bytes) {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),"[project]/src/lib/storage.ts [app-client] (ecmascript)",((__turbopack_context__) => {


__turbopack_context__.s([
    "DEFAULT_PROFILE",
    ()=>DEFAULT_PROFILE,
    "DEFAULT_SETTINGS",
    ()=>DEFAULT_SETTINGS,
    "applySrsRating",
    ()=>applySrsRating,
    "ensureSrs",
    ()=>ensureSrs,
    "fetchDefaultBook",
    ()=>fetchDefaultBook,
    "loadHydratedState",
    ()=>loadHydratedState,
    "loadInitialState",
    ()=>loadInitialState,
    "loadProfileSnapshot",
    ()=>loadProfileSnapshot,
    "makeInitials",
    ()=>makeInitials,
    "normalizeBookPayload",
    ()=>normalizeBookPayload,
    "persistState",
    ()=>persistState,
    "saveProfileSnapshot",
    ()=>saveProfileSnapshot
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$audio$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/audio.ts [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/idb.ts [app-client] (ecmascript)");
;
;
const STORAGE_KEY = 'jd_deutsch_modern_v1';
const IDB_BOOKS_KEY = 'catalog:books';
const IDB_MEDIA_KEY = 'catalog:media';
const IDB_PROFILES_KEY = 'meta:profiles';
const IDB_ACTIVE_PROFILE_KEY = 'meta:active_profile';
const DEFAULT_PROFILE = {
    id: 'profile-admin-default',
    name: 'مدیر اصلی',
    role: 'admin',
    avatarColor: '#6366f1',
    initials: 'JD',
    createdAt: Date.now(),
    lastActiveAt: Date.now()
};
function makeInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
}
const DEFAULT_SETTINGS = {
    accentColor: 'indigo',
    deFontSize: 'normal',
    faFontSize: 'normal',
    showPlural: true,
    showIpa: true,
    showTranslationByDefault: true,
    autoPlayFlashcard: true,
    speechRate: 0.9,
    voiceName: '',
    readPersianInAutoPlay: false,
    defaultRepeat: 1,
    defaultDelayMs: 1200,
    dailyGoal: 20,
    defaultCardDirection: 'de-fa',
    aiStyle: 'beginner',
    aiAutoAnalyzeSentences: false,
    aiExampleCount: 2
};
function ensureSrs(word) {
    if (!word.srs || typeof word.srs !== 'object') {
        word.srs = {
            box: 1,
            nextReview: Date.now(),
            correctCount: 0,
            wrongCount: 0,
            streak: 0,
            easeFactor: 2.5,
            intervalDays: 0,
            lapses: 0,
            repetitions: 0
        };
    }
    return word.srs;
}
function applySrsRating(word, rating) {
    const srs = ensureSrs({
        ...word
    });
    const now = Date.now();
    const DAY = 24 * 60 * 60 * 1000;
    let box = srs.box || 1;
    let ease = srs.easeFactor ?? 2.5;
    let streak = srs.streak || 0;
    let intervalDays = srs.intervalDays || 0;
    let status = word.status || 'new';
    if (rating === 'bad') {
        box = 1;
        streak = 0;
        intervalDays = 0;
        ease = Math.max(1.3, ease - 0.2);
        status = 'bad';
        return {
            ...word,
            status,
            srs: {
                ...srs,
                box,
                streak,
                easeFactor: Number(ease.toFixed(2)),
                intervalDays,
                wrongCount: (srs.wrongCount || 0) + 1,
                lapses: (srs.lapses || 0) + 1,
                lastRating: 'bad',
                lastReview: now,
                nextReview: now + 10 * 60 * 1000
            }
        };
    }
    if (rating === 'medium') {
        box = Math.min(5, Math.max(2, box));
        streak += 1;
        intervalDays = intervalDays ? Math.max(1, Math.round(intervalDays * 1.2)) : 1;
        status = 'medium';
        return {
            ...word,
            status,
            srs: {
                ...srs,
                box,
                streak,
                easeFactor: Number(ease.toFixed(2)),
                intervalDays,
                correctCount: (srs.correctCount || 0) + 1,
                repetitions: (srs.repetitions || 0) + 1,
                lastRating: 'medium',
                lastReview: now,
                nextReview: now + intervalDays * DAY
            }
        };
    }
    // good
    box = Math.min(5, box + 1);
    streak += 1;
    ease = Math.min(3.0, ease + 0.1);
    const intervals = [
        1,
        2,
        4,
        8,
        16
    ];
    intervalDays = intervalDays ? Math.round(intervalDays * ease) : intervals[Math.min(box - 1, intervals.length - 1)];
    status = box >= 4 ? 'mastered' : 'good';
    return {
        ...word,
        status,
        srs: {
            ...srs,
            box,
            streak,
            easeFactor: Number(ease.toFixed(2)),
            intervalDays,
            correctCount: (srs.correctCount || 0) + 1,
            repetitions: (srs.repetitions || 0) + 1,
            lastRating: 'good',
            lastReview: now,
            nextReview: now + intervalDays * DAY
        }
    };
}
function normalizeBookPayload(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw;
    const lessonsRaw = Array.isArray(obj.lessons) ? obj.lessons : Array.isArray(obj.words) ? [
        obj
    ] : [];
    if (!lessonsRaw.length) return null;
    const lessons = lessonsRaw.map((lr)=>{
        if (!lr || typeof lr !== 'object') return null;
        const l = lr;
        return {
            id: String(l.id || (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$audio$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["uid"])()),
            title: String(l.title || l.name || 'درس'),
            isSample: Boolean(l.isSample),
            metadata: l.metadata || {},
            words: Array.isArray(l.words) ? l.words.map((w)=>({
                    ...w,
                    id: w.id || (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$audio$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["uid"])(),
                    art: w.art || '–',
                    plural: w.plural || '–',
                    status: w.status || 'new',
                    srs: w.srs || {
                        box: 1,
                        nextReview: Date.now(),
                        correctCount: 0,
                        wrongCount: 0,
                        streak: 0
                    }
                })) : [],
            stories: Array.isArray(l.stories) ? l.stories : [],
            dialogues: Array.isArray(l.dialogues) ? l.dialogues : [],
            chats: Array.isArray(l.chats) ? l.chats : [],
            letters: Array.isArray(l.letters) ? l.letters : [],
            grammar: Array.isArray(l.grammar) ? l.grammar : [],
            verbs: Array.isArray(l.verbs) ? l.verbs : [],
            exercises: Array.isArray(l.exercises) ? l.exercises : [],
            quiz: l.quiz || null,
            genderTest: l.genderTest || null,
            conjugationTest: l.conjugationTest || null,
            videos: Array.isArray(l.videos) ? l.videos : [],
            audioCollections: Array.isArray(l.audioCollections) ? l.audioCollections : []
        };
    }).filter((x)=>Boolean(x));
    if (!lessons.length) return null;
    return {
        id: String(obj.id || (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$audio$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["uid"])()),
        name: String(obj.name || obj.title || 'کتاب آلمانی'),
        level: String(obj.level || 'A1.2'),
        description: obj.description ? String(obj.description) : undefined,
        coverImage: obj.coverImage ? String(obj.coverImage) : undefined,
        coverColor: obj.coverColor ? String(obj.coverColor) : '#2B4C7E',
        lessons
    };
}
function loadInitialState() {
    const defaultTheme = 'dark';
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.books)) {
                return {
                    books: parsed.books,
                    activeBookId: parsed.activeBookId || parsed.books[0]?.id || null,
                    activeLessonId: parsed.activeLessonId || null,
                    folders: Array.isArray(parsed.folders) ? parsed.folders : [],
                    grammarSeen: parsed.grammarSeen && typeof parsed.grammarSeen === 'object' ? parsed.grammarSeen : {},
                    quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
                    theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : defaultTheme,
                    settings: {
                        ...DEFAULT_SETTINGS,
                        ...parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}
                    },
                    globalMedia: Array.isArray(parsed.globalMedia) ? parsed.globalMedia : [],
                    playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
                    profiles: Array.isArray(parsed.profiles) && parsed.profiles.length ? parsed.profiles : [
                        DEFAULT_PROFILE
                    ],
                    activeProfileId: parsed.activeProfileId || DEFAULT_PROFILE.id
                };
            }
        }
    } catch  {
    // ignore corrupt storage
    }
    return {
        books: [],
        activeBookId: null,
        activeLessonId: null,
        folders: [
            {
                id: 'folder-important',
                name: 'مهم‌ها برای مرور',
                color: '#6366f1',
                items: []
            }
        ],
        grammarSeen: {},
        quizHistory: [],
        theme: defaultTheme,
        settings: {
            ...DEFAULT_SETTINGS
        },
        globalMedia: [],
        playlists: [],
        profiles: [
            DEFAULT_PROFILE
        ],
        activeProfileId: DEFAULT_PROFILE.id
    };
}
async function loadHydratedState() {
    const [books, media, profiles, activeProfileId] = await Promise.all([
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbGet"])(IDB_BOOKS_KEY),
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbGet"])(IDB_MEDIA_KEY),
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbGet"])(IDB_PROFILES_KEY),
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbGet"])(IDB_ACTIVE_PROFILE_KEY)
    ]);
    if (!books && !profiles) {
        // Nothing in IndexedDB yet; keep localStorage fallback state and let first save populate IDB
        return null;
    }
    const safeProfiles = Array.isArray(profiles) && profiles.length > 0 ? profiles : [
        DEFAULT_PROFILE
    ];
    const resolvedProfileId = activeProfileId && safeProfiles.some((p)=>p.id === activeProfileId) ? activeProfileId : safeProfiles[0].id;
    const profileSnap = await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbGet"])(`profile:${resolvedProfileId}`);
    const safeBooks = Array.isArray(books) ? books : [];
    return {
        books: safeBooks,
        globalMedia: Array.isArray(media) ? media : [],
        profiles: safeProfiles,
        activeProfileId: resolvedProfileId,
        activeBookId: profileSnap?.activeBookId || safeBooks[0]?.id || null,
        activeLessonId: profileSnap?.activeLessonId || safeBooks[0]?.lessons[0]?.id || null,
        folders: profileSnap && Array.isArray(profileSnap.folders) ? profileSnap.folders : [
            {
                id: 'folder-important',
                name: 'مهم‌ها برای مرور',
                color: '#6366f1',
                items: []
            }
        ],
        grammarSeen: profileSnap?.grammarSeen || {},
        quizHistory: Array.isArray(profileSnap?.quizHistory) ? profileSnap.quizHistory : [],
        playlists: Array.isArray(profileSnap?.playlists) ? profileSnap.playlists : [],
        theme: profileSnap?.theme === 'light' || profileSnap?.theme === 'dark' ? profileSnap.theme : 'dark',
        settings: {
            ...DEFAULT_SETTINGS,
            ...profileSnap?.settings || {}
        }
    };
}
async function loadProfileSnapshot(profileId) {
    return (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbGet"])(`profile:${profileId}`);
}
async function saveProfileSnapshot(profileId, snap) {
    await (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbSet"])(`profile:${profileId}`, snap);
}
function persistState(state) {
    // Primary: scalable IndexedDB (handles thousands of books & media)
    const snap = {
        folders: state.folders,
        grammarSeen: state.grammarSeen,
        quizHistory: state.quizHistory,
        playlists: state.playlists,
        settings: state.settings,
        theme: state.theme,
        activeBookId: state.activeBookId,
        activeLessonId: state.activeLessonId
    };
    void Promise.all([
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbSet"])(IDB_BOOKS_KEY, state.books),
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbSet"])(IDB_MEDIA_KEY, state.globalMedia),
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbSet"])(IDB_PROFILES_KEY, state.profiles),
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbSet"])(IDB_ACTIVE_PROFILE_KEY, state.activeProfileId),
        (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$idb$2e$ts__$5b$app$2d$client$5d$__$28$ecmascript$29$__["idbSet"])(`profile:${state.activeProfileId}`, snap)
    ]);
    // Lightweight localStorage mirror only for small states (fallback for instant theme boot)
    try {
        const serialized = JSON.stringify(state);
        if (serialized.length < 3_500_000) {
            localStorage.setItem(STORAGE_KEY, serialized);
        }
    } catch  {
    // IndexedDB is primary — safely ignore localStorage quota overflow at large scale
    }
}
async function fetchDefaultBook() {
    try {
        const res = await fetch('/json/Menschen-A1.2.json', {
            cache: 'no-cache'
        });
        if (!res.ok) return null;
        const raw = await res.json();
        return normalizeBookPayload(raw);
    } catch  {
        return null;
    }
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
})]);})()

//# sourceMappingURL=src_0ceka5k8j_bn_._.js.map