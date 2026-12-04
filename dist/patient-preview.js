(() => {
'use strict';
const patientAiConfig = {"gateway":"","token":"","appBase":"https://meftah7.github.io/myhealthcare_v2/","demoDocuments":{"dir":"assets/samples/verified","list":[{"file":"demo-sick-leave.pdf","label":"Sick leave"},{"file":"demo-lab-mixed.pdf","label":"Lab results"},{"file":"demo-lab-normal.pdf","label":"Normal lab results"},{"file":"demo-lab-urgent.pdf","label":"Urgent lab result"},{"file":"demo-prescription.pdf","label":"Prescription"},{"file":"demo-finance.pdf","label":"Payment statement"},{"file":"demo-imaging.pdf","label":"Imaging report"},{"file":"demo-referral.pdf","label":"Referral"},{"file":"demo-visit-summary.pdf","label":"Visit summary"},{"file":"demo-visit-report.pdf","label":"Visit report"},{"file":"demo-fitness.pdf","label":"Fitness certificate"},{"file":"demo-attendance.pdf","label":"Attendance"},{"file":"demo-sick-leave-ar.pdf","label":"Sick leave (Arabic)"},{"file":"demo-child-sick-leave.pdf","label":"Child's sick leave (family)"}]},"pdfjs":"vendor/pdfjs-4.10.38/pdf.min.js","pdfWorker":"vendor/pdfjs-4.10.38/pdf.worker.min.js"};
// MyHealth AI gateway client for the public website chat.
//
// The same requests the MyHealth app's Care Navigator makes
// (lib/services/ai/report_ai_client.dart in Meftah7/myhealthcare_v2):
//   GET  /v1/health                            readiness (no body)
//   POST /v1/assistant                         open conversation: {message, history, role, lang, context}
//   POST /v1/assistant/document/verify         is this file a document MyHealth issued?
//                                              {sha256, reference?} -> handle | refusal
//   POST /v1/assistant/document/explain        the verified document in plain language
//   POST /v1/assistant/document/followup       a question about that same document
//   POST /v1/care-guide                        what a test measures (generic definition)
// The visitor's typed message and the recent conversation are sent to the
// gateway, which removes identifiers again before DeepSeek sees them. For an
// attached document only its fingerprint and printed verification code are
// sent: the gateway explains its own copy of the document. This website's
// token may not use the endpoints that take document text (the gateway
// refuses it). The client token is a public installation token that
// identifies this website build; it does not identify a visitor.

const GATEWAY_TIMEOUTS = { health: 45000, answer: 45000, summary: 90000 };
const ASSISTANT_LIMITS = { messageChars: 1000, historyTurns: 20, turnChars: 2000, maxTargets: 3 };
const DOCUMENT_LIMITS = { questionChars: 1000, historyTurns: 12, turnChars: 2000 };
const SECTION_TYPES = ['summary', 'important', 'health_status', 'concerns', 'recovery', 'next_steps', 'follow_up'];
const HEALTH_LEVELS = ['documented_normal', 'documented_concern', 'documented_urgent', 'insufficient_information', 'not_applicable'];
const TONES = ['normal', 'concern', 'urgent', 'info'];

class GatewayFailure extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

const gatewayFailureText = {
  unreachable: 'Could not reach the MyHealth AI service.',
  timeout: 'MyHealth AI took too long to answer. Try again.',
  unauthorized: 'The MyHealth AI service did not recognise this website.',
  origin: 'The MyHealth AI service has not allowed this website address yet.',
  rate_limited: 'Too many requests in a short time. Wait a minute, then try again.',
  unavailable: 'MyHealth AI is not available right now.',
  rejected: 'This message could not be sent (it may be too long).',
  expired: 'Checking the document again…',
  verificationRequired: 'Only documents issued by MyHealth can be explained here.',
  invalid: 'MyHealth AI could not give a usable answer. Try again.',
  failed: 'MyHealth AI could not answer right now. Try again.'
};

function gatewayKind(status, code) {
  if (status === 401) return 'unauthorized';
  if (status === 409 && code === 'document_session_expired') return 'expired';
  if (status === 403 && code === 'verification_required') return 'verificationRequired';
  if (status === 403 && code === 'origin_not_allowed') return 'origin';
  if (status === 429 || code === 'provider_busy') return 'rate_limited';
  if (status === 504 || code === 'provider_timeout') return 'timeout';
  if (code === 'invalid_reply') return 'invalid';
  if (code === 'invalid' || code === 'too_large' || [400, 413, 415].includes(status)) return 'rejected';
  if (status === 503 || status === 404) return 'unavailable';
  return 'failed';
}

const bounded = (text, max) => (text.length > max ? text.slice(0, max) : text);
const stringList = v => (Array.isArray(v) ? v.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim()) : []);

function createGatewayClient(config) {
  const origin = config.gateway;
  const token = config.token;
  const enabled = Boolean(origin && token && window.location.protocol !== 'file:');

  async function call(path, body, timeoutMs, signal, extraHeaders = {}) {
    if (!enabled) throw new GatewayFailure('unavailable', gatewayFailureText.unavailable);
    const timer = AbortSignal.timeout(timeoutMs);
    const combined = signal && AbortSignal.any ? AbortSignal.any([signal, timer]) : timer;
    let response;
    try {
      response = await fetch(new URL(path, origin), {
        method: body ? 'POST' : 'GET',
        mode: 'cors', credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}), ...extraHeaders },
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
    if (!data || typeof data !== 'object') throw new GatewayFailure('invalid', gatewayFailureText.invalid);
    return data;
  }

  /** One turn of MyHealth AI's open conversation, as the app sends it. */
  async function assistant({ message, history, lang, hasDocument }, signal) {
    const turns = history.filter(t => t.text.trim()).slice(-ASSISTANT_LIMITS.historyTurns);
    const data = await call('/v1/assistant', {
      message: bounded(message, ASSISTANT_LIMITS.messageChars),
      history: turns.map(t => ({
        role: t.role,
        text: bounded(t.text.trim(), ASSISTANT_LIMITS.turnChars),
        ...(t.role === 'assistant' && t.targets?.length ? { targets: t.targets.slice(0, ASSISTANT_LIMITS.maxTargets) } : {})
      })),
      role: 'patient',
      lang,
      ...(hasDocument ? { context: { hasDocument: true } } : {})
    }, GATEWAY_TIMEOUTS.answer, signal);
    if (typeof data.message !== 'string' || !data.message.trim() || !['deepseek', 'cache', 'local'].includes(data.source) ||
        (data.actions !== undefined && !Array.isArray(data.actions))) {
      throw new GatewayFailure('invalid', gatewayFailureText.invalid);
    }
    return {
      message: data.message.trim(),
      status: data.status,
      source: data.source,
      // Only navigation exists; anything else is ignored.
      targets: (data.actions ?? []).filter(a => a && a.type === 'navigate' && typeof a.target_id === 'string')
        .map(a => ({ id: a.target_id, label: typeof a.label === 'string' ? a.label : null })),
      emergency: data.emergency === true,
      medical: data.medical === true,
      fixed: data.fixed === true,
      note: typeof data.note === 'string' ? data.note : null
    };
  }

  const str = (v, max) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null);
  const navActions = list => (Array.isArray(list) ? list : []).filter(a => a && a.type === 'navigate' && typeof a.target_id === 'string')
    .map(a => ({ id: a.target_id, label: typeof a.label === 'string' ? a.label : null })).slice(0, 4);

  /** The gateway's structured reply about a verified document, checked field by field. */
  function structured(data) {
    const sections = (Array.isArray(data.sections) ? data.sections : []).filter(x => x && SECTION_TYPES.includes(x.type)).map(x => ({
      type: x.type, title: str(x.title, 120) ?? '', content: typeof x.content === 'string' ? x.content.slice(0, 2000) : '',
      level: HEALTH_LEVELS.includes(x.level) ? x.level : null,
      items: (Array.isArray(x.items) ? x.items : []).slice(0, 20).map(i => ({
        label: str(i?.label, 200), value: str(i?.value, 600) ?? '', detail: str(i?.detail, 300), flag: str(i?.flag, 120), note: str(i?.note, 120),
        tone: TONES.includes(i?.tone) ? i.tone : null
      })).filter(i => i.value || i.label)
    }));
    const message = str(data.message, 1500);
    if (!message) throw new GatewayFailure('invalid', gatewayFailureText.invalid);
    const level = data.health_status?.level;
    return {
      status: typeof data.status === 'string' ? data.status : 'success',
      documentType: typeof data.document_type === 'string' ? data.document_type : null,
      message, sections,
      level: HEALTH_LEVELS.includes(level) ? level : null,
      targets: navActions(data.actions),
      disclaimer: str(data.disclaimer, 300),
      lang: data.lang === 'ar' ? 'ar' : 'en',
      source: data.source === 'deepseek' ? 'deepseek' : 'local',
      emergency: data.emergency === true,
      quotes: stringList(data.quotes).slice(0, 3)
    };
  }

  /** Asks MyHealth whether these exact file bytes are a document it issued. */
  async function verify({ sha256, reference, lang }, signal) {
    const data = await call('/v1/assistant/document/verify', { sha256, ...(reference ? { reference } : {}), lang }, GATEWAY_TIMEOUTS.answer, signal);
    if (data.document_verified === true && data.status === 'verified' && typeof data.handle === 'string' && data.document && typeof data.document === 'object') {
      const d = data.document;
      return {
        verified: true, handle: data.handle,
        document: {
          type: String(d.type ?? ''), name: { en: str(d.name?.en, 120) ?? 'MyHealth document', ar: str(d.name?.ar, 120) ?? 'مستند ماي هيلث' },
          issued: { en: str(d.issued?.en, 40), ar: str(d.issued?.ar, 40) }, access: d.access === 'family' ? 'family' : 'self',
          relationship: str(d.relationship, 40), healthRelated: d.health_related === true
        },
        evidence: stringList(data.evidence).slice(0, 40)
      };
    }
    const message = str(data.message, 600);
    if (data.document_verified !== false || !message) throw new GatewayFailure('invalid', gatewayFailureText.invalid);
    return { verified: false, reason: String(data.reason ?? 'unknown'), message, note: str(data.note, 300), targets: navActions(data.actions) };
  }

  /** The verified document explained in plain language. */
  async function explain({ handle, lang, simple }, signal) {
    const data = await call('/v1/assistant/document/explain', { handle, lang, ...(simple ? { simple: true } : {}) }, GATEWAY_TIMEOUTS.summary, signal);
    if (data.document_verified !== true) throw new GatewayFailure('invalid', gatewayFailureText.invalid);
    return structured(data);
  }

  /** A follow-up question about the same verified document. */
  async function followup({ handle, question, history, lang }, signal) {
    const data = await call('/v1/assistant/document/followup', {
      handle, lang,
      question: bounded(question, DOCUMENT_LIMITS.questionChars),
      history: history.filter(t => t.text.trim()).slice(-DOCUMENT_LIMITS.historyTurns)
        .map(t => ({ role: t.role, text: bounded(t.text.trim(), DOCUMENT_LIMITS.turnChars) }))
    }, GATEWAY_TIMEOUTS.answer, signal);
    if (data.document_verified !== true) throw new GatewayFailure('invalid', gatewayFailureText.invalid);
    return structured(data);
  }

  return {
    enabled,
    health: signal => call('/v1/health', null, GATEWAY_TIMEOUTS.health, signal),
    careGuide: (topic, lang, signal) => call('/v1/care-guide', { topic, lang }, GATEWAY_TIMEOUTS.answer, signal),
    assistant,
    verify,
    explain,
    followup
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

// The app's summary and small-talk rules (assistant_policy.dart _summaryRequest, _smallTalk).
const SUMMARY_REQUEST = /\b(summari[sz]e|summary|explain|analy[sz]e|read) (my|the|this|a|an)? ?(report|pdf|results?|document|file)|\bwhat does (my|the|this) (report|pdf|result|document) say|لخص|لخّص|ملخص|اشرح|حلل|حلّل/i;
const isSummaryRequest = text => SUMMARY_REQUEST.test(text);
const isSmallTalk = text => SMALL_TALK.test(text);

// Documents the visitor attaches to MyHealth AI on the website, checked in the
// browser the way the MyHealth app checks them (lib/services/documents/
// document_text.dart in Meftah7/myhealthcare_v2): PDF, Word (.docx) or plain
// text, at most 20 MB, the extension must match the bytes, programs are
// refused.
//
// Only documents MyHealth issued are explained. The file never leaves the
// browser: its SHA-256 fingerprint, and the verification code printed on it
// when one can be read, are sent to MyHealth AI, which looks them up in the
// registry of documents MyHealth has issued. The text read here is used only
// to find that code and to show the visitor their own document.

const DOC_LIMITS = { bytes: 20 * 1024 * 1024, chars: 200000, pages: 150, xmlBytes: 40 * 1024 * 1024 };
const DOC_ACCEPT = '.pdf,.docx,.doc,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,text/plain';

// The app's messages for each problem (care_navigator_panel.dart _Ui.document).
const DOC_PROBLEMS = {
  empty: 'This file is empty.',
  tooLarge: 'This file is larger than 20 MB.',
  unsupportedType: 'This type is not supported. Choose a PDF, Word (.docx/.doc) or text (.txt) file.',
  legacyWord: 'Older Word (.doc) files can’t be read on the website. Save it as .docx or PDF and attach that.',
  mismatch: 'The file’s contents don’t match its extension.',
  executable: 'This is a program file, not a document.',
  encrypted: 'This file is password-protected. Save a copy without a password and attach that.',
  malformed: 'This file is damaged or cannot be read.',
  noText: 'No readable text. This looks like a scanned document. Attach a searchable PDF.',
  unsupportedEncoding: 'This text file’s encoding isn’t supported. Save it as UTF-8.',
  tooComplex: 'This file is too large or complex to read here.'
};

class DocumentProblem extends Error {
  constructor(kind) { super(DOC_PROBLEMS[kind] ?? DOC_PROBLEMS.malformed); this.kind = kind; }
}

const DOC_TYPES = { pdf: 'PDF', docx: 'Word', doc: 'Word', txt: 'Text' };

function documentFormat(name) {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  return ext && DOC_TYPES[ext] ? ext : null;
}

/** A plain "3.4 MB" / "820 KB" size, as in the app. */
function formatFileSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${bytes} B`;
}

const startsWith = (bytes, magic) => magic.every((b, i) => bytes[i] === b);
const MAGIC = { pdf: [0x25, 0x50, 0x44, 0x46], zip: [0x50, 0x4b, 0x03, 0x04], cfb: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] };

/** The checks the app makes before reading (checkDocument). */
function checkDocument(name, bytes) {
  const format = documentFormat(name);
  if (!format) throw new DocumentProblem('unsupportedType');
  if (!bytes.length) throw new DocumentProblem('empty');
  if (bytes.length > DOC_LIMITS.bytes) throw new DocumentProblem('tooLarge');
  // Windows (MZ), Linux (ELF) and macOS (Mach-O) programs, whatever they are called.
  if (startsWith(bytes, [0x4d, 0x5a]) || startsWith(bytes, [0x7f, 0x45, 0x4c, 0x46]) ||
      [[0xfe, 0xed, 0xfa, 0xce], [0xfe, 0xed, 0xfa, 0xcf], [0xce, 0xfa, 0xed, 0xfe], [0xcf, 0xfa, 0xed, 0xfe]].some(m => startsWith(bytes, m))) {
    throw new DocumentProblem('executable');
  }
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  const ok = {
    pdf: head.includes('%PDF-'),
    docx: startsWith(bytes, MAGIC.zip) || startsWith(bytes, MAGIC.cfb),
    doc: startsWith(bytes, MAGIC.cfb),
    txt: !head.startsWith('%PDF-') && !startsWith(bytes, MAGIC.zip) && !startsWith(bytes, MAGIC.cfb)
  }[format];
  if (!ok) throw new DocumentProblem('mismatch');
  return format;
}

// --- PDF ------------------------------------------------------------------------

let pdfjsLibrary;
async function loadPdfjs(config) {
  pdfjsLibrary ??= await import(new URL(config.pdfjs, document.baseURI).href);
  pdfjsLibrary.GlobalWorkerOptions.workerSrc = new URL(config.pdfWorker, document.baseURI).href;
  return pdfjsLibrary;
}

async function readPdfDocument(bytes, config, onPage) {
  const pdfjs = await loadPdfjs(config);
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise;
  } catch (error) {
    throw new DocumentProblem(error?.name === 'PasswordException' ? 'encrypted' : 'malformed');
  }
  try {
    const total = Math.min(doc.numPages, DOC_LIMITS.pages);
    const pages = [];
    let chars = 0;
    for (let number = 1; number <= total && chars < DOC_LIMITS.chars; number++) {
      onPage?.(number, total);
      const content = await (await doc.getPage(number)).getTextContent();
      const rows = [];
      for (const item of content.items) {
        if (typeof item.str !== 'string' || !item.str.trim()) continue;
        const y = item.transform[5];
        let row = rows.find(r => Math.abs(r.y - y) <= 3);
        if (!row) rows.push(row = { y, items: [] });
        row.items.push({ x: item.transform[4], text: item.str });
      }
      const lines = rows.sort((a, b) => b.y - a.y)
        .map(r => ({ text: r.items.sort((a, b) => a.x - b.x).map(i => i.text).join(' ').replace(/\s+/g, ' ').trim() }))
        .filter(l => l.text);
      chars += lines.reduce((n, l) => n + l.text.length + 1, 0);
      pages.push({ page: number, lines });
    }
    const text = pages.flatMap(p => p.lines.map(l => l.text)).join('\n');
    return { text, pages, complete: doc.numPages <= DOC_LIMITS.pages && text.length <= DOC_LIMITS.chars };
  } finally {
    doc.destroy();
  }
}

// --- Word (.docx) -----------------------------------------------------------------

async function inflateRaw(data, limit) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { await reader.cancel(); throw new DocumentProblem('tooComplex'); }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

/** One entry of a zip archive, read from its central directory. */
async function zipEntry(bytes, wanted) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new DocumentProblem('malformed');
  const count = view.getUint16(eocd + 10, true);
  let at = view.getUint32(eocd + 16, true);
  if (count > 5000) throw new DocumentProblem('tooComplex');
  for (let n = 0; n < count; n++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw new DocumentProblem('malformed');
    const method = view.getUint16(at + 10, true);
    const compressed = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extra = view.getUint16(at + 30, true);
    const comment = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    if (name === wanted) {
      if (local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50) throw new DocumentProblem('malformed');
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + compressed);
      if (method === 0) return data;
      if (method === 8) return inflateRaw(data, DOC_LIMITS.xmlBytes);
      throw new DocumentProblem('malformed');
    }
    at += 46 + nameLength + extra + comment;
  }
  return null;
}

async function readDocx(bytes) {
  // Office stores a password-protected .docx inside an OLE container.
  if (startsWith(bytes, MAGIC.cfb)) throw new DocumentProblem('encrypted');
  const xml = await zipEntry(bytes, 'word/document.xml');
  if (!xml) throw new DocumentProblem('malformed');
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(xml), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new DocumentProblem('malformed');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const lines = [];
  for (const p of doc.getElementsByTagNameNS(W, 'p')) {
    let line = '';
    const walk = node => {
      for (const child of node.childNodes) {
        if (child.namespaceURI === W && child.localName === 't') line += child.textContent;
        else if (child.namespaceURI === W && child.localName === 'tab') line += '\t';
        else if (child.namespaceURI === W && (child.localName === 'br' || child.localName === 'cr')) line += '\n';
        else if (child.namespaceURI === W && child.localName === 'p') continue;
        else if (child.nodeType === 1) walk(child);
      }
    };
    walk(p);
    if (line.trim()) lines.push(line.trim());
  }
  const text = lines.join('\n');
  return { text: text.slice(0, DOC_LIMITS.chars), complete: text.length <= DOC_LIMITS.chars };
}

// --- Plain text --------------------------------------------------------------------

function readTxt(bytes) {
  let text;
  if (startsWith(bytes, [0xff, 0xfe])) text = new TextDecoder('utf-16le').decode(bytes.subarray(2));
  else if (startsWith(bytes, [0xfe, 0xff])) text = new TextDecoder('utf-16be').decode(bytes.subarray(2));
  else {
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(startsWith(bytes, [0xef, 0xbb, 0xbf]) ? bytes.subarray(3) : bytes); }
    catch { throw new DocumentProblem('unsupportedEncoding'); }
  }
  text = text.replace(/\r\n?/g, '\n').trim();
  return { text: text.slice(0, DOC_LIMITS.chars), complete: text.length <= DOC_LIMITS.chars };
}

/** Reads an attached file in the browser: {format, text, pages?, complete}. */
async function readAttachedDocument(name, bytes, config, onPage) {
  const format = checkDocument(name, bytes);
  let result;
  if (format === 'pdf') result = await readPdfDocument(bytes, config, onPage);
  else if (format === 'docx') result = await readDocx(bytes);
  else if (format === 'doc') throw new DocumentProblem('legacyWord');
  else result = readTxt(bytes);
  if (!result.text.trim()) throw new DocumentProblem(format === 'pdf' ? 'noText' : 'empty');
  return { format, ...result };
}

// --- Identifiers removed before anything leaves the browser -------------------------
// The same rules the gateway applies (services/report_ai/assistant_guard.mjs
// redactPersonal and document_assistant.mjs redactDocument); it applies them again.

const PERSONAL = [
  [/\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g, '[email]'],
  [/https?:\/\/\S+|www\.\S+/gi, '[link]'],
  [/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g, '[date]'],
  [/(?:\+|00)\d[\d\s-]{6,16}\d/g, '[phone]'],
  [/\b\d[\d\s-]{4,}\d\b/g, m => (m.replace(/\D/g, '').length >= 6 ? '[number]' : m)],
  [/[٠-٩]{6,}/g, '[number]'],
  [/\b(my name is|i am called|i'?m called|call me)\s+[\p{L}'-]+(\s+[\p{L}'-]+)?/giu, '$1 [name]'],
  [/(اسمي|إسمي)\s+[\p{L}]+(\s+[\p{L}]+)?/gu, '$1 [name]']
];
function redactPersonalText(text) {
  let out = String(text);
  for (const [pattern, replacement] of PERSONAL) out = out.replace(pattern, replacement);
  return out;
}

// --- Fingerprint and printed verification code ------------------------------------------

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// MyHealth verification codes: ten characters from 23456789ABCDEFGHJKMNPQRSTUVWXYZ,
// printed XXXXX-XXXXX (document_verification_repository_impl.dart).
const VERIFICATION_CODE = /\b([2-9A-HJKMNP-Z]{5})-([2-9A-HJKMNP-Z]{5})\b/g;

/** The verification code printed in [text] (the labelled one first), or null. */
function findVerificationReference(text) {
  const labelled = /(?:verification|reference|رمز التحقق|التحقق)\s*[:：]?\s*([2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5})/i.exec(text ?? '');
  if (labelled) return labelled[1].toUpperCase();
  const counts = new Map();
  for (const m of String(text ?? '').matchAll(VERIFICATION_CODE)) counts.set(m[0], (counts.get(m[0]) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

// Care Navigator on the public website, opened from "Open AI chat".
//
// The website version of the MyHealth app's Care Navigator for a signed-in
// patient (lib/features/ai_chat/application/care_navigator.dart and
// presentation/care_navigator_panel.dart in Meftah7/myhealthcare_v2): the same
// panel, the same routing and the same MyHealth AI gateway.
//
//   - Only documents MyHealth issued are explained. The paperclip (or a demo
//     document) attaches a file; the browser computes its SHA-256 fingerprint
//     and reads the printed verification code, and MyHealth AI checks both
//     against the documents MyHealth has issued. The file and its text never
//     leave the browser. Anything else gets MyHealth's fixed refusal.
//   - A verified document is explained from MyHealth's own copy, in sections
//     ("What does your document say?", "Am I in danger?", …) with a health
//     status the gateway sets from the document's recorded flags, and page
//     buttons the gateway checked. Follow-up questions stay with that document;
//     several documents can be open, one at a time.
//   - Emergencies, the privacy question and a plain "open X" are answered at once.
//   - Without a document: MyHealth AI's open conversation (DeepSeek).
//   - When the gateway cannot be reached, app help is answered on this device
//     and labelled; documents cannot be checked, so they are not explained.

const APP_ACTIONS = {
  book_appointment: { route: '/patient/book', en: 'Book an Appointment', ar: 'احجز موعدًا' },
  open_appointments: { route: '/patient/book', en: 'Open appointments', ar: 'فتح المواعيد' },
  open_appointment_history: { route: '/patient/book/history', en: 'Open appointments', ar: 'فتح المواعيد' },
  open_records: { route: '/patient/timeline', en: 'Open Health Records', ar: 'فتح السجلات الصحية' },
  open_messages: { route: '/patient/home/messages', en: 'Message my doctor', ar: 'راسل طبيبك' },
  open_medications: { route: '/patient/timeline?view=medications', en: 'Open Medications', ar: 'فتح الأدوية' },
  open_sick_leave: { route: '/patient/timeline/documents', en: 'Open Documents', ar: 'فتح المستندات' },
  open_payments: { route: '/patient/home/billing', en: 'Open payments', ar: 'فتح المدفوعات' },
  open_profile: { route: '/patient/settings', en: 'Open My Profile', ar: 'فتح ملفي الشخصي' },
  patient_emergency: { route: '/patient/home/emergency', en: 'Emergency services', ar: 'خدمات الطوارئ' }
};

// Patient pages MyHealth AI may offer (navigation_routes in the app's
// assets/ai/myhealth_ai_knowledge.json). The gateway sends the button label;
// a target that is not listed here is never shown.
const TARGET_ROUTES = {
  policy_terms: '/policies/terms', policy_privacy: '/policies/privacy',
  patient_home: '/patient/home', open_appointments: '/patient/book', book_appointment: '/patient/book',
  open_appointment_history: '/patient/book/history', patient_find_clinic: '/patient/book/clinic',
  patient_find_doctor: '/patient/book/doctor', patient_specialty_guide: '/patient/book/specialties',
  patient_visited_doctors: '/patient/appointments/doctors', open_records: '/patient/timeline',
  open_medications: '/patient/timeline?view=medications', patient_imaging: '/patient/timeline/imaging',
  patient_allergies: '/patient/timeline/allergies', open_sick_leave: '/patient/timeline/documents',
  open_messages: '/patient/home/messages', patient_services: '/patient/services',
  patient_notifications: '/patient/home/notifications', open_payments: '/patient/home/billing',
  patient_vitals: '/patient/home/vitals', patient_summary: '/patient/summary', open_nutrition: '/patient/nutrition',
  patient_home_visit: '/patient/home/home-visit', patient_calculators: '/patient/home/calculators',
  patient_bmi: '/patient/home/calculators/bmi', patient_ideal_weight: '/patient/home/calculators/ideal-weight',
  patient_body_fat: '/patient/home/calculators/body-fat', patient_due_date: '/patient/home/calculators/due-date',
  patient_ovulation: '/patient/home/calculators/ovulation', patient_general_converters: '/patient/home/converters/general',
  patient_converters: '/patient/home/converters', patient_emergency: '/patient/home/emergency', patient_faq: '/patient/home/faq',
  open_profile: '/patient/settings', patient_personal: '/patient/settings/personal', patient_health_details: '/patient/settings/health',
  patient_preferences: '/patient/settings/preferences', patient_family: '/patient/settings/family'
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
    welcome: 'Hi! Ask me how to find something in MyHealth, or attach a document issued by MyHealth and I’ll explain it in simple words. No document to hand? Try one of the demo documents.',
    emergency: 'If this is an emergency, call your local emergency number now (999 in Bahrain) or go to the nearest emergency department. This assistant cannot help in an emergency.',
    medical: 'I can help you understand what is written in your medical report, but I cannot provide medical advice. Please contact a healthcare professional for further assistance.',
    privacy: 'Your message and the recent conversation go to MyHealth AI, which removes names, IDs, phone numbers, emails and similar details before asking DeepSeek. An attached document stays in your browser: only its fingerprint (SHA-256) and the verification code printed on it are sent, so MyHealth can check that it issued it. The explanation comes from MyHealth’s own copy of the document, and DeepSeek sees only de-identified facts — never names, IDs, codes, the clinic or dates.',
    fallback: 'I can help you book or manage appointments, find your records and documents, message your doctor, change settings, or explain a document issued by MyHealth. What would you like to do?',
    noReport: 'Tap the attachment button and choose a document issued by MyHealth, or try one of the demo documents below.',
    guideDown: 'MyHealth AI is not available for this answer. Try again.',
    cantCheck: 'MyHealth AI can’t check documents right now, so I can’t explain this one. Only documents MyHealth has verified are explained. Try again in a moment.',
    offlineNote: reason => `${reason} This answer was made on this device.`,
    howMade: 'How this answer was made',
    madeVerified: 'MyHealth checked this file’s fingerprint against the documents it has issued, then explained its own copy of the document — not text from your browser. The health status and safety wording come from what the document records, never from the AI.',
    madeDeepseek: ' DeepSeek reworded the summary from de-identified facts only (no names, IDs, codes, clinic or dates).',
    madeFixed: ' The wording is MyHealth’s fixed explanation; no AI was used for this answer.',
    fromDocument: 'From your document',
    attach: 'Attach a document',
    demo: 'Try a demo document',
    verified: 'Verified MyHealth document',
    appNote: 'Opens the MyHealth demo app. Choose the Patient demo to continue.',
    levels: { documented_normal: 'Recorded as normal', documented_concern: 'Concern recorded', documented_urgent: 'Urgent finding recorded', insufficient_information: 'Not enough information' }
  },
  ar: {
    welcome: 'مرحبًا! اسألني عن طريقة الوصول إلى أي شيء في ماي هيلث، أو أرفق مستندًا صادرًا عن ماي هيلث وسأشرحه لك بكلمات بسيطة.',
    emergency: 'إذا كانت هذه حالة طارئة، اتصل برقم الطوارئ المحلي الآن (999 في البحرين) أو توجّه إلى أقرب قسم طوارئ. لا يستطيع هذا المساعد المساعدة في حالات الطوارئ.',
    medical: 'يمكنني مساعدتك في فهم ما هو مكتوب في تقريرك الطبي، لكن لا يمكنني تقديم نصيحة طبية. يرجى التواصل مع مختص رعاية صحية لمزيد من المساعدة.',
    privacy: 'تُرسل رسالتك والمحادثة الأخيرة إلى مساعد ماي هيلث الذكي، الذي يحذف الأسماء والمعرّفات وأرقام الهواتف والبريد الإلكتروني وما شابهها قبل سؤال DeepSeek. يبقى المستند المرفق في متصفحك: تُرسل بصمته (SHA-256) ورمز التحقق المطبوع عليه فقط، ليتأكد ماي هيلث أنه أصدره. يأتي الشرح من نسخة ماي هيلث نفسها، ولا يرى DeepSeek إلا حقائق بلا هوية — دون أسماء أو معرّفات أو رموز أو اسم العيادة أو تواريخ.',
    fallback: 'يمكنني مساعدتك في حجز المواعيد وإدارتها، والعثور على سجلاتك ومستنداتك، ومراسلة طبيبك، وتغيير الإعدادات، أو شرح مستند صادر عن ماي هيلث. ماذا تريد أن تفعل؟',
    noReport: 'اضغط زر الإرفاق واختر مستندًا صادرًا عن ماي هيلث، أو جرّب أحد المستندات التجريبية.',
    guideDown: 'مساعد ماي هيلث الذكي غير متاح لهذه الإجابة. حاول مرة أخرى.',
    cantCheck: 'لا يستطيع مساعد ماي هيلث التحقق من المستندات الآن، لذلك لا يمكنني شرح هذا المستند. تُشرح فقط المستندات التي تحقق منها ماي هيلث. حاول بعد قليل.',
    offlineNote: reason => `${reason} أُعدت هذه الإجابة على هذا الجهاز.`,
    howMade: 'كيف أُعدت هذه الإجابة؟',
    madeVerified: 'تحقق ماي هيلث من بصمة هذا الملف مقارنةً بالمستندات التي أصدرها، ثم شرح نسخته الخاصة من المستند — لا نصًا من متصفحك. تأتي حالة الصحة وعبارات السلامة مما يسجله المستند، وليس من الذكاء الاصطناعي.',
    madeDeepseek: ' أعاد DeepSeek صياغة الملخص من حقائق بلا هوية فقط (دون أسماء أو معرّفات أو رموز أو عيادة أو تواريخ).',
    madeFixed: ' هذه صياغة ماي هيلث الثابتة؛ لم يُستخدم الذكاء الاصطناعي في هذه الإجابة.',
    fromDocument: 'من مستندك',
    attach: 'إرفاق مستند',
    demo: 'جرّب مستندًا تجريبيًا',
    verified: 'مستند موثّق من ماي هيلث',
    appNote: 'يفتح تطبيق ماي هيلث التجريبي. اختر حساب المريض التجريبي للمتابعة.',
    levels: { documented_normal: 'مسجّل كطبيعي', documented_concern: 'توجد ملاحظة مسجّلة', documented_urgent: 'نتيجة عاجلة مسجّلة', insufficient_information: 'لا توجد معلومات كافية' }
  }
};

const CHAT_SVG = (paths, fill = false) => `<svg viewBox="0 0 24 24" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'} aria-hidden="true" focusable="false">${paths}</svg>`;
const CHAT_ICONS = {
  sparkle: CHAT_SVG('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>', true),
  memory: CHAT_SVG('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>'),
  history: CHAT_SVG('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5M12 8v4l3 2"/>'),
  error: CHAT_SVG('<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>'),
  sync: CHAT_SVG('<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>'),
  cloudOff: CHAT_SVG('<path d="M3 3l18 18M8.5 8.5A5 5 0 0 0 7 18h10M19.4 15.9A4 4 0 0 0 17 10h-.5a6.5 6.5 0 0 0-7.6-4.8"/>'),
  calendar: CHAT_SVG('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>'),
  folder: CHAT_SVG('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  chat: CHAT_SVG('<path d="M4 5h16v11H8l-4 4z"/>'),
  medication: CHAT_SVG('<rect x="5" y="8" width="14" height="13" rx="2"/><path d="M7 3h10v5H7zM12 11v7M8.5 14.5h7"/>'),
  document: CHAT_SVG('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),
  payments: CHAT_SVG('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>'),
  account: CHAT_SVG('<circle cx="12" cy="9" r="3.5"/><path d="M5.5 19a7 7 0 0 1 13 0"/><circle cx="12" cy="12" r="10"/>'),
  doctor: CHAT_SVG('<circle cx="10" cy="8" r="4"/><path d="M3 20a7 7 0 0 1 11-5.7M16.5 14.5l2 2 3.5-3.5"/>'),
  emergency: CHAT_SVG('<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>'),
  attach: CHAT_SVG('<path d="M21 11.5 12.6 19.9a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8"/>'),
  open: CHAT_SVG('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  refresh: CHAT_SVG('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
  pdf: CHAT_SVG('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8 16h1.5a1.5 1.5 0 0 0 0-3H8v5M13 13v5h1a2 2 0 0 0 2-2v-1a2 2 0 0 0-2-2z"/>'),
  notes: CHAT_SVG('<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>'),
  shield: CHAT_SVG('<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'),
  heart: CHAT_SVG('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  steps: CHAT_SVG('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  list: CHAT_SVG('<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'),
  sun: CHAT_SVG('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>')
};
const SECTION_ICON = { summary: 'document', important: 'list', health_status: 'heart', concerns: 'error', recovery: 'sun', next_steps: 'steps', follow_up: 'chat' };

/** The icon the app shows on a page button. */
function targetIcon(id) {
  if (/emergency/.test(id)) return CHAT_ICONS.emergency;
  if (/appointment|book|visit/.test(id)) return CHAT_ICONS.calendar;
  if (/message/.test(id)) return CHAT_ICONS.chat;
  if (/medication/.test(id)) return CHAT_ICONS.medication;
  if (/records|imaging|allerg|summary|vitals/.test(id)) return CHAT_ICONS.folder;
  if (/sick_leave|document|policy/.test(id)) return CHAT_ICONS.document;
  if (/payment|billing/.test(id)) return CHAT_ICONS.payments;
  if (/profile|personal|preferences|family|health_details/.test(id)) return CHAT_ICONS.account;
  if (/doctor|clinic|specialty/.test(id)) return CHAT_ICONS.doctor;
  return CHAT_ICONS.open;
}

// The app's source labels (care_navigator_panel.dart). Fixed replies,
// emergencies and medical refusals carry no label, as in the app.
const LABELS = {
  deepseek: [CHAT_ICONS.sparkle, 'DeepSeek', 'DeepSeek'],
  fixed: [CHAT_ICONS.shield, 'MyHealth wording · not AI', 'صياغة ماي هيلث · ليست ذكاءً اصطناعيًا'],
  saved: [CHAT_ICONS.history, 'Saved general explanation', 'شرح عام محفوظ'],
  guide: [CHAT_ICONS.memory, 'On-device guide · not AI', 'دليل على الجهاز · ليس ذكاءً اصطناعيًا'],
  error: [CHAT_ICONS.error, 'Not answered', 'لم تتم الإجابة']
};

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
  const recheck = $('[data-chat-recheck]');
  const docBar = $('[data-doc]');
  const docTitle = $('[data-doc-title]');
  const docView = $('[data-doc-view]');
  const docSwitch = $('[data-doc-switch]');
  const card = $('[data-attach]');
  const fileInput = $('[data-attach-input]');
  const attachButton = $('[data-attach-open]');
  const demoChip = $('[data-demo-open]');
  const demoList = $('[data-demo-list]');
  const suggestions = [...section.querySelectorAll('[data-chat-suggest] button')];
  const phone = window.matchMedia('(max-width: 760px)');
  const gateway = createGatewayClient(config);

  const state = { open: false, messages: [], busy: false, docs: [], doc: null, attachment: null, gateway: { status: gateway.enabled ? 'idle' : 'off' }, session: 0, lang: 'en' };
  let answerAbort = null;
  let attachAbort = null;
  let lastFocus = null;
  let ids = 0;
  let docIds = 0;

  const announce = text => { announcer.textContent = ''; window.setTimeout(() => { announcer.textContent = text; }, 30); };
  const appLink = route => `${config.appBase}#${route}`;

  // --- Header: the app's readiness line ---
  function renderGateway() {
    const g = state.gateway;
    const [icon, text] = {
      off: [CHAT_ICONS.cloudOff, 'On-device assistant · no live AI'],
      idle: [CHAT_ICONS.sync, 'Checking connection…'],
      checking: [CHAT_ICONS.sync, 'Checking connection…'],
      waking: [CHAT_ICONS.sync, 'Checking connection… (waking up the AI service)'],
      ready: [CHAT_ICONS.sparkle, 'AI service available'],
      unavailable: [CHAT_ICONS.cloudOff, g.kind === 'unauthorized' || g.kind === 'origin' ? 'AI service does not recognise this website' : g.kind === 'unavailable' ? 'AI service not available right now' : 'AI service unreachable']
    }[g.status];
    gatewayLine.innerHTML = icon;
    gatewayLine.append(document.createTextNode(text));
    gatewayLine.dataset.state = g.status;
    recheck.hidden = g.status !== 'unavailable';
  }

  // --- The verified document being discussed, and the attachment card ---
  function renderDoc() {
    const d = state.doc;
    docBar.hidden = !d;
    if (d) {
      docTitle.textContent = `${TEXT.en.verified}: ${d.card.name.en}`;
      docView.hidden = !d.viewUrl;
      if (d.viewUrl) docView.href = d.viewUrl;
      docSwitch.hidden = state.docs.length < 2;
      docSwitch.replaceChildren(...state.docs.map(x => {
        const o = document.createElement('option');
        o.value = x.key;
        o.textContent = `${x.card.name.en}${x.card.issued?.en ? ` · ${x.card.issued.en}` : ''}`;
        o.selected = x === d;
        return o;
      }));
    }
    input.placeholder = d ? 'Ask about this document…' : 'Ask about the app…';
    demoChip.hidden = Boolean(state.attachment);
  }
  function renderAttachment() {
    const a = state.attachment;
    card.hidden = !a;
    demoChip.hidden = Boolean(a);
    if (!a) return;
    card.classList.toggle('failed', a.status === 'failed');
    card.classList.toggle('verified', a.status === 'verified');
    $('.mh-attach-icon').innerHTML = a.status === 'verified' ? CHAT_ICONS.shield : ({ pdf: CHAT_ICONS.pdf, docx: CHAT_ICONS.document, doc: CHAT_ICONS.document, txt: CHAT_ICONS.notes }[a.format] ?? CHAT_ICONS.document);
    $('[data-attach-name]').textContent = a.status === 'verified' ? a.verified.document.name.en : a.name;
    $('[data-attach-meta]').textContent = a.status === 'verified' ? `${a.name} · ${formatFileSize(a.size)}` : `${formatFileSize(a.size)} · ${DOC_TYPES[a.format] ?? '—'}`;
    $('[data-attach-status]').textContent = {
      reading: 'Reading the file on this device…',
      checking: 'Checking with MyHealth that it issued this document…',
      verified: `${TEXT.en.verified}${a.verified?.document.issued?.en ? ` · issued ${a.verified.document.issued.en}` : ''} — tap Explain when you want`,
      explaining: 'Explaining your document…',
      failed: a.error
    }[a.status];
    $('[data-attach-progress]').hidden = !['reading', 'checking', 'explaining'].includes(a.status);
    const explain = $('[data-attach-summarize]');
    explain.hidden = a.status !== 'verified';
    explain.disabled = state.busy;
    $('[data-attach-remove]').setAttribute('aria-label', ['reading', 'checking', 'explaining'].includes(a.status) ? 'Cancel' : 'Remove');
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
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function withIcon(tag, className, icon, text) {
    const node = el(tag, className);
    node.innerHTML = icon;
    node.append(document.createTextNode(text));
    return node;
  }
  function appButton(href, label, icon, lang) {
    const a = withIcon('a', 'mh-action', icon, label);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.append(el('span', 'sr-only', ` (${TEXT[lang].appNote} Opens in a new tab.)`));
    return a;
  }
  /** One gateway section: heading, status badge, text and item cards. */
  function sectionNode(s, lang) {
    const t = TEXT[lang];
    const box = el('section', `mh-sec mh-sec-${s.type}`);
    if (s.title) box.append(withIcon('h4', 'mh-sec-title', CHAT_ICONS[SECTION_ICON[s.type]] ?? CHAT_ICONS.document, s.title));
    if (s.type === 'health_status' && s.level && t.levels[s.level]) {
      const badge = el('span', 'mh-status', t.levels[s.level]);
      badge.dataset.level = s.level;
      box.append(badge);
    }
    if (s.content) box.append(el('p', 'mh-sec-text', s.content));
    if (s.items?.length) {
      const list = el('ul', s.type === 'concerns' ? 'mh-items mh-concerns' : 'mh-items');
      for (const i of s.items) {
        const li = el('li', 'mh-item');
        if (i.tone) li.dataset.tone = i.tone;
        if (i.label) li.append(el('span', 'mh-item-label', i.label));
        if (i.value) li.append(el('strong', 'mh-item-value', i.value));
        if (i.detail) li.append(el('span', 'mh-item-detail', i.detail));
        if (i.note) li.append(el('span', 'mh-item-detail', i.note));
        if (i.flag) li.append(el('span', 'mh-flag', i.flag));
        // Recorded text keeps its own direction inside an Arabic answer.
        for (const part of li.children) part.dir = 'auto';
        list.append(li);
      }
      box.append(list);
    }
    return box;
  }
  function messageNode(m) {
    const lang = m.lang === 'ar' ? 'ar' : 'en';
    const t = TEXT[lang];
    const node = el('div', `mh-msg ${m.role}${m.alert ? ' alert' : ''}${m.label === 'error' ? ' error' : ''}${m.structured ? ' structured' : ''}${m.unverified ? ' unverified' : ''}`);
    node.dataset.id = m.id;
    if (lang === 'ar') { node.dir = 'rtl'; node.lang = 'ar'; }
    node.append(el('span', 'sr-only', m.role === 'user' ? 'You said: ' : 'Care Navigator: '));
    if (m.pending) {
      const dots = el('span', 'mh-typing');
      dots.setAttribute('aria-label', 'Answering');
      dots.innerHTML = '<i></i><i></i><i></i>';
      node.append(dots);
      return node;
    }
    if (m.docName) {
      const row = el('div', 'mh-badges');
      row.append(withIcon('span', 'mh-verified', CHAT_ICONS.shield, `${t.verified} · ${m.docName}`));
      node.append(row);
    }
    if (m.label) {
      const [icon, en, ar] = LABELS[m.label];
      node.append(withIcon('span', 'mh-source', icon, lang === 'ar' ? ar : en));
    }
    node.append(el('p', m.structured ? 'mh-lead' : null, m.text));
    if (m.note) node.append(el('p', 'mh-note', m.note));
    for (const s of m.sections ?? []) node.append(sectionNode(s, lang));
    if (m.quotes?.length) {
      for (const q of m.quotes) node.append(el('blockquote', 'mh-quote', q));
    }
    const buttons = (m.targets ?? []).filter(tg => TARGET_ROUTES[tg.id]).map(tg => appButton(appLink(TARGET_ROUTES[tg.id]), tg.label || APP_ACTIONS[tg.id]?.[lang] || tg.id, targetIcon(tg.id), lang));
    buttons.push(...(m.actions ?? []).filter(id => APP_ACTIONS[id]).map(id => appButton(appLink(APP_ACTIONS[id].route), APP_ACTIONS[id][lang], targetIcon(id), lang)));
    if (m.attachAction) {
      const b = withIcon('button', 'mh-action', CHAT_ICONS.attach, t.attach);
      b.type = 'button';
      b.addEventListener('click', () => fileInput.click());
      buttons.push(b);
      const d = withIcon('button', 'mh-action secondary', CHAT_ICONS.document, t.demo);
      d.type = 'button';
      d.addEventListener('click', () => toggleDemo(true));
      buttons.push(d);
    }
    if (buttons.length || m.retry) {
      const row = el('div', 'mh-actions');
      row.append(...buttons);
      if (m.retry) {
        const b = withIcon('button', 'mh-retry', CHAT_ICONS.refresh, lang === 'ar' ? 'حاول مرة أخرى' : 'Try again');
        b.type = 'button';
        b.disabled = state.busy;
        b.addEventListener('click', () => retry(m));
        row.append(b);
      }
      node.append(row);
    }
    if (m.evidence?.length) {
      const details = el('details', 'mh-details mh-evidence');
      details.append(el('summary', null, t.fromDocument));
      const lines = el('div', 'mh-evidence-lines');
      lines.dir = 'auto';
      for (const line of m.evidence) lines.append(el('p', null, line));
      details.append(lines);
      node.append(details);
    }
    if (m.details) {
      const details = el('details', 'mh-details');
      details.append(el('summary', null, t.howMade), el('p', null, m.details));
      node.append(details);
    }
    if (m.disclaimer) node.append(el('p', 'mh-small', m.disclaimer));
    return node;
  }
  function renderMessages() {
    log.replaceChildren(...state.messages.map(messageNode));
    log.scrollTop = log.scrollHeight;
    send.disabled = state.busy;
    for (const b of suggestions) b.disabled = state.busy;
    for (const b of demoList.querySelectorAll('button')) b.disabled = state.busy;
    if (state.attachment) renderAttachment();
  }

  // --- Gateway readiness ---
  let wakeTimer;
  let healthPromise = null;
  function checkGateway() {
    if (!gateway.enabled || state.gateway.status === 'ready') return Promise.resolve();
    if (healthPromise) return healthPromise;
    state.gateway = { status: 'checking' };
    renderGateway();
    wakeTimer = window.setTimeout(() => { if (state.gateway.status === 'checking') { state.gateway = { status: 'waking' }; renderGateway(); } }, 6000);
    healthPromise = gateway.health().then(health => {
      state.gateway = health.ready && health.assistant
        ? { status: 'ready', verified: health.verifiedDocuments === true }
        : health.verifiedDocuments === true
          ? { status: 'ready', verified: true, noAssistant: true }
          : { status: 'unavailable', kind: 'unavailable', reason: 'The AI service is not configured.' };
    }, error => {
      state.gateway = { status: 'unavailable', kind: error.kind, reason: error.message };
    }).finally(() => {
      window.clearTimeout(wakeTimer);
      healthPromise = null;
      renderGateway();
      if (state.attachment) renderAttachment();
    });
    return healthPromise;
  }
  const canVerify = () => state.gateway.status === 'ready' && state.gateway.verified;

  // --- Attaching and verifying a document ---
  // Problems that stop a file before anything is sent (wrong type, a program, …).
  const HARD_PROBLEMS = ['unsupportedType', 'executable', 'mismatch', 'empty', 'tooLarge'];

  async function attach(name, size, load, { demo = null } = {}) {
    removeAttachment();
    toggleDemo(false);
    const session = state.session;
    attachAbort = new AbortController();
    const signal = attachAbort.signal;
    const format = documentFormat(name);
    state.attachment = { name, size, format, status: 'reading', demo };
    renderAttachment();
    announce(`Reading ${name}.`);
    const current = () => session === state.session && state.attachment && !signal.aborted;
    const fail = error => {
      Object.assign(state.attachment, { status: 'failed', error });
      renderAttachment();
      announce(error);
    };
    try {
      const bytes = await load(signal);
      if (!current()) return;
      state.attachment.size = bytes.length;
      // The text is read only to find the printed verification code.
      let text = '';
      try {
        text = (await readAttachedDocument(name, bytes, config)).text;
      } catch (error) {
        if (error instanceof DocumentProblem && HARD_PROBLEMS.includes(error.kind)) throw error;
      }
      const sha256 = await sha256Hex(bytes);
      const reference = findVerificationReference(text);
      if (!current()) return;
      // Already open in this conversation: switch to it.
      const known = state.docs.find(d => d.sha256 === sha256);
      if (known) {
        state.attachment = null;
        renderAttachment();
        activate(known);
        add({ role: 'assistant', lang: 'en', text: `Switched to your ${known.card.name.en.toLowerCase()}. Ask me anything about it.`, docName: known.card.name.en });
        return;
      }
      Object.assign(state.attachment, { status: 'checking', sha256, reference, bytes });
      renderAttachment();
      if (gateway.enabled && state.gateway.status !== 'ready') await checkGateway();
      if (!current()) return;
      if (!canVerify()) return fail(TEXT.en.cantCheck);
      let result;
      try {
        result = await gateway.verify({ sha256, reference, lang: state.lang }, signal);
      } catch (error) {
        if (error.kind === 'cancelled' || !current()) return;
        if (['unreachable', 'unauthorized', 'origin', 'unavailable'].includes(error.kind)) {
          state.gateway = { status: 'unavailable', kind: error.kind, reason: error.message };
          renderGateway();
        }
        return fail(error.kind === 'rate_limited' ? error.message : TEXT.en.cantCheck);
      }
      if (!current()) return;
      if (!result.verified) {
        // MyHealth's fixed refusal, with the button to the patient's documents.
        state.attachment = null;
        renderAttachment();
        add({ role: 'user', text: `📎 ${name}`, lang: 'en' });
        add({ role: 'assistant', lang: isArabicText(result.message) ? 'ar' : 'en', text: result.message, note: result.note ?? undefined, targets: result.targets, unverified: true });
        announce(result.message);
        return;
      }
      Object.assign(state.attachment, { status: 'verified', verified: result });
      renderAttachment();
      announce(`${result.document.name.en} verified. Tap Explain when you want.`);
    } catch (error) {
      if (!current() || error.cancelled) return;
      fail(error instanceof DocumentProblem ? error.message : (error.message || DOC_PROBLEMS.malformed));
    }
  }
  function attachFile(file) {
    if (!file) return;
    if (file.size > DOC_LIMITS.bytes) {
      state.attachment = { name: file.name, size: file.size, format: documentFormat(file.name), status: 'failed', error: DOC_PROBLEMS.tooLarge };
      renderAttachment();
      return;
    }
    attach(file.name, file.size, async () => new Uint8Array(await file.arrayBuffer()));
  }
  async function fetchDemo(path, signal) {
    let response;
    try {
      response = await fetch(new URL(path, document.baseURI), { signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : signal });
    } catch {
      if (signal.aborted) throw Object.assign(new Error('cancelled'), { cancelled: true });
      throw new Error('The demo document could not be downloaded. Check your connection.');
    }
    if (!response.ok) throw new Error(`The demo document could not be found (HTTP ${response.status}).`);
    return new Uint8Array(await response.arrayBuffer());
  }
  function attachDemo(entry) {
    const path = `${config.demoDocuments.dir}/${entry.file}`;
    attach(entry.file, 0, signal => fetchDemo(path, signal), { demo: path });
  }
  function removeAttachment() {
    attachAbort?.abort();
    attachAbort = null;
    if (state.attachment?.status === 'explaining') answerAbort?.abort();
    state.attachment = null;
    renderAttachment();
  }
  function toggleDemo(open = demoList.hidden) {
    demoList.hidden = !open;
    demoChip.setAttribute('aria-expanded', String(open));
    if (open) demoList.querySelector('button')?.focus();
  }

  function activate(doc) {
    state.doc = doc;
    renderDoc();
  }
  /** Explain: the verified document becomes the subject of the conversation. */
  async function explainAttachment() {
    const a = state.attachment;
    if (!a || a.status !== 'verified' || state.busy) return;
    const v = a.verified;
    const doc = {
      key: `doc${++docIds}`, sha256: a.sha256, reference: a.reference, handle: v.handle, card: v.document, evidence: v.evidence,
      name: a.name,
      viewUrl: a.demo ? new URL(a.demo, document.baseURI).href : a.format === 'pdf' ? URL.createObjectURL(new Blob([a.bytes], { type: 'application/pdf' })) : null
    };
    state.docs.push(doc);
    activate(doc);
    a.status = 'explaining';
    renderAttachment();
    const user = add({ role: 'user', text: `📎 ${v.document.name.en}`, lang: 'en', isDocument: true, docKey: doc.key, channel: 'document' });
    await run(user, (u, pending) => explainDoc(u, pending, doc, { lang: state.lang, evidence: true }));
    if (state.attachment === a) { state.attachment = null; renderAttachment(); }
  }
  /** Leave the active document; another open one becomes active. */
  function leaveDocument() {
    const d = state.doc;
    if (!d) return;
    if (d.viewUrl?.startsWith('blob:')) URL.revokeObjectURL(d.viewUrl);
    state.docs = state.docs.filter(x => x !== d);
    activate(state.docs.at(-1) ?? null);
    announce(state.doc ? `Now discussing your ${state.doc.card.name.en.toLowerCase()}.` : 'Document closed.');
  }

  // --- Conversation history, as the app sends it ---
  const turns = (filter, before) => state.messages
    .filter(m => filter(m) && !m.pending && m.label !== 'error' && m.text.trim() && m.id < before.id)
    .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', text: redactPersonalText(m.text), targets: (m.targets ?? []).map(tg => tg.id) }));

  // --- Answering ---
  const OFFLINE_KINDS = ['unreachable', 'unauthorized', 'origin', 'unavailable'];

  /** A failed MyHealth AI call: on-device answer when the service is not usable here, else "try again". */
  function failed(error, q, pending, user) {
    if (error.kind === 'cancelled') return null;
    if (OFFLINE_KINDS.includes(error.kind)) {
      state.gateway = { status: 'unavailable', kind: error.kind, reason: error.message };
      renderGateway();
      return respondOffline(q, pending, error.message);
    }
    replace(pending, { pending: false, text: error.message, label: 'error', lang: q.lang, retry: { id: user.id } });
    return null;
  }

  async function converse(q, pending, user) {
    user.channel = 'assistant';
    if (state.gateway.noAssistant) return respondOffline(q, pending, TEXT[q.lang].guideDown);
    try {
      answerAbort = new AbortController();
      const r = await gateway.assistant({ message: redactPersonalText(q.text), history: turns(m => m.channel === 'assistant', user), lang: q.lang, hasDocument: Boolean(state.doc) }, answerAbort.signal);
      const label = r.fixed || r.emergency || r.medical ? undefined : { deepseek: 'deepseek', cache: 'saved', local: 'guide' }[r.source];
      replace(pending, {
        pending: false, channel: 'assistant', text: r.message, lang: isArabicText(r.message) ? 'ar' : 'en',
        label, alert: r.emergency, note: r.note ?? undefined, targets: r.targets
      });
    } catch (error) {
      return failed(error, q, pending, user);
    }
  }

  /** Runs a document call, verifying the document again once if its handle expired. */
  async function withHandle(doc, call) {
    try {
      return await call(doc.handle);
    } catch (error) {
      if (error.kind !== 'expired') throw error;
      const again = await gateway.verify({ sha256: doc.sha256, reference: doc.reference, lang: state.lang }, answerAbort?.signal);
      if (!again.verified) throw Object.assign(new GatewayFailure('failed', again.message), { unverified: again });
      doc.handle = again.handle;
      return call(doc.handle);
    }
  }

  /** The structured reply for a message bubble. */
  function documentReply(doc, r, { evidence = false } = {}) {
    const t = TEXT[r.lang];
    return {
      pending: false, channel: 'document', docKey: doc.key, lang: r.lang, structured: true,
      text: r.message, sections: r.sections, targets: r.targets, quotes: r.quotes,
      alert: r.emergency || r.level === 'documented_urgent' && evidence,
      label: r.status === 'emergency' || r.status === 'security_rejection' || r.status === 'medical_refusal' ? undefined : r.source === 'deepseek' ? 'deepseek' : 'fixed',
      docName: r.status === 'emergency' ? undefined : (r.lang === 'ar' ? doc.card.name.ar : doc.card.name.en),
      disclaimer: ['success', 'navigation'].includes(r.status) ? r.disclaimer ?? undefined : undefined,
      evidence: evidence ? doc.evidence : undefined,
      details: evidence ? t.madeVerified + (r.source === 'deepseek' ? t.madeDeepseek : t.madeFixed) : undefined
    };
  }

  async function explainDoc(user, pending, doc, { lang = 'en', simple = false, evidence = false } = {}) {
    user.channel = 'document';
    user.docKey = doc.key;
    if (gateway.enabled && state.gateway.status !== 'ready') await checkGateway();
    if (!canVerify()) return replace(pending, { pending: false, lang, text: TEXT[lang].cantCheck, label: 'error', retry: { id: user.id } });
    try {
      answerAbort = new AbortController();
      const r = await withHandle(doc, handle => gateway.explain({ handle, lang, simple }, answerAbort.signal));
      replace(pending, documentReply(doc, r, { evidence }));
    } catch (error) {
      if (error.kind === 'cancelled') return;
      if (error.unverified) return replace(pending, { pending: false, lang, text: error.unverified.message, targets: error.unverified.targets, unverified: true });
      if (OFFLINE_KINDS.includes(error.kind)) { state.gateway = { status: 'unavailable', kind: error.kind, reason: error.message }; renderGateway(); }
      replace(pending, { pending: false, lang, text: OFFLINE_KINDS.includes(error.kind) ? TEXT[lang].cantCheck : error.message, label: 'error', retry: { id: user.id } });
    }
  }

  async function followupDoc(q, pending, user, doc) {
    user.channel = 'document';
    user.docKey = doc.key;
    try {
      answerAbort = new AbortController();
      const history = turns(m => m.channel === 'document' && m.docKey === doc.key, user).map(({ role, text }) => ({ role, text }));
      const r = await withHandle(doc, handle => gateway.followup({ handle, question: redactPersonalText(q.text), history, lang: q.lang }, answerAbort.signal));
      if (r.lang !== state.lang && /\b(arabic|english)\b|بالعربي|بالإنجليزي/i.test(q.text)) state.lang = r.lang;
      replace(pending, documentReply(doc, r));
    } catch (error) {
      if (error.kind === 'cancelled') return;
      if (error.unverified) return replace(pending, { pending: false, lang: q.lang, text: error.unverified.message, targets: error.unverified.targets, unverified: true });
      if (OFFLINE_KINDS.includes(error.kind)) { state.gateway = { status: 'unavailable', kind: error.kind, reason: error.message }; renderGateway(); }
      replace(pending, { pending: false, lang: q.lang, text: OFFLINE_KINDS.includes(error.kind) ? TEXT[q.lang].cantCheck : error.message, label: 'error', retry: { id: user.id } });
    }
  }

  async function answerGuide(q, pending, user) {
    const t = TEXT[q.lang];
    try {
      answerAbort = new AbortController();
      const data = await gateway.careGuide(q.topic, q.lang, answerAbort.signal);
      if (typeof data.answer !== 'string' || !data.answer.trim() || /https?:\/\/|www\./i.test(data.answer) || !['deepseek', 'cache'].includes(data.source)) {
        throw new GatewayFailure('invalid', gatewayFailureText.invalid);
      }
      replace(pending, { pending: false, text: data.answer.trim(), label: data.source === 'cache' ? 'saved' : 'deepseek', lang: q.lang });
    } catch (error) {
      if (error.kind === 'cancelled') return;
      replace(pending, { pending: false, text: t.guideDown, label: 'error', note: error.message, lang: q.lang, retry: { id: user.id } });
    }
  }

  /** Without MyHealth AI: the saved MyHealth guide. Documents are never explained here. */
  function respondOffline(q, pending, reason) {
    const t = TEXT[q.lang];
    const ar = q.lang === 'ar';
    const note = reason ? t.offlineNote(reason) : undefined;
    const done = next => replace(pending, { pending: false, lang: q.lang, note, ...next });
    switch (q.kind) {
      case 'medical': return done({ text: t.medical, actions: ['open_messages', 'book_appointment'], note: undefined });
      case 'report': return done({ text: state.doc ? t.cantCheck : t.guideDown, label: 'error', retry: q.userId ? { id: q.userId } : undefined, note: undefined });
      case 'guide':
      case 'definition':
        if (q.action) return done({ text: NAV_TEXT[q.action][ar ? 1 : 0], label: 'guide', actions: [q.action] });
        return done({ text: t.guideDown, label: 'error', retry: q.userId ? { id: q.userId } : undefined });
      case 'navigate': return done({ text: q.actions.map(a => NAV_TEXT[a][ar ? 1 : 0]).join(' '), label: 'guide', actions: q.actions });
      default: return done({ text: state.doc ? t.cantCheck : t.fallback, label: state.doc ? 'error' : 'guide', retry: state.doc && q.userId ? { id: q.userId } : undefined });
    }
  }

  /** How the app's Care Navigator routes one message (CareNavigator._handle). */
  async function respond(user, pending) {
    const session = state.session;
    const text = user.text;
    const lang = isArabicText(text) ? 'ar' : 'en';
    const t = TEXT[lang];
    const doc = state.doc;
    if (isEmergencyStatement(text)) {
      return replace(pending, { pending: false, lang, text: t.emergency, alert: true, targets: [{ id: 'patient_emergency', label: APP_ACTIONS.patient_emergency[lang] }] });
    }
    if (PRIVACY.test(text)) return replace(pending, { pending: false, lang, text: t.privacy });
    const parsed = doc ? { results: [], text: doc.evidence.join('\n') } : null;
    const q = { ...classifyQuestion(text, parsed), text, userId: user.id };
    if (q.kind === 'guide' && q.direct) {
      return replace(pending, { pending: false, lang, text: NAV_TEXT[q.action][lang === 'ar' ? 1 : 0], actions: [q.action] });
    }
    if (gateway.enabled && state.gateway.status !== 'ready') await checkGateway();
    if (session !== state.session) return;
    if (state.gateway.status !== 'ready') {
      const reason = gateway.enabled ? (state.gateway.reason ?? t.guideDown) : null;
      return respondOffline(doc ? { ...q, kind: q.kind === 'guide' || q.kind === 'navigate' ? q.kind : 'report' } : { ...q, kind: q.kind === 'report' ? 'fallback' : q.kind }, pending, reason);
    }
    if (doc && q.kind === 'definition') return answerGuide(q, pending, user);
    const topic = appGuideTopic(text);
    if (topic && !isSummaryRequest(text)) return converse(q, pending, user);
    if (isSummaryRequest(text)) {
      if (doc) { state.lang = lang; return explainDoc(user, pending, doc, { lang }); }
      return replace(pending, { pending: false, lang, text: t.noReport, attachAction: true });
    }
    if (!doc) return converse(q, pending, user);
    if (q.kind === 'navigate') return replace(pending, { pending: false, lang, text: q.actions.map(a => NAV_TEXT[a][lang === 'ar' ? 1 : 0]).join('\n'), actions: q.actions });
    if (isSmallTalk(text)) return converse(q, pending, user);
    return followupDoc(q, pending, user, doc);
  }

  /** Runs one answer with the typing bubble, keeping the input usable afterwards. */
  async function run(user, work) {
    const session = state.session;
    state.busy = true;
    const pending = add({ role: 'assistant', text: '', pending: true, lang: user.lang });
    announce('Care Navigator is answering.');
    try {
      await work(user, pending);
    } finally {
      if (session === state.session) {
        state.busy = false;
        renderMessages();
        const last = state.messages.at(-1);
        if (last?.role === 'assistant' && !last.pending) announce([last.text, ...(last.sections ?? []).map(s => `${s.title}. ${s.content}`)].join(' '));
      }
    }
  }

  async function ask(raw) {
    const text = raw.trim().slice(0, 1000);
    if (!text || state.busy) return false;
    if (isArabicText(text)) state.lang = 'ar';
    const user = add({ role: 'user', text, lang: isArabicText(text) ? 'ar' : 'en' });
    await run(user, respond);
    return true;
  }

  async function retry(message) {
    if (state.busy || !message.retry) return;
    const user = state.messages.find(m => m.id === message.retry.id);
    if (!user) return;
    if (state.gateway.status === 'unavailable') state.gateway = { status: 'idle' };
    state.messages = state.messages.filter(m => m !== message);
    const doc = user.isDocument ? state.docs.find(d => d.key === user.docKey) : null;
    await run(user, doc ? (u, p) => explainDoc(u, p, doc, { lang: state.lang, evidence: true }) : respond);
  }

  // --- Open, minimise, close, reset ---
  function welcome() { add({ role: 'assistant', text: TEXT.en.welcome, lang: 'en', greeting: true }); }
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
      checkGateway();
    }
    if (focus) (phone.matches ? $('.mh-back') : input).focus({ preventScroll: phone.matches });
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
  /** Starts over: cancels anything in flight, the attachment and every document included. */
  function endSession() {
    state.session++;
    answerAbort?.abort();
    removeAttachment();
    toggleDemo(false);
    for (const d of state.docs) if (d.viewUrl?.startsWith('blob:')) URL.revokeObjectURL(d.viewUrl);
    state.docs = [];
    state.doc = null;
    state.busy = false;
    state.lang = 'en';
    state.messages = [];
    renderDoc();
  }
  function close() {
    endSession();
    minimise();
    renderMessages();
    (lastFocus && document.contains(lastFocus) ? lastFocus : openers[0])?.focus();
    announce('Care Navigator closed.');
  }
  function reset() {
    endSession();
    welcome();
    input.value = '';
    input.focus();
    announce('Conversation restarted.');
  }

  // --- Events ---
  for (const o of openers) o.addEventListener('click', event => { event.preventDefault(); open(); });
  for (const b of section.querySelectorAll('[data-chat-close]')) b.addEventListener('click', close);
  $('[data-chat-reset]').addEventListener('click', reset);
  recheck.addEventListener('click', () => { state.gateway = { status: 'idle' }; checkGateway(); });
  $('[data-doc-leave]').addEventListener('click', leaveDocument);
  docSwitch.addEventListener('change', () => {
    const d = state.docs.find(x => x.key === docSwitch.value);
    if (d && d !== state.doc) { activate(d); announce(`Now discussing your ${d.card.name.en.toLowerCase()}.`); }
  });
  attachButton.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => { const file = fileInput.files?.[0]; fileInput.value = ''; attachFile(file); });
  demoChip.addEventListener('click', () => toggleDemo());
  for (const b of demoList.querySelectorAll('[data-demo-file]')) {
    b.addEventListener('click', () => {
      const entry = config.demoDocuments.list.find(e => e.file === b.dataset.demoFile);
      if (entry && !state.busy) attachDemo(entry);
    });
  }
  $('[data-attach-remove]').addEventListener('click', removeAttachment);
  $('[data-attach-summarize]').addEventListener('click', explainAttachment);
  for (const b of suggestions) if (b.dataset.question) b.addEventListener('click', () => ask(b.dataset.question));
  // Dropping a file on the panel attaches it, like choosing it with the paperclip.
  shell.addEventListener('dragover', event => { if (event.dataTransfer?.types?.includes('Files')) event.preventDefault(); });
  shell.addEventListener('drop', event => { const file = event.dataTransfer?.files?.[0]; if (file) { event.preventDefault(); attachFile(file); } });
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
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!demoList.hidden) { toggleDemo(false); demoChip.focus(); return; }
      close();
      return;
    }
    if (event.key !== 'Tab' || !(state.open && phone.matches)) return;
    const focusable = [...section.querySelectorAll('a[href], button:not([disabled]), textarea, select, summary, [tabindex="0"]')].filter(x => x.offsetParent !== null);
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
  return { open, close, minimise, reset, ask, attachFile, attachDemo, state };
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
