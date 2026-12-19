module.exports=["[project]/src/app/api/analyze-sentence/route.ts [app-route] (ecmascript)",((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "POST",
    ()=>POST,
    "runtime",
    ()=>runtime
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/server.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$gemini$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/gemini.ts [app-route] (ecmascript)");
;
;
const runtime = 'nodejs';
const ANALYSIS_SCHEMA = {
    type: 'object',
    properties: {
        naturalFa: {
            type: 'string',
            description: 'Natural, fluent Persian translation of the whole German sentence.'
        },
        literalFa: {
            type: 'string',
            description: 'Word-for-word literal Persian translation keeping German word order so the learner sees how German actually thinks.'
        },
        summaryFa: {
            type: 'string',
            description: 'A warm, super simple 3-4 sentence Persian explanation of what this sentence means, when Germans actually say it, and the main trick to understand it — written as if explaining to a complete beginner who knows ZERO grammar.'
        },
        stepByStepWalkthrough: {
            type: 'array',
            description: 'A crystal-clear numbered walkthrough in plain conversational Persian explaining HOW the sentence is built piece by piece from start to finish (e.g. "قدم اول: ... قدم دوم: ..."). Explain WHY every word sits where it sits compared to Persian!',
            items: {
                type: 'string'
            }
        },
        sentenceType: {
            type: 'string',
            description: 'Sentence type in simple Persian (e.g. جمله خبری معمولی، جمله سوالی با کلمه پرسشی، جمله سوالی بله/خیر، جمله مرکب با «چون»).'
        },
        grammarLevel: {
            type: 'string',
            description: 'Estimated CEFR level (A1, A2, B1, B2, C1, or C2).'
        },
        contractions: {
            type: 'array',
            description: 'ANY combined/fused words in the sentence (like ins = in + das, im = in + dem, zum = zu + dem, zur = zu + der, am = an + dem, beim = bei + dem, vom = von + dem, ans = an + das, aufs = auf + das). Empty array ONLY if none exist.',
            items: {
                type: 'object',
                properties: {
                    combined: {
                        type: 'string',
                        description: 'e.g. ins'
                    },
                    parts: {
                        type: 'string',
                        description: 'e.g. in + das'
                    },
                    why: {
                        type: 'string',
                        description: 'Simple Persian explanation of why these two words merged AND why this specific article (der/die/das/dem/den) was chosen.'
                    }
                },
                required: [
                    'combined',
                    'parts',
                    'why'
                ]
            }
        },
        wordByWord: {
            type: 'array',
            description: 'Complete breakdown of EVERY single word/token in the sentence, in exact order.',
            items: {
                type: 'object',
                properties: {
                    word: {
                        type: 'string',
                        description: 'Exact word as it appears in the sentence.'
                    },
                    lemma: {
                        type: 'string',
                        description: 'Base dictionary form (infinitive for verbs, Nom Sg for nouns).'
                    },
                    fa: {
                        type: 'string',
                        description: 'Accurate contextual Persian meaning.'
                    },
                    type: {
                        type: 'string',
                        enum: [
                            'verb',
                            'noun',
                            'prep',
                            'pronoun',
                            'article',
                            'prefix',
                            'conj',
                            'adj',
                            'other'
                        ]
                    },
                    role: {
                        type: 'string',
                        description: 'Simple Persian grammatical role explained plainly (e.g. فاعل — یعنی کسی که کار را انجام می‌دهد).'
                    },
                    article: {
                        type: 'string',
                        description: 'For nouns: original Nominativ singular der, die, or das. Empty string otherwise.'
                    },
                    plural: {
                        type: 'string',
                        description: 'For nouns: plural form (e.g. die Häuser). Empty string otherwise.'
                    },
                    case: {
                        type: 'string',
                        description: 'Grammatical case if applicable: Nominativ, Akkusativ, Dativ, Genitiv. Empty string otherwise.'
                    },
                    tense: {
                        type: 'string',
                        description: 'For verbs: Präsens, Präteritum, Perfekt, Futur I, etc. Empty string otherwise.'
                    },
                    form: {
                        type: 'string',
                        description: 'Simple Persian + German description of the exact form used.'
                    },
                    separablePrefix: {
                        type: 'string',
                        description: 'Separable prefix if this word is part of a trennbares Verb. Empty string otherwise.'
                    },
                    note: {
                        type: 'string',
                        description: 'VERY CLEAR beginner Persian explanation (2-3 sentences) telling the learner WHY this word looks like this here! NEVER just name a rule — unpack it! Example for "gehe": "از فعل اصلی gehen (رفتن) آمده. چون فاعل ich (من) است، en آخرش می‌افتد و فقط e می‌گیرد: gehen → gehe." Example for "meinem": "ریشه‌اش mein (مال من) است. چون Freund آرتیکلش der است و بعد از حرف اضافه mit آمده (که همیشه داتیو می‌خواهد)، آخر mein دو حرف em اضافه می‌شود: mein → meinem."'
                    }
                },
                required: [
                    'word',
                    'lemma',
                    'fa',
                    'type',
                    'role',
                    'note'
                ]
            }
        },
        structure: {
            type: 'object',
            properties: {
                type: {
                    type: 'string',
                    description: 'Syntax type explained plainly.'
                },
                subject: {
                    type: 'string',
                    description: 'Subject phrase with Persian meaning.'
                },
                verb: {
                    type: 'string',
                    description: 'Main/auxiliary verb(s).'
                },
                verbPosition: {
                    type: 'string',
                    description: 'Explain verb position in plain Persian comparing to Persian sentence order (e.g. در فارسی فعل آخر جمله می‌آید، ولی در آلمانی توی جمله خبری معمولی فعل همیشه باید جایگاه دوم بنشیند!).'
                },
                object: {
                    type: 'string',
                    description: 'Object(s) and prepositional phrases.'
                },
                modifiers: {
                    type: 'string',
                    description: 'Time/Manner/Place words explained simply.'
                },
                wordOrder: {
                    type: 'string',
                    description: 'Simple visual blueprint of the word order.'
                },
                clauses: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            label: {
                                type: 'string',
                                description: 'e.g. بخش اصلی جمله (Hauptsatz)'
                            },
                            text: {
                                type: 'string',
                                description: 'Exact clause text'
                            },
                            rule: {
                                type: 'string',
                                description: 'Plain Persian explanation of why the words inside this clause are ordered this way.'
                            }
                        },
                        required: [
                            'label',
                            'text',
                            'rule'
                        ]
                    }
                }
            },
            required: [
                'type',
                'subject',
                'verb',
                'verbPosition',
                'wordOrder'
            ]
        },
        verbAnalysis: {
            type: 'array',
            description: 'Patient, zero-jargon analysis of every verb (including modal, auxiliary, separable, reflexive) in the sentence.',
            items: {
                type: 'object',
                properties: {
                    infinitive: {
                        type: 'string'
                    },
                    conjugated: {
                        type: 'string'
                    },
                    meaningFa: {
                        type: 'string'
                    },
                    tense: {
                        type: 'string'
                    },
                    mood: {
                        type: 'string'
                    },
                    person: {
                        type: 'string'
                    },
                    isSeparable: {
                        type: 'boolean'
                    },
                    prefix: {
                        type: 'string'
                    },
                    auxiliary: {
                        type: 'string'
                    },
                    positionRule: {
                        type: 'string',
                        description: 'Step-by-step Persian explanation of: (1) HOW this verb was conjugated from its infinitive (show stem + ending), (2) WHERE it sits in the sentence and WHY (compare with Persian), (3) If separable/Perfekt/modal, explain how it splits into two parts creating a bracket around the sentence.'
                    }
                },
                required: [
                    'infinitive',
                    'conjugated',
                    'meaningFa',
                    'tense',
                    'positionRule'
                ]
            }
        },
        caseBreakdown: {
            type: 'array',
            description: 'Explain every Nominativ/Akkusativ/Dativ/Genitiv phrase from absolute zero — NEVER just name the case! Show the exact transformation!',
            items: {
                type: 'object',
                properties: {
                    phrase: {
                        type: 'string'
                    },
                    caseName: {
                        type: 'string'
                    },
                    reason: {
                        type: 'string',
                        description: 'Plain Persian beginner explanation including: (1) What question it answers (چه کسی؟ / چه چیزی؟ / به چه کسی؟ / کجا؟ یا به کجا؟), (2) Original noun article (der/die/das), (3) EXACT before → after change (e.g. der Freund → بعد از mit که همیشه Dativ می‌خواهد → meinem Freund), (4) Why this case is triggered here.'
                    }
                },
                required: [
                    'phrase',
                    'caseName',
                    'reason'
                ]
            }
        },
        grammarDetails: {
            type: 'array',
            description: 'EXHAUSTIVE, crystal-clear beginner lessons for EVERY single grammar concept visible in this sentence (typically 3 to 6 rich lessons — e.g. verb conjugation & V2 rule, noun capitalization, every preposition + case change, separable verbs, contractions like ins/zum, tense/future with Präsens, word order TeKaMoLo, adjective endings, Nebensatz verb-end rule, etc.).',
            items: {
                type: 'object',
                properties: {
                    title: {
                        type: 'string',
                        description: 'Clear, friendly Persian title (e.g. «چرا «mein» تبدیل به «meinem» شد؟ (قانون mit + Dativ)»).'
                    },
                    whatIsIt: {
                        type: 'string',
                        description: '«این اصلاً چی هست؟» — Explain the concept from absolute zero in 2-3 super simple Persian sentences (with a relatable Persian analogy if helpful). Pretend the student has never heard the words Dativ, Akkusativ, V2, or Präsens before!'
                    },
                    howItWorksHere: {
                        type: 'string',
                        description: '«توی همین جمله دقیقاً چیکار کرده؟» — Show the step-by-step transformation directly on the exact words from THIS sentence using arrows (→).'
                    },
                    explanation: {
                        type: 'string',
                        description: 'Full, friendly, crystal-clear Persian teaching paragraph (3-5 sentences) unpacking every detail, exception, or trick so the learner leaves 100% confident with ZERO unanswered questions.'
                    },
                    formula: {
                        type: 'string',
                        description: 'Simple visual cheat-sheet formula, e.g. "mit + der → mit dem / meinem" or "فاعل + فعل صرف‌شده (جایگاه ۲) + بقیه جمله".'
                    },
                    miniExample: {
                        type: 'object',
                        properties: {
                            de: {
                                type: 'string',
                                description: 'One super simple extra German example proving this exact rule.'
                            },
                            fa: {
                                type: 'string',
                                description: 'Clear Persian translation of the mini example.'
                            }
                        },
                        required: [
                            'de',
                            'fa'
                        ]
                    },
                    rule: {
                        type: 'string',
                        description: 'One-line golden takeaway rule in Persian.'
                    },
                    level: {
                        type: 'string'
                    }
                },
                required: [
                    'title',
                    'whatIsIt',
                    'howItWorksHere',
                    'explanation',
                    'formula',
                    'miniExample'
                ]
            }
        },
        commonMistakes: {
            type: 'array',
            description: '2-4 super clear mistakes Persian speakers commonly make with this sentence structure, showing WRONG (❌) vs RIGHT (✅) and a 1-sentence reason why.',
            items: {
                type: 'string'
            }
        },
        similarExamples: {
            type: 'array',
            description: '3 natural similar German sentences using the exact same pattern with Persian translation.',
            items: {
                type: 'object',
                properties: {
                    de: {
                        type: 'string'
                    },
                    fa: {
                        type: 'string'
                    }
                },
                required: [
                    'de',
                    'fa'
                ]
            }
        }
    },
    required: [
        'naturalFa',
        'literalFa',
        'summaryFa',
        'stepByStepWalkthrough',
        'sentenceType',
        'grammarLevel',
        'contractions',
        'wordByWord',
        'structure',
        'verbAnalysis',
        'caseBreakdown',
        'grammarDetails',
        'commonMistakes',
        'similarExamples'
    ]
};
async function POST(req) {
    try {
        const body = await req.json().catch(()=>null);
        const sentence = String(body?.sentence || '').trim();
        if (!sentence || sentence.length < 2) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: 'لطفاً یک جمله آلمانی معتبر وارد کنید.'
            }, {
                status: 400
            });
        }
        if (sentence.length > 600) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: 'طول جمله نباید بیشتر از ۶۰۰ کاراکتر باشد.'
            }, {
                status: 400
            });
        }
        const persianHint = body?.persianHint ? String(body.persianHint).trim().slice(0, 400) : '';
        const levelHint = body?.level ? String(body.level).trim().slice(0, 40) : '';
        const sourceLabel = body?.sourceLabel ? String(body.sourceLabel).trim().slice(0, 120) : '';
        const rawGrammarCtx = Array.isArray(body?.bookGrammarContext) ? body.bookGrammarContext.slice(0, 6) : [];
        const grammarContextText = rawGrammarCtx.map((g, idx)=>{
            const title = String(g?.title || '').trim().slice(0, 120);
            const explanation = String(g?.explanation || '').trim().slice(0, 500);
            const rules = Array.isArray(g?.rules) ? g.rules.slice(0, 4).map((r)=>String(r).trim().slice(0, 180)).filter(Boolean).join(' | ') : '';
            if (!title && !explanation) return '';
            return `Book Grammar #${idx + 1} (${String(g?.id || '')}): ${title} — ${explanation}${rules ? ` | Rules: ${rules}` : ''}`;
        }).filter(Boolean).join('\n');
        const ai = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$gemini$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["getGeminiClient"])();
        const prompt = [
            `Teach the following German sentence to a Persian-speaking COMPLETE BEGINNER who knows almost NOTHING about German grammar.`,
            `Sentence: "${sentence}"`,
            persianHint ? `Reference Persian translation (verify/improve if needed): "${persianHint}"` : '',
            levelHint ? `Book/lesson level context: ${levelHint}` : '',
            sourceLabel ? `Where this sentence appears: ${sourceLabel}` : '',
            grammarContextText ? `\nLinked grammar lessons from the learner's book (do NOT just quote IDs like g13-3 — teach these exact concepts from scratch directly on this sentence!):\n${grammarContextText}` : '',
            ``,
            `CRITICAL RULES (DO NOT VIOLATE):`,
            `1. NEVER JUST DROP LABELS OR "GIVE DIRECTIONS" (آدرس نده!). Do NOT just say "حرف اضافه داتیو است" or "فعل در جایگاه دوم (V2) است" or "حالت Akkusativ گرفته" or "g13-3" or "Subjekt + Verb + Präp + Dativ" and leave the learner confused!`,
            `2. EVERY time you mention ANY grammar term (Nominativ, Akkusativ, Dativ, Genitiv, V2, Präsens, Perfekt, Partizip II, trennbares Verb, Modalverb, Nebensatz, TeKaMoLo, Wechselpräposition, etc.), IMMEDIATELY explain what it means in dead-simple everyday Persian right there on the spot!`,
            `3. Pretend you are the kindest, most patient private tutor teaching a total beginner from absolute zero ("مثل آموزش الفبا از صفر"):`,
            `   - Verify capitalization, articles, cases, and meanings independently (do NOT blindly copy mistakes from reference data, e.g. lowercase "morgen" = فردا vs uppercase "Morgen" = صبح).`,
            `   - Show the exact BEFORE → AFTER transformation for every conjugated verb (e.g. gehen → حذف en → اضافه کردن e برای ich → gehe, oder sein → برای اسامی مفرد سوم‌شخص می‌شود ist).`,
            `   - Show the exact BEFORE → AFTER transformation for every article/pronoun/possessive/adjective change (e.g. die Tasche → چون بعد از in با معنی «کجا؟ / داخل» آمده که Dativ می‌خواهد، die مؤنث تبدیل به der می‌شود → in der Tasche!).`,
            `   - ALWAYS unpack contractions like ins (= in + das), im (= in + dem), zum (= zu + dem), zur (= zu + der), am (= an + dem), beim (= bei + dem), vom (= von + dem), ans (= an + das) AND explain why that article was used!`,
            `   - Explain capitalization clues (all nouns start with a capital letter in German).`,
            `   - Always compare German word order to Persian word order so the learner's brain clicks instantly.`,
            `   - In grammarDetails, cover EVERY single grammar point present in the sentence (aim for 3 to 6 thorough, joyful, crystal-clear mini-lessons), filling out whatIsIt, howItWorksHere, explanation, formula, and miniExample thoroughly!`,
            `   - In stepByStepWalkthrough, walk through building the sentence word by word from scratch like assembling Lego bricks.`,
            `   - In commonMistakes, write concrete WRONG (❌) vs RIGHT (✅) examples with clear 1-sentence Persian explanations.`,
            `   - Every single word in the sentence must appear in wordByWord in exact order.`,
            `   - Write all explanations in warm, fluent, natural, crystal-clear Persian.`
        ].filter((l)=>l !== undefined).join('\n');
        const interaction = await ai.interactions.create({
            model: 'gemini-helium',
            system_instruction: 'You are the world’s most patient, crystal-clear German teacher for Persian speakers. Your #1 rule: NEVER just name a grammar rule or give a pointer/label ("آدرس دادن"). ALWAYS teach every single concept from absolute zero with zero assumed knowledge, using plain conversational Persian, exact step-by-step transformations (→), Persian analogies, and concrete WRONG vs RIGHT examples. Make even a total beginner say "آها! الان ۱۰۰٪ فهمیدم!"',
            input: prompt,
            store: false,
            response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: ANALYSIS_SCHEMA
            }
        });
        const rawText = interaction.output_text?.trim();
        if (!rawText) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: 'پاسخی از سرویس تحلیل دریافت نشد. لطفاً دوباره تلاش کنید.'
            }, {
                status: 502
            });
        }
        const parsed = JSON.parse(rawText);
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            analysis: {
                ...parsed,
                grammarPoints: Array.isArray(parsed.grammarDetails) ? parsed.grammarDetails.map((g)=>g.title || '').filter(Boolean) : [],
                isAiAnalyzed: true
            }
        });
    } catch (err) {
        const message = err instanceof Error ? err.message : 'Unexpected server error';
        console.error('[analyze-sentence] error:', message);
        const lower = message.toLowerCase();
        if (lower.includes('api_key') || lower.includes('permission_denied') || lower.includes('403')) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: 'کلید سرویس تحلیل در تنظیمات سرور معتبر نیست یا تنظیم نشده است.'
            }, {
                status: 500
            });
        }
        if (lower.includes('429') || lower.includes('resource_exhausted')) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: 'سقف درخواست‌های لحظه‌ای پر شده است. لطفاً چند لحظه دیگر تلاش کنید.'
            }, {
                status: 429
            });
        }
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            error: 'خطا در تحلیل هوش مصنوعی جمله. لطفاً دوباره تلاش کنید.'
        }, {
            status: 500
        });
    }
}
}),"[project]/src/lib/gemini.ts [app-route] (ecmascript)",((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "getGeminiClient",
    ()=>getGeminiClient
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$google$2f$genai$2f$dist$2f$node$2f$index$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@google/genai/dist/node/index.mjs [app-route] (ecmascript)");
;
let cachedClient = null;
function getGeminiClient() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        throw new Error('GEMINI_API_KEY is not configured on the server.');
    }
    if (!cachedClient) {
        cachedClient = new __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$google$2f$genai$2f$dist$2f$node$2f$index$2e$mjs__$5b$app$2d$route$5d$__$28$ecmascript$29$__["GoogleGenAI"]({
            apiKey,
            httpOptions: {
                headers: {
                    'User-Agent': 'aistudio-build'
                }
            }
        });
    }
    return cachedClient;
}
}),"[externals]/buffer [external] (buffer, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("buffer", () => require("buffer"));

module.exports = mod;
}),"[externals]/child_process [external] (child_process, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("child_process", () => require("child_process"));

module.exports = mod;
}),"[externals]/crypto [external] (crypto, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("crypto", () => require("crypto"));

module.exports = mod;
}),"[externals]/events [external] (events, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("events", () => require("events"));

module.exports = mod;
}),"[externals]/fs [external] (fs, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("fs", () => require("fs"));

module.exports = mod;
}),"[externals]/fs/promises [external] (fs/promises, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("fs/promises", () => require("fs/promises"));

module.exports = mod;
}),"[externals]/http [external] (http, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("http", () => require("http"));

module.exports = mod;
}),"[externals]/https [external] (https, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("https", () => require("https"));

module.exports = mod;
}),"[externals]/net [external] (net, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("net", () => require("net"));

module.exports = mod;
}),"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),"[externals]/next/dist/compiled/next-server/app-route-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-route-turbo.runtime.dev.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/action-async-storage.external.js [external] (next/dist/server/app-render/action-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/action-async-storage.external.js", () => require("next/dist/server/app-render/action-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/runtime-reacts.external.js [external] (next/dist/server/runtime-reacts.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/runtime-reacts.external.js", () => require("next/dist/server/runtime-reacts.external.js"));

module.exports = mod;
}),"[externals]/next/dist/shared/lib/no-fallback-error.external.js [external] (next/dist/shared/lib/no-fallback-error.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/shared/lib/no-fallback-error.external.js", () => require("next/dist/shared/lib/no-fallback-error.external.js"));

module.exports = mod;
}),"[externals]/node:stream [external] (node:stream, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("node:stream", () => require("node:stream"));

module.exports = mod;
}),"[externals]/node:stream/promises [external] (node:stream/promises, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("node:stream/promises", () => require("node:stream/promises"));

module.exports = mod;
}),"[externals]/os [external] (os, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("os", () => require("os"));

module.exports = mod;
}),"[externals]/path [external] (path, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("path", () => require("path"));

module.exports = mod;
}),"[externals]/process [external] (process, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("process", () => require("process"));

module.exports = mod;
}),"[externals]/querystring [external] (querystring, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("querystring", () => require("querystring"));

module.exports = mod;
}),"[externals]/stream [external] (stream, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("stream", () => require("stream"));

module.exports = mod;
}),"[externals]/tls [external] (tls, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("tls", () => require("tls"));

module.exports = mod;
}),"[externals]/url [external] (url, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("url", () => require("url"));

module.exports = mod;
}),"[externals]/util [external] (util, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("util", () => require("util"));

module.exports = mod;
}),"[externals]/zlib [external] (zlib, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("zlib", () => require("zlib"));

module.exports = mod;
})];

//# sourceMappingURL=%5Broot-of-the-server%5D__1fqgt5hym4lah._.js.map