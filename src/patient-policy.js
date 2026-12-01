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
