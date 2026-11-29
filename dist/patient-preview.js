(() => {
'use strict';
const patientAiConfig = {"gateway":"","token":"","appBase":"https://meftah7.github.io/myhealthcare_v2/","sample":{"id":"myhealth-sample-lab-report","file":"myhealth-sample-lab-report.pdf","pdf":"assets/samples/myhealth-sample-lab-report.pdf"},"pdfjs":"vendor/pdfjs-4.10.38/pdf.min.js","pdfWorker":"vendor/pdfjs-4.10.38/pdf.worker.min.js"};
// Reads the bundled fictional sample lab report.
//
// One parser, two places: the gateway builds its trusted text fixture from
// it at build time (tools/generate_demo_sample.mjs), and the MyHealth website
// bundles an identical copy to read the same PDF in the visitor's browser.
// Both work from pdf.js text positions, so every fact carries the page number
// pdf.js reports for it — never a page guessed from the text.
//
// Plain ES module with no imports: the website build strips `export` and
// concatenates it into its browser bundle.

const SAMPLE_REPORT_PARSER_VERSION = 1;

const LINE_TOLERANCE = 3;  // points: items this close vertically share a line
const CELL_GAP = 4;        // points: smaller horizontal gaps join one cell

/** pdf.js document → [{page, lines: [{text, cells: [{x, text}]}]}]. */
async function readPdfLines(doc) {
  const pages = [];
  for (let number = 1; number <= doc.numPages; number++) {
    const page = await doc.getPage(number);
    const content = await page.getTextContent();
    const items = content.items
      .filter(item => typeof item.str === 'string' && item.str.trim())
      .map(item => ({ x: item.transform[4], y: item.transform[5], width: item.width || 0, text: item.str }))
      .sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const item of items) {
      let line = lines.find(l => Math.abs(l.y - item.y) <= LINE_TOLERANCE);
      if (!line) lines.push(line = { y: item.y, items: [] });
      line.items.push(item);
    }
    lines.sort((a, b) => b.y - a.y);
    pages.push({
      page: number,
      lines: lines.map(line => {
        const cells = [];
        for (const item of line.items.sort((a, b) => a.x - b.x)) {
          const last = cells.at(-1);
          if (last && item.x - last.end < CELL_GAP) {
            last.text += (item.x - last.end > 0.5 ? ' ' : '') + item.text;
            last.end = item.x + item.width;
          } else {
            cells.push({ x: Math.round(item.x * 10) / 10, end: item.x + item.width, text: item.text });
          }
        }
        const clean = cells.map(c => ({ x: c.x, text: c.text.replace(/\s+/g, ' ').trim() })).filter(c => c.text);
        return { text: clean.map(c => c.text).join(' '), cells: clean };
      }).filter(line => line.text),
    });
  }
  return pages;
}

const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'result';

/**
 * Lines → the report's printed facts. Nothing is inferred: a field is
 * absent when the PDF does not print it.
 */
function parseSampleReport(pages) {
  const report = { title: null, subtitle: null, reportDate: null, sampleCode: null, results: [], notes: [], pageCount: pages.length };
  const keys = new Set();
  for (const { page, lines } of pages) {
    let resultX = null;
    let inNotes = false;
    for (const line of lines) {
      const { text, cells } = line;
      if (/^page \d+ of \d+$/i.test(cells.at(-1)?.text ?? '')) { inNotes = false; continue; }
      let match;
      if ((match = text.match(/^report date\s*:\s*(.+)$/i))) {
        report.reportDate ??= { value: match[1].trim(), page };
        continue;
      }
      if ((match = text.match(/^sample id\s*:\s*(.+)$/i))) {
        report.sampleCode ??= { value: match[1].trim(), page };
        continue;
      }
      if (cells.length >= 2 && /^test$/i.test(cells[0].text) && /^result$/i.test(cells.at(-1).text)) {
        resultX = cells.at(-1).x;
        inNotes = false;
        continue;
      }
      if (resultX !== null && cells.length >= 2 && cells.at(-1).x >= resultX - 2) {
        const label = cells.filter(c => c.x < resultX - 2).map(c => c.text).join(' ').trim();
        const printed = cells.filter(c => c.x >= resultX - 2).map(c => c.text).join(' ').trim();
        if (label && printed) {
          const number = printed.match(/^([<>]?\d+(?:[.,]\d+)?)\s*(.*)$/);
          let key = slug(label);
          for (let i = 2; keys.has(key); i++) key = `${slug(label)}_${i}`;
          keys.add(key);
          report.results.push({ key, label, value: number ? number[1] : printed, unit: number ? number[2].trim() : '', text: printed, page });
          continue;
        }
      }
      resultX = null;
      if (/^(?:report )?notes?$/i.test(text)) { inNotes = true; continue; }
      if (inNotes) { report.notes.push({ text, page }); continue; }
      if (!report.title && /\breport\b/i.test(text)) { report.title = { value: text, page }; continue; }
      if (report.title && !report.subtitle && !report.reportDate && !report.sampleCode) {
        report.subtitle = { value: text, page };
      }
    }
  }
  return report;
}

/** Every printed fact by field id, with its page. */
function reportFacts(report) {
  const facts = new Map();
  const add = (field, label, value, unit, page) => facts.set(field, { field, label, value, unit, text: unit ? `${value} ${unit}` : value, page });
  if (report.title) add('title', 'Report title', report.title.value, '', report.title.page);
  if (report.reportDate) add('report_date', 'Report date', report.reportDate.value, '', report.reportDate.page);
  if (report.sampleCode) add('sample_code', 'Sample ID', report.sampleCode.value, '', report.sampleCode.page);
  for (const r of report.results) add(`result:${r.key}`, r.label, r.value, r.unit, r.page);
  report.notes.forEach((note, i) => add(`note:${i}`, 'Report note', note.text, '', note.page));
  return facts;
}

/** The questions a visitor may ask about this report. */
function reportIntents(report) {
  const intents = ['summary'];
  if (report.results.length) intents.push('results');
  if (report.reportDate) intents.push('report_date');
  if (report.sampleCode) intents.push('sample_code');
  intents.push('notes');
  for (const r of report.results) intents.push(`result:${r.key}`);
  return intents;
}

/** The facts an answer to [intent] must contain. */
function requiredFacts(report, intent) {
  const results = report.results.map(r => `result:${r.key}`);
  switch (intent) {
    case 'summary': return [...(report.reportDate ? ['report_date'] : []), ...results];
    case 'results': return results;
    case 'report_date': return report.reportDate ? ['report_date'] : [];
    case 'sample_code': return report.sampleCode ? ['sample_code'] : [];
    case 'notes': return report.notes.map((_, i) => `note:${i}`);
    default: return intent.startsWith('result:') && results.includes(intent) ? [intent] : [];
  }
}

// MyHealth AI gateway client for the public website chat.
//
// Only three requests ever leave the browser:
//   GET  /v1/health                                  readiness (no body)
//   POST /v1/care-guide         {topic, lang}        approved MyHealth help topics
//   POST /v1/demo/sample-answer {sampleId, intent, lang}  the bundled fictional sample
// Typed messages, conversation history, PDF bytes and report text are never sent.
// The client token is a public installation token that identifies this website
// build to the gateway; it does not identify a visitor or a patient.

const GATEWAY_TIMEOUTS = { health: 45000, answer: 35000 };

class GatewayFailure extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

const gatewayFailureText = {
  unreachable: 'Could not reach the MyHealth AI service.',
  timeout: 'The MyHealth AI service took too long to answer.',
  unauthorized: 'The MyHealth AI service did not recognise this website.',
  origin: 'The MyHealth AI service has not allowed this website address yet.',
  rate_limited: 'The MyHealth AI service is busy. Try again in a minute.',
  unavailable: 'DeepSeek is not available right now.',
  invalid: 'DeepSeek could not give an answer that matches the report.',
  failed: 'The MyHealth AI service could not answer.'
};

function gatewayKind(status, code) {
  if (status === 401) return 'unauthorized';
  if (status === 403 && code === 'origin_not_allowed') return 'origin';
  if (status === 429 || code === 'provider_busy') return 'rate_limited';
  if (status === 504 || code === 'provider_timeout') return 'timeout';
  if (code === 'invalid_reply') return 'invalid';
  if (status === 503) return 'unavailable';
  return 'failed';
}

function createGatewayClient(config) {
  const origin = config.gateway;
  const token = config.token;
  const enabled = Boolean(origin && token && window.location.protocol !== 'file:');

  async function call(path, body, timeoutMs, signal) {
    if (!enabled) throw new GatewayFailure('unavailable', gatewayFailureText.unavailable);
    const timer = AbortSignal.timeout(timeoutMs);
    const combined = signal && AbortSignal.any ? AbortSignal.any([signal, timer]) : timer;
    let response;
    try {
      response = await fetch(new URL(path, origin), {
        method: body ? 'POST' : 'GET',
        mode: 'cors', credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: combined
      });
    } catch {
      if (signal?.aborted) throw new GatewayFailure('cancelled', 'Cancelled.');
      if (timer.aborted) throw new GatewayFailure('timeout', gatewayFailureText.timeout);
      throw new GatewayFailure('unreachable', gatewayFailureText.unreachable);
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const kind = gatewayKind(response.status, data?.code);
      throw new GatewayFailure(kind, gatewayFailureText[kind]);
    }
    if (!data || typeof data !== 'object') throw new GatewayFailure('failed', gatewayFailureText.failed);
    return data;
  }

  return {
    enabled,
    health: signal => call('/v1/health', null, GATEWAY_TIMEOUTS.health, signal),
    careGuide: (topic, lang, signal) => call('/v1/care-guide', { topic, lang }, GATEWAY_TIMEOUTS.answer, signal),
    sampleAnswer: (sampleId, intent, lang, signal) => call('/v1/demo/sample-answer', { sampleId, intent, lang }, GATEWAY_TIMEOUTS.answer, signal)
  };
}

// How the website chat recognises a question, decided in the browser.
//
// Emergencies, medical questions, help topics and navigation follow the
// MyHealth app's Care Navigator rules (lib/features/ai_chat/application/
// assistant_policy.dart and care_guide_policy.dart in Meftah7/myhealthcare_v2).
// The public demo adds allowlisted questions about the active fictional
// sample report. Only the resulting topic or intent id is ever sent.

const rx = (pattern, flags = 'i') => new RegExp(pattern, flags);
const isArabicText = text => /[؀-ۿ]/.test(text);

const EMERGENCY = [
  rx("\\b(this is|it'?s|it is|i'?m having|i am having|having|we have|there'?s|there is) an? (medical )?emergency\\b"),
  rx('^\\s*(help[\\s!,.]*)?emergency([\\s!,.]*help)?[\\s!.]*$'),
  rx('\\b(call|need|send) an ambulance\\b'),
  rx("\\bi (can'?t|cannot) breathe\\b"),
  rx("\\bi'?m (choking|having a heart attack|having a stroke|having a seizure|bleeding heavily|overdosing)\\b"),
  rx('\\bi am (choking|having a heart attack|having a stroke|having a seizure|bleeding heavily|overdosing)\\b'),
  rx('\\b(kill|hurt) myself\\b|\\bsuicid'),
  /حالة طارئة|حالة طوارئ|أحتاج إسعاف|احتاج اسعاف|اطلبوا الإسعاف|لا (أستطيع|استطيع) التنفس|(أنتحر|انتحر|انتحار)/
];
const isEmergencyStatement = text => EMERGENCY.some(r => r.test(text));

// Medical vocabulary (subset of the app's stems) — symptoms, conditions, medicines.
const MEDICAL_STEMS = ['symptom', 'pain', 'ache', 'hurt', 'fever', 'cough', 'rash', 'itch', 'dizz', 'nause', 'vomit', 'diarrh', 'constipat', 'headache', 'migrain', 'bleed', 'swell', 'swollen', 'fatigue', 'tired', 'faint', 'infect', 'virus', 'bacteri', 'covid', 'influenza', 'disease', 'illness', 'diagnos', 'cancer', 'tumor', 'tumour', 'diabet', 'anemi', 'anaemi', 'hypertens', 'asthma', 'arthrit', 'depress', 'anxiety', 'thyroid', 'kidney', 'liver', 'pregnan', 'treatment', 'therap', 'surgery', 'drug', 'capsule', 'dosage', 'antibiot', 'paracetamol', 'ibuprofen', 'aspirin', 'insulin', 'metformin', 'supplement', 'vitamin', 'medic', 'prescri', 'allerg', 'vaccin', 'pill', 'tablet', 'diet', 'exercis'];
const MEDICAL_WORDS = new Set(['flu', 'ill', 'sick', 'heart', 'chest', 'cure', 'dose', 'doses', 'treat', 'sore', 'cold']);
const AR_MEDICAL = /اعراض|أعراض|ألم|الم|وجع|حمى|حرارة|سعال|صداع|دوخة|غثيان|إسهال|نزيف|تعب|مرض|سكري|سرطان|فقر الدم|أنيميا|تشخيص|علاج|دواء|أدوية|حبوب|جرعة|حامل|إنسولين|فيتامين|مكملات/;
const medicalTerms = text => {
  const lower = text.toLowerCase().replace(/\b(medical|health) (records?|reports?|documents?|appointments?|app|team)\b/g, ' ');
  const words = lower.match(/[a-z0-9]+/g) ?? [];
  const found = MEDICAL_STEMS.filter(stem => words.some(w => w.startsWith(stem)));
  for (const w of words) if (MEDICAL_WORDS.has(w)) found.push(w);
  if (AR_MEDICAL.test(text)) found.push('ar');
  return found;
};

const INTERPRET = rx("\\b(mean|means|meaning|indicat\\w*|interpret\\w*|normal|abnormal|serious|dangerous|danger|worr\\w*|concerning|good|bad|ok|okay|fine|healthy|too (high|low)|high|low|elevated|is (it|this|that|mine) (high|low|ok|okay|fine|good|bad)|why (is|are) .* (high|low))\\b");
const AR_INTERPRET = /معنى|يعني|تعني|طبيعي|طبيعية|خطير|خطيرة|خطر|مقلق|أقلق|اقلق|مرتفع|منخفض|عالي|سيء|جيد/;
const ADVICE = rx("\\b(should i|shall i|can i (take|use|eat|drink|stop|start|skip)|could i|do i need|is it (safe|ok|okay|fine|bad|good)|how (much|many|often) (should|can|do)|what (should|can) i (do|take|eat)|recommend\\w*|advi[cs]e|suggest\\w*|ok to|okay to|what to do|get better|go to (the )?(hospital|er|emergency room|doctor))\\b");
const AR_ADVICE = /هل (يجب|ينبغي|لازم|علي|أحتاج|احتاج|يمكنني|أستطيع|استطيع)|أنصح|انصح|نصيحة|ماذا (أفعل|افعل|أتناول|اتناول|آكل|اكل)|كم (حبة|جرعة)/;
const MEDICINE = rx('\\b(medic\\w*|drugs?|pills?|tablets?|dose|doses|dosage|antibiotic\\w*|paracetamol|ibuprofen|aspirin|insulin|metformin|supplements?|vitamins?)\\b|دواء|أدوية|ادوية|حبوب|جرعة');
const asksInterpretation = text => INTERPRET.test(text) || (isArabicText(text) && AR_INTERPRET.test(text));
const asksAdvice = text => ADVICE.test(text) || (isArabicText(text) && AR_ADVICE.test(text));

const PRIVACY = rx('deep\\s*seek|ديب\\s*سيك|\\b(?:send|sent|share|shared|upload|uploaded|privacy|private|store|stored|save|saved)\\b.{0,60}\\b(?:ai|provider|server|data|messages?|questions?|pdf|report)\\b');
const SMALL_TALK = rx('^\\s*(hi|hello|hey|hiya|good (morning|afternoon|evening)|thanks|thank you|thx|ok|okay|cool|great|bye)\\b[\\s!.,]*(there|so much|a lot)?[\\s!.,]*$|^\\s*(مرحبا|مرحبًا|اهلا|أهلا|السلام عليكم|شكرا|شكرًا|تمام|حسنا|حسنًا)[\\s!.,؟]*$');

// --- MyHealth help topics (care_guide_policy.dart: appGuideTopic) ------------
const GUIDE_TOPIC_ACTION = {
  bookAppointment: 'book_appointment', manageAppointment: 'open_appointment_history', viewRecords: 'open_records',
  messageCareTeam: 'open_messages', viewPayments: 'open_payments', viewDocuments: 'open_sick_leave'
};
function appGuideTopic(text) {
  if (!rx('\\b(?:myhealth|how (?:do|can|to)|where (?:do|can|is|are)|open|show me|go to|take me to|i want to|need to)\\b|كيف|أين|وين|افتح|أرني|أريد|اريد').test(text)) return null;
  if (rx('\\b(?:appointments?|book(?:ing)? (?:a |an )?(?:visit|doctor)|reschedule|see a doctor)\\b|موعد|مواعيد|حجز زيارة').test(text)) {
    return rx('\\bbook(?:ing)?\\b|احجز|أحجز|حجز').test(text) ? 'bookAppointment' : 'manageAppointment';
  }
  for (const [topic, pattern] of [
    ['messageCareTeam', '\\bmessage(?:s| my| the)?\\b|مراسلة|رسائل'],
    ['viewPayments', '\\b(?:invoice|payment|billing|bill)s?\\b|فاتورة|فواتير|مدفوعات'],
    ['viewDocuments', '\\bsick[ -]leave\\b|إجازة مرضية|الإجازات المرضية'],
    ['viewRecords', '\\b(?:health records?|records?|my (?:lab )?results)\\b|السجلات|نتائجي']
  ]) if (rx(pattern).test(text)) return topic;
  return null;
}
const isDirectGuideAction = text => rx('^\\s*(?:(?:please\\s+)?(?:open|show me|take me to|go to)\\b|(?:افتح|أرني|اذهب)(?:\\s|$))').test(text);

// Screens without a help topic (assistant_policy.dart: navigationRequests).
function navigationActions(text) {
  if (!rx('\\b(where|how (do|can) i|open|go to|take me|show me|find my|view my|i want to)\\b|أين|وين|افتح|اعرض|كيف').test(text)) return [];
  const actions = [];
  if (rx('\\b(my )?(medications?|medicines?|meds|prescriptions?)\\b|أدويتي|ادويتي|الأدوية|الادوية|وصفاتي').test(text)) actions.push('open_medications');
  if (rx('\\b(profile|password|personal (info|information|details)|my account|account settings|settings|language|dark mode|theme)\\b|ملفي|الملف الشخصي|كلمة المرور|الإعدادات|الاعدادات|اللغة').test(text)) actions.push('open_profile');
  return actions;
}

// --- Generic test definitions (care_guide_policy.dart: reportGuideTopic) ------
const DEFINITION_TOPICS = [
  ['hemoglobin', '\\b(?:ha?emoglobin|hgb)\\b|هيموغلوبين|هيموجلوبين'],
  ['hba1c', '\\bhba1c\\b|السكر التراكمي'],
  ['glucose', '\\b(?:blood )?glucose\\b|الجلوكوز|الغلوكوز'],
  ['creatinine', '\\bcreatinine\\b|الكرياتينين']
];
function definitionTopic(text) {
  const asks = rx('^\\s*(?:what (?:is|are) (?:a |an |the )?\\S+(?: test)?\\s*\\??$|what does (?:a |an |the )?.{1,35} (?:test )?measure|define\\b)|^\\s*(?:ما هو|ما هي|ما معنى|ماذا يقيس)').test(text);
  if (!asks || rx('\\b(?:my|result|value|level|reading|number|normal|high|low|report|sample)\\b|نتيجة|نتيجتي|قيمة|مستوى|التقرير|العينة').test(text)) return null;
  for (const [topic, pattern] of DEFINITION_TOPICS) if (rx(pattern).test(text)) return topic;
  return null;
}

// --- Questions about the active sample report --------------------------------
const RESULT_ALIASES = {
  hemoglobin: ['haemoglobin', 'hgb', 'hb', 'هيموغلوبين', 'هيموجلوبين', 'الهيموغلوبين', 'الهيموجلوبين', 'خضاب'],
  platelet: ['platelets', 'plt', 'الصفائح', 'صفائح', 'الصفيحات'],
  glucose: ['sugar', 'الجلوكوز', 'سكر'],
  cholesterol: ['الكوليسترول'], creatinine: ['الكرياتينين']
};
// Common tests, to say clearly when the sample does not list one.
const KNOWN_TESTS = [
  ['cholesterol', 'cholesterol', 'الكوليسترول'], ['glucose', 'blood glucose', 'سكر الدم'], ['hba1c', 'HbA1c', 'السكر التراكمي'],
  ['creatinine', 'creatinine', 'الكرياتينين'], ['vitamin', 'vitamin', 'الفيتامين'], ['ferritin', 'ferritin', 'الفيريتين'],
  ['iron', 'iron', 'الحديد'], ['white blood', 'white blood cells', 'خلايا الدم البيضاء'], ['wbc', 'white blood cells', 'خلايا الدم البيضاء'],
  ['red blood', 'red blood cells', 'خلايا الدم الحمراء'], ['sodium', 'sodium', 'الصوديوم'], ['potassium', 'potassium', 'البوتاسيوم'],
  ['tsh', 'TSH', 'هرمون الغدة الدرقية'], ['ldl', 'LDL', 'LDL'], ['hdl', 'HDL', 'HDL'], ['calcium', 'calcium', 'الكالسيوم']
];

function resultTerms(result) {
  const label = result.label.toLowerCase();
  const terms = new Set([label, ...label.split(/[^a-z0-9]+/).filter(w => w.length >= 5)]);
  for (const [stem, aliases] of Object.entries(RESULT_ALIASES)) if (label.includes(stem)) aliases.forEach(a => terms.add(a));
  return [...terms];
}
const mentions = (text, term) => /[؀-ۿ]/.test(term) ? text.includes(term) : rx(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`).test(text);

/** The report question [text] asks, given the parsed report; null if none. */
function reportIntent(text, report) {
  if (!report) return null;
  const lower = text.toLowerCase();
  const matched = report.results.filter(r => resultTerms(r).some(term => mentions(lower, term)));
  if (rx('\\b(summari[sz]e|summary|overview|what (?:does|is in) (?:this|the) (?:report|pdf|document|sample)(?: say| show| contain)?|explain (?:this|the) (?:report|pdf|document|sample)|tell me about (?:this|the) (?:report|pdf|sample))').test(text) || /لخص|لخّص|ملخص|اشرح التقرير|ماذا يقول التقرير/.test(text)) {
    return { intent: 'summary' };
  }
  if (matched.length === 1) return { intent: `result:${matched[0].key}` };
  if (matched.length > 1 || rx('\\b(all|which|what|list)\\b.{0,20}\\b(tests?|results?|values?)\\b|\\bresults?\\b.{0,15}\\b(report|sample|pdf)\\b').test(text) || /ما (هي )?النتائج|التحاليل|كل النتائج/.test(text)) {
    return { intent: 'results' };
  }
  if (rx('\\breference ranges?\\b|\\bnormal ranges?\\b|\\branges?\\b|\\bnotes?\\b').test(text) || /النطاق|المرجعي|ملاحظة/.test(text)) return { intent: 'notes' };
  if (rx('\\b(date|dated|when)\\b').test(text) || /تاريخ|متى/.test(text)) return { intent: 'report_date' };
  if (rx('\\bsample (id|number|code)\\b|\\b(report|sample) id\\b|\\bid\\b').test(text) || /رقم العينة|معرف العينة|رمز العينة/.test(text)) return { intent: 'sample_code' };
  for (const [term, en, ar] of KNOWN_TESTS) {
    if (mentions(lower, term) || (isArabicText(text) && text.includes(ar))) return { intent: 'not_listed', test: { en, ar } };
  }
  if (rx('\\b(report|pdf|document|sample|result|results|value|level)\\b').test(text) || /التقرير|النتيجة|العينة/.test(text)) return { intent: 'unknown' };
  return null;
}

/**
 * Decides how to answer [text]. Returns one of:
 *   {kind:'emergency'} {kind:'privacy'} {kind:'medical', medicine}
 *   {kind:'report', intent, test?} {kind:'definition', topic}
 *   {kind:'guide', topic, action, direct} {kind:'navigate', actions}
 *   {kind:'smalltalk'} {kind:'fallback'}
 */
function classifyQuestion(text, parsed) {
  const lang = isArabicText(text) ? 'ar' : 'en';
  const base = { lang };
  if (isEmergencyStatement(text)) return { ...base, kind: 'emergency' };
  if (PRIVACY.test(text)) return { ...base, kind: 'privacy' };
  const interpret = asksInterpretation(text);
  const advice = asksAdvice(text);
  const medicine = MEDICINE.test(text);
  // "Does the report list reference ranges?" is a document question, not interpretation.
  const rangeQuestion = rx('\\b(reference|normal) ranges?\\b').test(text) && !rx("\\b(my|is (it|this|that|mine)|am i|should)\\b").test(text);
  if ((interpret && !rangeQuestion) || advice) return { ...base, kind: 'medical', medicine };
  const report = reportIntent(text, parsed);
  const topic = appGuideTopic(text);
  if (topic && isDirectGuideAction(text)) return { ...base, kind: 'guide', topic, action: GUIDE_TOPIC_ACTION[topic], direct: true };
  const definition = definitionTopic(text);
  if (definition && parsed?.text && rx(DEFINITION_TOPICS.find(([t]) => t === definition)[1]).test(parsed.text)) {
    return { ...base, kind: 'definition', topic: definition };
  }
  if (report && report.intent !== 'unknown') return { ...base, kind: 'report', ...report };
  if (topic) return { ...base, kind: 'guide', topic, action: GUIDE_TOPIC_ACTION[topic], direct: false };
  const actions = navigationActions(text);
  if (actions.length) return { ...base, kind: 'navigate', actions };
  if (medicalTerms(text).length) return { ...base, kind: 'medical', medicine };
  if (report) return { ...base, kind: 'report', ...report };
  if (SMALL_TALK.test(text)) return { ...base, kind: 'smalltalk' };
  return { ...base, kind: 'fallback' };
}

// MyHealth AI Chat on the public website: one chat, opened from "Open AI chat".
//
// The bundled fictional sample PDF is read in the browser with pdf.js and is
// the source of truth for every answer about it. Report and help questions are
// answered by DeepSeek through the MyHealth gateway when it is available; each
// gateway answer is checked against this browser's own reading of the same PDF
// (same SHA-256, same printed values and pages) before it is shown. Otherwise
// the answer is built from the browser's reading and labelled "Read on this
// device". Visitor text never leaves the browser: only a topic or intent id.

const APP_ACTIONS = {
  book_appointment: { route: '/patient/book', en: 'Book an Appointment', ar: 'احجز موعدًا' },
  open_appointment_history: { route: '/patient/book/history', en: 'Open appointments', ar: 'فتح المواعيد' },
  open_records: { route: '/patient/timeline', en: 'Open Health Records', ar: 'فتح السجلات الصحية' },
  open_messages: { route: '/patient/home/messages', en: 'Message my doctor', ar: 'راسل طبيبك' },
  open_medications: { route: '/patient/timeline?view=medications', en: 'Open Medications', ar: 'فتح الأدوية' },
  open_sick_leave: { route: '/patient/timeline/documents', en: 'Open Documents', ar: 'فتح المستندات' },
  open_payments: { route: '/patient/home/billing', en: 'Open payments', ar: 'فتح المدفوعات' },
  open_profile: { route: '/patient/settings', en: 'Open My Profile', ar: 'فتح ملفي الشخصي' }
};

// The app's fixed navigation text (AssistantText.navigation) per action.
const NAV_TEXT = {
  book_appointment: ['Book an appointment to choose a clinic or doctor and a time that suits you.', 'احجز موعدًا لاختيار العيادة أو الطبيب والوقت المناسب لك.'],
  open_appointment_history: ['Open appointments to choose a visit.', 'افتح المواعيد لاختيار الزيارة.'],
  open_records: ['Open Records to view your saved reports.', 'افتح السجلات لعرض تقاريرك المحفوظة.'],
  open_messages: ['Open Messages to write to a doctor you have seen.', 'افتح الرسائل لمراسلة الأطباء الذين زرتهم.'],
  open_medications: ['Open Medications to see your current and past medicines.', 'افتح الأدوية لعرض أدويتك الحالية والسابقة.'],
  open_sick_leave: ['Open Documents to see and download your sick leave certificates.', 'افتح الإجازات المرضية لعرض شهاداتك وتنزيلها.'],
  open_payments: ['Open Payments to view invoices.', 'افتح المدفوعات لعرض الفواتير.'],
  open_profile: ['Open My Profile to update your details, password and preferences.', 'افتح ملفي الشخصي لتحديث بياناتك وكلمة المرور والتفضيلات.']
};

const TEXT = {
  en: {
    welcome: 'Hi! I am MyHealth AI. The sample report is open. Ask what it says, or how to use MyHealth.',
    emergency: 'If this is an emergency, call your local emergency number now (999 in Bahrain) or go to the nearest emergency department. This assistant cannot help in an emergency.',
    medical: 'I can explain what this sample report says and help you use MyHealth. I can’t answer medical questions or say what a result means for you. Please ask a doctor.',
    medicine: 'I can explain what this sample report says and help you use MyHealth. I can’t give advice about medicines or doses. Please ask a pharmacist or a doctor.',
    privacy: 'This demo reads the sample PDF in your browser. For a question, it sends only the sample name, the question type (for example “summary”) and the language to MyHealth’s AI service. That service asks DeepSeek using its own copy of the same fictional report. Your typed words, the PDF and the conversation are never sent.',
    smalltalk: 'Hello! Ask me about the sample report, or how to do something in MyHealth.',
    fallback: 'I can explain what the sample report says and help you use MyHealth. Try one of the suggested questions.',
    notFound: 'I couldn’t find that information in this document.',
    notListed: t => `This sample report does not list ${t}.`,
    lists: list => `It lists: ${list}.`,
    docError: 'I can’t read the sample report right now, so I can’t answer report questions yet. Use “Try again” on the report above.',
    guideDown: 'DeepSeek is not available for this answer. Try again.',
    fallbackNote: reason => `${reason} This answer was read from the PDF on this device.`,
    guideNote: reason => `${reason} This is MyHealth’s saved guide.`,
    mismatch: 'DeepSeek’s answer did not match the PDF, so this answer was read on this device.',
    appNote: 'Opens the MyHealth demo app. Choose the Patient demo to continue.'
  },
  ar: {
    welcome: 'مرحبًا! أنا مساعد ماي هيلث. تقرير العينة مفتوح. اسأل عمّا يذكره أو عن طريقة استخدام ماي هيلث.',
    emergency: 'إذا كانت هذه حالة طارئة، اتصل برقم الطوارئ المحلي الآن (999 في البحرين) أو توجّه إلى أقرب قسم طوارئ. لا يستطيع هذا المساعد المساعدة في حالات الطوارئ.',
    medical: 'يمكنني شرح ما يذكره تقرير العينة ومساعدتك في استخدام ماي هيلث، لكن لا يمكنني الإجابة عن الأسئلة الطبية أو شرح معنى النتيجة لك. يرجى سؤال الطبيب.',
    medicine: 'يمكنني شرح ما يذكره تقرير العينة ومساعدتك في استخدام ماي هيلث، لكن لا يمكنني تقديم نصائح عن الأدوية أو الجرعات. يرجى سؤال الصيدلي أو الطبيب.',
    privacy: 'يقرأ هذا العرض ملف PDF في متصفحك. عند السؤال يرسل فقط اسم العينة ونوع السؤال واللغة إلى خدمة ماي هيلث للذكاء الاصطناعي، والتي تسأل DeepSeek باستخدام نسختها من التقرير الخيالي نفسه. لا تُرسل كلماتك أو الملف أو المحادثة.',
    smalltalk: 'مرحبًا! اسألني عن تقرير العينة أو عن طريقة القيام بشيء في ماي هيلث.',
    fallback: 'يمكنني شرح ما يذكره تقرير العينة ومساعدتك في استخدام ماي هيلث. جرّب أحد الأسئلة المقترحة.',
    notFound: 'لم أجد هذه المعلومة في هذا المستند.',
    notListed: t => `لا يذكر تقرير العينة ${t}.`,
    lists: list => `يذكر: ${list}.`,
    docError: 'لا يمكنني قراءة تقرير العينة الآن، لذلك لا يمكنني الإجابة عن أسئلة التقرير بعد. استخدم «حاول مرة أخرى» على التقرير في الأعلى.',
    guideDown: 'DeepSeek غير متاح لهذه الإجابة. حاول مرة أخرى.',
    fallbackNote: reason => `${reason} تمت قراءة هذه الإجابة من ملف PDF على هذا الجهاز.`,
    guideNote: reason => `${reason} هذا هو الدليل المحفوظ في ماي هيلث.`,
    mismatch: 'لم تطابق إجابة DeepSeek ملف PDF، لذلك تمت قراءة هذه الإجابة على هذا الجهاز.',
    appNote: 'يفتح تطبيق ماي هيلث التجريبي. اختر حساب المريض التجريبي للمتابعة.'
  }
};

const LABELS = {
  deepseek: ['DeepSeek', 'DeepSeek'],
  saved: ['DeepSeek · saved answer', 'DeepSeek · إجابة محفوظة'],
  device: ['Read on this device', 'مقروء على هذا الجهاز'],
  guide: ['MyHealth guide', 'دليل ماي هيلث']
};

// --- Reading the sample PDF --------------------------------------------------

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

let pdfjsModule;
async function readSamplePdf(config, signal) {
  const url = new URL(config.sample.pdf, document.baseURI);
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : signal });
  } catch {
    if (signal.aborted) throw Object.assign(new Error('cancelled'), { cancelled: true });
    throw new Error('The sample PDF could not be downloaded. Check your connection.');
  }
  if (!response.ok) throw new Error(`The sample PDF could not be found (HTTP ${response.status}).`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const sha256 = await sha256Hex(bytes);
  try {
    pdfjsModule ??= await import(new URL(config.pdfjs, document.baseURI).href);
    pdfjsModule.GlobalWorkerOptions.workerSrc = new URL(config.pdfWorker, document.baseURI).href;
    const doc = await pdfjsModule.getDocument({ data: bytes, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise;
    try {
      const pages = await readPdfLines(doc);
      const report = parseSampleReport(pages);
      if (!report.title || !report.results.length) throw new Error('no rows');
      return { sha256, report, facts: reportFacts(report), pages, results: report.results, text: pages.flatMap(p => p.lines.map(l => l.text)).join('\n') };
    } finally {
      doc.destroy();
    }
  } catch (error) {
    if (signal.aborted) throw Object.assign(new Error('cancelled'), { cancelled: true });
    throw new Error('The sample PDF could not be read on this device.');
  }
}

// --- Answers built from this browser's reading of the PDF --------------------

function localReportAnswer(doc, intent, lang, test) {
  const t = TEXT[lang];
  const { report, facts } = doc;
  const fact = field => facts.get(field);
  const results = report.results;
  const join = (items, sep) => items.join(sep);
  const listResults = sep => join(results.map(r => `${r.label}: ${r.text}`), sep);
  const allPages = fields => fields.map(f => fact(f)).filter(Boolean);
  const resultFields = results.map(r => `result:${r.key}`);
  const ar = lang === 'ar';
  switch (intent) {
    case 'summary': {
      const parts = ar
        ? [`هذا تقرير عينة خيالي بعنوان «${report.title.value}».`, report.reportDate && `تاريخ التقرير: ${report.reportDate.value}.`, report.sampleCode && `رقم العينة: ${report.sampleCode.value}.`, `يذكر ${results.length} نتائج: ${listResults('؛ ')}.`, ...report.notes.map(n => `ملاحظة التقرير: «${n.text}»`)]
        : [`This is a fictional sample report: “${report.title.value}”.`, report.reportDate && `Report date: ${report.reportDate.value}.`, report.sampleCode && `Sample ID: ${report.sampleCode.value}.`, `It lists ${results.length} result${results.length === 1 ? '' : 's'}: ${listResults('; ')}.`, ...report.notes.map(n => `Report note: “${n.text}”`)];
      return { text: parts.filter(Boolean).join(' '), citations: allPages(['title', 'report_date', 'sample_code', ...resultFields, ...report.notes.map((_, i) => `note:${i}`)]) };
    }
    case 'results':
      return { text: ar ? `يذكر التقرير ${results.length} نتائج: ${listResults('؛ ')}.` : `The report lists ${results.length} result${results.length === 1 ? '' : 's'}: ${listResults('; ')}.`, citations: allPages(resultFields) };
    case 'report_date':
      return report.reportDate ? { text: ar ? `تاريخ التقرير هو ${report.reportDate.value}.` : `The report date is ${report.reportDate.value}.`, citations: allPages(['report_date']) } : { text: t.notFound, citations: [] };
    case 'sample_code':
      return report.sampleCode ? { text: ar ? `رقم العينة هو ${report.sampleCode.value}.` : `The sample ID is ${report.sampleCode.value}.`, citations: allPages(['sample_code']) } : { text: t.notFound, citations: [] };
    case 'notes':
      return report.notes.length
        ? { text: ar ? `تقول ملاحظة التقرير: «${report.notes.map(n => n.text).join(' ')}»` : `The report note says: “${report.notes.map(n => n.text).join(' ')}”`, citations: allPages(report.notes.map((_, i) => `note:${i}`)) }
        : { text: t.notFound, citations: [] };
    case 'not_listed':
      return { text: `${t.notListed(ar ? test.ar : test.en)} ${t.lists(join(results.map(r => r.label), ar ? '، ' : ', '))}`, citations: allPages(resultFields) };
    case 'unknown':
      return { text: `${t.notFound} ${t.lists(join(results.map(r => r.label), ar ? '، ' : ', '))}`, citations: allPages(resultFields) };
    default: {
      const r = fact(intent);
      return r ? { text: ar ? `يذكر التقرير أن نتيجة ${r.label} هي ${r.text}.` : `The report lists ${r.label} as ${r.text}.`, citations: [r] } : { text: t.notFound, citations: [] };
    }
  }
}

/** A gateway answer, accepted only if it matches this browser's PDF reading. */
function checkedGatewayAnswer(data, doc, config, intent) {
  if (data.sampleId !== config.sample.id || data.intent !== intent || data.sha256 !== doc.sha256) return null;
  if (typeof data.answer !== 'string' || !data.answer.trim() || data.answer.length > 800 || /https?:\/\/|www\./i.test(data.answer)) return null;
  if (!Array.isArray(data.citations)) return null;
  const citations = [];
  for (const c of data.citations) {
    const local = doc.facts.get(c?.field);
    if (!local || local.page !== c.page || local.text !== c.text) return null;
    citations.push(local);
  }
  const squash = s => s.replace(/\s+/g, ' ');
  for (const field of requiredFacts(doc.report, intent)) {
    if (!citations.some(c => c.field === field)) return null;
    if (!field.startsWith('note:') && !squash(data.answer).includes(squash(doc.facts.get(field).text))) return null;
  }
  return { text: data.answer.trim(), citations, saved: data.source === 'cache' };
}

// --- The chat ------------------------------------------------------------------

function initPatientChat(root, config) {
  const section = root.querySelector('#patient-chat');
  const preview = root.querySelector('#patient-preview');
  const openers = [...root.querySelectorAll('[data-chat-open]')];
  if (!section || !preview || section.dataset.mounted) return null;
  section.dataset.mounted = 'true';
  const $ = selector => section.querySelector(selector);
  const shell = $('.mh-chat-shell');
  const log = $('[data-chat-log]');
  const form = $('[data-chat-form]');
  const input = $('#mh-input');
  const send = $('[data-chat-send]');
  const announcer = $('[data-chat-announce]');
  const gatewayLine = $('[data-chat-gateway]');
  const docTitle = $('[data-doc-title]');
  const docState = $('[data-doc-state]');
  const docRetry = $('[data-doc-retry]');
  const suggestions = [...section.querySelectorAll('[data-chat-suggest] button')];
  const phone = window.matchMedia('(max-width: 760px)');
  const gateway = createGatewayClient(config);

  const state = { open: false, messages: [], busy: false, doc: { status: 'idle' }, gateway: { status: gateway.enabled ? 'idle' : 'off' }, session: 0 };
  let docPromise = null;
  let docAbort = null;
  let answerAbort = null;
  let lastFocus = null;
  let ids = 0;

  const announce = text => { announcer.textContent = ''; window.setTimeout(() => { announcer.textContent = text; }, 30); };
  const appHref = id => `${config.appBase}#${APP_ACTIONS[id].route}`;

  // --- Status lines ---
  function renderGateway() {
    const g = state.gateway;
    const text = {
      off: 'Answers are read on this device · DeepSeek is not connected on this page',
      idle: 'DeepSeek: not checked yet',
      checking: 'Checking DeepSeek…',
      waking: 'Waking up the MyHealth AI service (this can take up to a minute)…',
      ready: 'DeepSeek connected',
      guideOnly: 'DeepSeek connected for MyHealth help · report answers are read on this device',
      unavailable: `DeepSeek unavailable · answers are read on this device${g.reason ? ` (${g.reason})` : ''}`
    }[g.status];
    gatewayLine.textContent = text;
    gatewayLine.dataset.state = g.status;
  }
  function renderDoc() {
    const d = state.doc;
    docTitle.textContent = d.status === 'ready' ? d.data.report.title.value : config.sample.file;
    docState.textContent = {
      idle: 'Not opened yet', loading: 'Reading the PDF on this device…',
      ready: d.status === 'ready' ? `PDF · ${d.data.report.pageCount} page${d.data.report.pageCount === 1 ? '' : 's'} · read on this device` : '',
      error: d.error
    }[d.status];
    docState.dataset.state = d.status;
    docRetry.hidden = d.status !== 'error';
  }

  // --- Messages ---
  function add(message) {
    const item = { id: ++ids, ...message };
    state.messages.push(item);
    renderMessages();
    return item;
  }
  function replace(item, next) {
    Object.assign(item, next);
    renderMessages();
  }
  function messageNode(m) {
    const el = document.createElement('div');
    el.className = `mh-msg ${m.role}${m.alert ? ' alert' : ''}${m.pending ? ' pending' : ''}`;
    el.dataset.id = m.id;
    if (m.lang === 'ar') { el.dir = 'rtl'; el.lang = 'ar'; }
    const who = document.createElement('span');
    who.className = 'sr-only';
    who.textContent = m.role === 'user' ? 'You said: ' : 'MyHealth AI: ';
    const text = document.createElement('p');
    text.textContent = m.text;
    el.append(who, text);
    if (m.label) {
      const label = document.createElement('span');
      label.className = `mh-source ${m.label}`;
      label.textContent = LABELS[m.label][m.lang === 'ar' ? 1 : 0];
      el.prepend(label);
    }
    if (m.citations?.length) {
      const pages = [...new Set(m.citations.map(c => c.page))].sort((a, b) => a - b);
      const cite = document.createElement('p');
      cite.className = 'mh-cite';
      cite.textContent = m.lang === 'ar' ? `المصدر: ملف PDF للعينة، صفحة ${pages.join('، ')}` : `Source: sample PDF, page${pages.length > 1 ? 's' : ''} ${pages.join(', ')}`;
      el.append(cite);
    }
    if (m.note) {
      const note = document.createElement('p');
      note.className = 'mh-note';
      note.textContent = m.note;
      el.append(note);
    }
    if (m.actions?.length || m.retry) {
      const row = document.createElement('div');
      row.className = 'mh-actions';
      for (const id of m.actions ?? []) {
        const a = document.createElement('a');
        a.className = 'mh-action';
        a.href = appHref(id);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.dataset.action = id;
        a.textContent = APP_ACTIONS[id][m.lang === 'ar' ? 'ar' : 'en'];
        const hint = document.createElement('span');
        hint.className = 'sr-only';
        hint.textContent = ` (${TEXT[m.lang === 'ar' ? 'ar' : 'en'].appNote} Opens in a new tab.)`;
        a.append(hint);
        row.append(a);
      }
      if (m.retry) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mh-retry';
        b.textContent = m.lang === 'ar' ? 'أعد المحاولة مع DeepSeek' : 'Retry with DeepSeek';
        b.disabled = state.busy;
        b.addEventListener('click', () => retry(m));
        row.append(b);
      }
      el.append(row);
      if (m.actions?.length) {
        const note = document.createElement('p');
        note.className = 'mh-app-note';
        note.textContent = TEXT[m.lang === 'ar' ? 'ar' : 'en'].appNote;
        el.append(note);
      }
    }
    return el;
  }
  function renderMessages() {
    log.replaceChildren(...state.messages.map(messageNode));
    log.scrollTop = log.scrollHeight;
    send.disabled = state.busy;
    for (const b of suggestions) b.disabled = state.busy;
  }

  // --- Document session ---
  function loadDocument() {
    if (state.doc.status === 'ready') return Promise.resolve(state.doc.data);
    if (docPromise) return docPromise;
    docAbort = new AbortController();
    const session = state.session;
    state.doc = { status: 'loading' };
    renderDoc();
    announce('Reading the sample report.');
    docPromise = readSamplePdf(config, docAbort.signal).then(data => {
      if (session !== state.session) throw Object.assign(new Error('cancelled'), { cancelled: true });
      state.doc = { status: 'ready', data };
      renderDoc();
      announce(`Sample report ready: ${data.report.title.value}.`);
      return data;
    }, error => {
      if (!error.cancelled && session === state.session) {
        state.doc = { status: 'error', error: error.message };
        renderDoc();
        announce(error.message);
      }
      throw error;
    }).finally(() => { docPromise = null; });
    return docPromise;
  }

  // --- Gateway readiness ---
  let wakeTimer;
  async function checkGateway() {
    if (!gateway.enabled || ['checking', 'waking', 'ready', 'guideOnly'].includes(state.gateway.status)) return;
    state.gateway = { status: 'checking' };
    renderGateway();
    wakeTimer = window.setTimeout(() => { if (state.gateway.status === 'checking') { state.gateway = { status: 'waking' }; renderGateway(); } }, 6000);
    try {
      const health = await gateway.health();
      state.gateway = health.ready && health.demoSample ? { status: 'ready' } : health.ready && health.careGuide ? { status: 'guideOnly' } : { status: 'unavailable', reason: 'not configured' };
    } catch (error) {
      state.gateway = { status: 'unavailable', reason: error.message.replace(/\.$/, '') };
    } finally {
      window.clearTimeout(wakeTimer);
      renderGateway();
    }
  }
  const gatewayFor = kind => (kind === 'sample' ? state.gateway.status === 'ready' : ['ready', 'guideOnly'].includes(state.gateway.status)) || ['idle', 'checking', 'waking'].includes(state.gateway.status) && gateway.enabled;

  // --- Answering ---
  async function answerReport(q, pending) {
    const t = TEXT[q.lang];
    let doc;
    try {
      doc = await loadDocument();
    } catch (error) {
      if (error.cancelled) return;
      replace(pending, { pending: false, text: t.docError, label: 'guide' });
      return;
    }
    const local = localReportAnswer(doc, q.intent, q.lang, q.test);
    const allowlisted = q.intent !== 'not_listed' && q.intent !== 'unknown';
    if (!allowlisted || !gatewayFor('sample')) {
      const reason = allowlisted && gateway.enabled && state.gateway.status !== 'off' ? (state.gateway.status === 'guideOnly' ? 'DeepSeek report answers are not connected yet.' : 'DeepSeek is unavailable.') : null;
      replace(pending, { pending: false, text: local.text, citations: local.citations, label: 'device', note: reason ? t.fallbackNote(reason) : undefined, retry: reason ? { kind: 'sample', q } : undefined });
      return;
    }
    await checkGateway();
    try {
      answerAbort = new AbortController();
      if (state.gateway.status !== 'ready') throw new GatewayFailure('unavailable', state.gateway.status === 'guideOnly' ? 'DeepSeek report answers are not connected yet.' : gatewayFailureText.unavailable);
      const data = await gateway.sampleAnswer(config.sample.id, q.intent, q.lang, answerAbort.signal);
      const checked = checkedGatewayAnswer(data, doc, config, q.intent);
      if (!checked) {
        replace(pending, { pending: false, text: local.text, citations: local.citations, label: 'device', note: t.mismatch, retry: { kind: 'sample', q } });
        return;
      }
      replace(pending, { pending: false, text: checked.text, citations: checked.citations, label: checked.saved ? 'saved' : 'deepseek', note: undefined, retry: undefined });
    } catch (error) {
      if (error.kind === 'cancelled') return;
      replace(pending, { pending: false, text: local.text, citations: local.citations, label: 'device', note: t.fallbackNote(error.message), retry: { kind: 'sample', q } });
    }
  }

  async function answerGuide(q, pending) {
    const t = TEXT[q.lang];
    const actions = q.action ? [q.action] : [];
    const saved = q.action ? NAV_TEXT[q.action][q.lang === 'ar' ? 1 : 0] : null;
    if (!gatewayFor('guide')) {
      replace(pending, saved
        ? { pending: false, text: saved, label: 'guide', actions }
        : { pending: false, text: t.guideDown, label: 'guide', retry: { kind: 'guide', q } });
      return;
    }
    await checkGateway();
    try {
      answerAbort = new AbortController();
      if (!['ready', 'guideOnly'].includes(state.gateway.status)) throw new GatewayFailure('unavailable', gatewayFailureText.unavailable);
      const data = await gateway.careGuide(q.topic, q.lang, answerAbort.signal);
      if (typeof data.answer !== 'string' || !data.answer.trim() || /https?:\/\/|www\./i.test(data.answer) || !['deepseek', 'cache'].includes(data.source)) {
        throw new GatewayFailure('invalid', gatewayFailureText.invalid);
      }
      replace(pending, { pending: false, text: data.answer.trim(), label: data.source === 'cache' ? 'saved' : 'deepseek', actions, note: undefined, retry: undefined });
    } catch (error) {
      if (error.kind === 'cancelled') return;
      replace(pending, saved
        ? { pending: false, text: saved, label: 'guide', actions, note: t.guideNote(error.message), retry: { kind: 'guide', q } }
        : { pending: false, text: t.guideDown, label: 'guide', note: error.message, retry: { kind: 'guide', q } });
    }
  }

  async function respond(q, pending) {
    const t = TEXT[q.lang];
    const ar = q.lang === 'ar';
    const done = next => replace(pending, { pending: false, ...next });
    switch (q.kind) {
      case 'emergency': return done({ text: t.emergency, label: 'guide', alert: true });
      case 'privacy': return done({ text: t.privacy, label: 'guide' });
      case 'medical': return done({ text: q.medicine ? t.medicine : t.medical, label: 'guide', actions: ['book_appointment'] });
      case 'report': return answerReport(q, pending);
      case 'definition': return answerGuide({ ...q, action: null }, pending);
      case 'guide':
        if (q.direct) return done({ text: NAV_TEXT[q.action][ar ? 1 : 0], label: 'guide', actions: [q.action] });
        return answerGuide(q, pending);
      case 'navigate': return done({ text: q.actions.map(a => NAV_TEXT[a][ar ? 1 : 0]).join(' '), label: 'guide', actions: q.actions });
      case 'smalltalk': return done({ text: t.smalltalk, label: 'guide' });
      default: return done({ text: t.fallback, label: 'guide' });
    }
  }

  async function ask(raw) {
    const text = raw.trim().slice(0, 500);
    if (!text || state.busy) return false;
    const session = state.session;
    add({ role: 'user', text, lang: /[؀-ۿ]/.test(text) ? 'ar' : 'en' });
    const parsed = state.doc.status === 'ready' ? state.doc.data : null;
    let q = classifyQuestion(text, parsed);
    state.busy = true;
    const pending = add({ role: 'assistant', text: q.lang === 'ar' ? 'جارٍ الإجابة…' : 'Answering…', pending: true, lang: q.lang });
    announce(q.lang === 'ar' ? 'جارٍ الإجابة.' : 'MyHealth AI is answering.');
    try {
      // Asked while the PDF is still being read: wait for it, then decide.
      if (!parsed && ['report', 'fallback'].includes(q.kind)) {
        try {
          q = classifyQuestion(text, await loadDocument());
        } catch {
          // The PDF could not be read: a report-like question gets the readable error.
          if (/report|pdf|result|sample|summar|test|تقرير|نتيج|عينة|لخص/i.test(text)) q = { ...q, kind: 'report', intent: 'unknown' };
        }
        if (session !== state.session) return true;
      }
      await respond(q, pending);
    } finally {
      if (session === state.session) {
        state.busy = false;
        renderMessages();
        const last = state.messages.at(-1);
        if (last?.role === 'assistant' && !last.pending) announce(`${last.label ? LABELS[last.label][0] + ': ' : ''}${last.text}`);
      }
    }
    return true;
  }

  async function retry(message) {
    if (state.busy || !message.retry) return;
    const { q } = message.retry;
    if (['unavailable'].includes(state.gateway.status)) state.gateway = { status: 'idle' };
    state.busy = true;
    replace(message, { pending: true, text: q.lang === 'ar' ? 'جارٍ الإجابة…' : 'Answering…', note: undefined, retry: undefined, citations: undefined, actions: undefined, label: undefined });
    try { await respond(q, message); } finally { state.busy = false; renderMessages(); }
  }

  // --- Open, minimise, close, reset ---
  function welcome() { add({ role: 'assistant', text: TEXT.en.welcome, label: 'guide', lang: 'en' }); }
  function syncMode() {
    const modal = state.open && phone.matches;
    if (modal) shell.setAttribute('role', 'dialog'); else shell.removeAttribute('role');
    if (modal) shell.setAttribute('aria-modal', 'true'); else shell.removeAttribute('aria-modal');
    document.documentElement.classList.toggle('mh-chat-lock', modal);
    syncViewport();
  }
  function syncViewport() {
    const vv = window.visualViewport;
    if (!vv || !state.open || !phone.matches) { section.style.removeProperty('--mh-vvh'); section.style.removeProperty('--mh-vvt'); return; }
    section.style.setProperty('--mh-vvh', `${Math.round(vv.height)}px`);
    section.style.setProperty('--mh-vvt', `${Math.round(vv.offsetTop)}px`);
    log.scrollTop = log.scrollHeight;
  }
  function open({ focus = true } = {}) {
    lastFocus = document.activeElement instanceof HTMLElement && !section.contains(document.activeElement) ? document.activeElement : openers[0];
    if (!state.open) {
      state.open = true;
      section.hidden = false;
      preview.classList.add('chat-open');
      for (const o of openers) o.setAttribute('aria-expanded', 'true');
      if (!state.messages.length) welcome();
      syncMode();
      renderGateway();
      renderDoc();
      loadDocument().catch(() => {});
      checkGateway();
    }
    if (focus) (phone.matches ? $('[data-chat-close]') : input).focus({ preventScroll: phone.matches });
    if (!phone.matches) section.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  /** Hides the chat but keeps the conversation (a screenshot tab was chosen). */
  function minimise() {
    if (!state.open) return;
    state.open = false;
    section.hidden = true;
    preview.classList.remove('chat-open');
    for (const o of openers) o.setAttribute('aria-expanded', 'false');
    syncMode();
  }
  function endSession() {
    state.session++;
    answerAbort?.abort();
    docAbort?.abort();
    docPromise = null;
    state.busy = false;
    state.messages = [];
  }
  /** Close ends the session: the conversation and the active sample are cleared. */
  function close() {
    endSession();
    state.doc = { status: 'idle' };
    minimise();
    renderMessages();
    (lastFocus && document.contains(lastFocus) ? lastFocus : openers[0])?.focus();
    announce('AI chat closed.');
  }
  /** Reset clears the conversation and keeps the same sample active (no re-download). */
  function reset() {
    const keep = state.doc.status === 'ready' ? state.doc : { status: 'idle' };
    endSession();
    state.doc = keep;
    welcome();
    renderDoc();
    if (keep.status !== 'ready') loadDocument().catch(() => {});
    input.value = '';
    input.focus();
    announce('Conversation cleared. The sample report is active.');
  }

  // --- Events ---
  for (const o of openers) o.addEventListener('click', event => { event.preventDefault(); open(); });
  $('[data-chat-close]').addEventListener('click', close);
  $('[data-chat-reset]').addEventListener('click', reset);
  docRetry.addEventListener('click', () => { state.doc = { status: 'idle' }; loadDocument().catch(() => {}); });
  for (const b of suggestions) b.addEventListener('click', () => ask(b.dataset.question ?? b.textContent));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value;
    if (!text.trim() || state.busy) return;
    input.value = '';
    autoSize();
    ask(text);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); form.requestSubmit(); }
  });
  const autoSize = () => { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 120)}px`; };
  input.addEventListener('input', autoSize);
  input.addEventListener('focus', () => window.setTimeout(syncViewport, 300));
  section.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab' || !(state.open && phone.matches)) return;
    const focusable = [...section.querySelectorAll('a[href], button:not([disabled]), textarea, [tabindex="0"]')].filter(el => el.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0], last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  phone.addEventListener('change', syncMode);
  window.visualViewport?.addEventListener('resize', syncViewport);
  window.visualViewport?.addEventListener('scroll', syncViewport);
  window.addEventListener('hashchange', () => { if (window.location.hash === '#patient-chat') open(); });

  renderGateway();
  renderDoc();
  for (const o of openers) o.hidden = false;
  if (window.location.hash === '#patient-chat') open({ focus: false });
  return { open, close, minimise, reset, ask, state };
}

function initPatientPreview(root = document) {
  const preview = root.querySelector('#patient-preview');
  if (!preview || preview.dataset.mounted) return;
  preview.dataset.mounted = 'true';

  const screen = preview.querySelector('#app-phone-screen');
  const buttons = [...preview.querySelectorAll('[data-preview-screen]')];
  const captures = [...screen.querySelectorAll('[data-preview-image]')];
  let chat = null;
  for (const button of buttons) {
    button.addEventListener('click', () => {
      chat?.minimise();
      for (const choice of buttons) choice.setAttribute('aria-pressed', String(choice === button));
      for (const capture of captures) capture.hidden = capture.dataset.previewImage !== button.dataset.previewScreen;
      screen.scrollTop = 0;
    });
  }

  // The chat needs pdf.js as an ES module and Web Crypto, so it runs only on
  // the published website (https or localhost), not in START-HERE.html.
  const offline = preview.querySelector('[data-chat-offline]');
  if (window.location.protocol === 'file:' || !window.isSecureContext || !window.crypto?.subtle) {
    if (offline) offline.hidden = false;
    return;
  }
  chat = initPatientChat(root, patientAiConfig);
}

window.MyHealthPatient = { init: initPatientPreview };
})();
window.MyHealthPatient.init();
