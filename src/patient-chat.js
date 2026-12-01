// Care Navigator on the public website, opened from "Open AI chat".
//
// The website version of the MyHealth app's Care Navigator for a signed-in
// patient (lib/features/ai_chat/application/care_navigator.dart and
// presentation/care_navigator_panel.dart in Meftah7/myhealthcare_v2): the same
// panel, the same routing and the same MyHealth AI gateway endpoints.
//
//   - The paperclip attaches a PDF, Word (.docx) or text file, read in the
//     browser (patient-documents.js). "Attach the sample report" attaches the
//     bundled fictional sample the same way. Summarize starts the conversation
//     about it; the original file never leaves the browser.
//   - Emergencies, the privacy question and a plain "open X" are answered at once.
//   - With a document: "summarize" → document summary; app questions → the open
//     conversation; anything else → a lookup in the document (answers quote it).
//   - Without a document: MyHealth AI's open conversation (DeepSeek).
//   - When the gateway cannot be reached, answers are made on this device and labelled.

const APP_ACTIONS = {
  book_appointment: { route: '/patient/book', en: 'Book an Appointment', ar: 'احجز موعدًا' },
  open_appointments: { route: '/patient/book', en: 'Open appointments', ar: 'فتح المواعيد' },
  open_appointment_history: { route: '/patient/book/history', en: 'Open appointments', ar: 'فتح المواعيد' },
  open_records: { route: '/patient/timeline', en: 'Open Health Records', ar: 'فتح السجلات الصحية' },
  open_messages: { route: '/patient/home/messages', en: 'Message my doctor', ar: 'راسل طبيبك' },
  open_medications: { route: '/patient/timeline?view=medications', en: 'Open Medications', ar: 'فتح الأدوية' },
  open_sick_leave: { route: '/patient/timeline/documents', en: 'Open Documents', ar: 'فتح المستندات' },
  open_payments: { route: '/patient/home/billing', en: 'Open payments', ar: 'فتح المدفوعات' },
  open_profile: { route: '/patient/settings', en: 'Open My Profile', ar: 'فتح ملفي الشخصي' }
};

// Patient pages MyHealth AI may offer (navigation_routes in the app's
// assets/ai/myhealth_ai_knowledge.json). The gateway sends the button label.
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
    welcome: 'Hi! Ask me how to find something in the app, or attach a document (PDF, Word or text) to get a short summary.',
    emergency: 'If this is an emergency, call your local emergency number now (999 in Bahrain) or go to the nearest emergency department. This assistant cannot help in an emergency.',
    medical: 'I can help you understand what is written in your medical report, but I cannot provide medical advice. Please contact a healthcare professional for further assistance.',
    privacy: 'Your message and the recent conversation go to MyHealth AI, which removes names, IDs, phone numbers, emails and similar details before asking DeepSeek. An attached file is read in your browser and never uploaded; for a summary or a question about it, only its text is sent, with identifiers removed first.',
    fallback: 'I can help you book or manage appointments, find your records and documents, message your doctor, change settings, or summarize a document you attach. What would you like to do?',
    noReport: 'Tap the attachment button and choose a document (PDF, Word or text), then tap Summarize.',
    notFound: 'I couldn’t find that information in this document.',
    notListed: t => `This sample report does not list ${t}.`,
    lists: list => `It lists: ${list}.`,
    guideDown: 'MyHealth AI is not available for this answer. Try again.',
    offlineNote: reason => `${reason} This answer was made on this device.`,
    partial: 'This summary covers only part of the document.',
    fromDocument: 'From your document:',
    liveDisclaimer: 'AI summary of what the document says — not medical advice.',
    howMade: 'How this answer was made',
    madeDocument: 'MyHealth read the document on your device and removed names, patient and document IDs, profile details such as conditions and current medications, phone numbers, emails, addresses and some dates. It sent the remaining text to DeepSeek to make this answer. The original file was not sent. Medical details in the text may remain.',
    madeLocal: 'MyHealth reads documents locally. It does not send files or results to DeepSeek.',
    states: 'The document states',
    noValues: 'I could not reliably match any values to a supported test. Review the text in the original document.',
    attach: 'Attach a document',
    appNote: 'Opens the MyHealth demo app. Choose the Patient demo to continue.'
  },
  ar: {
    welcome: 'مرحبًا! اسألني عن طريقة الوصول إلى أي شيء في التطبيق، أو أرفق مستندًا (PDF أو Word أو نص) للحصول على ملخص قصير.',
    emergency: 'إذا كانت هذه حالة طارئة، اتصل برقم الطوارئ المحلي الآن (999 في البحرين) أو توجّه إلى أقرب قسم طوارئ. لا يستطيع هذا المساعد المساعدة في حالات الطوارئ.',
    medical: 'يمكنني مساعدتك في فهم ما هو مكتوب في تقريرك الطبي، لكن لا يمكنني تقديم نصيحة طبية. يرجى التواصل مع مختص رعاية صحية لمزيد من المساعدة.',
    privacy: 'تُرسل رسالتك والمحادثة الأخيرة إلى مساعد ماي هيلث الذكي، الذي يحذف الأسماء والمعرّفات وأرقام الهواتف والبريد الإلكتروني وما شابهها قبل سؤال DeepSeek. يُقرأ الملف المرفق في متصفحك ولا يُرفع أبدًا؛ وعند طلب ملخص أو سؤال عنه يُرسل نصه فقط بعد حذف المعرّفات.',
    fallback: 'يمكنني مساعدتك في حجز المواعيد وإدارتها، والعثور على سجلاتك ومستنداتك، ومراسلة طبيبك، وتغيير الإعدادات، أو تلخيص مستند ترفقه. ماذا تريد أن تفعل؟',
    noReport: 'اضغط زر الإرفاق واختر مستندًا (PDF أو Word أو ملفًا نصيًا)، ثم اضغط «لخّص».',
    notFound: 'لم أجد هذه المعلومة في هذا المستند.',
    notListed: t => `لا يذكر تقرير العينة ${t}.`,
    lists: list => `يذكر: ${list}.`,
    guideDown: 'مساعد ماي هيلث الذكي غير متاح لهذه الإجابة. حاول مرة أخرى.',
    offlineNote: reason => `${reason} أُعدت هذه الإجابة على هذا الجهاز.`,
    partial: 'يغطي هذا الملخص جزءًا فقط من المستند.',
    fromDocument: 'من مستندك:',
    liveDisclaimer: 'ملخص بالذكاء الاصطناعي لما يذكره المستند — ليس نصيحة طبية.',
    howMade: 'كيف أُعدت هذه الإجابة؟',
    madeDocument: 'قرأ ماي هيلث المستند على جهازك، وحذف الأسماء ومعرّفات المريض والمستند وبيانات الملف الصحي مثل الحالات الصحية والأدوية الحالية، بالإضافة إلى أرقام الهواتف والبريد الإلكتروني والعناوين وبعض التواريخ. ثم أرسل النص المتبقي إلى DeepSeek لإعداد هذه الإجابة. لم يُرسل الملف الأصلي. قد تبقى تفاصيل طبية في النص.',
    madeLocal: 'تتم قراءة المستندات محليًا. لا تُرسل الملفات أو النتائج إلى DeepSeek.',
    states: 'يذكر المستند',
    noValues: 'لم أتمكن من مطابقة نتائج واضحة مع فحوصات مدعومة. راجع النص في المستند الأصلي.',
    attach: 'إرفاق مستند',
    appNote: 'يفتح تطبيق ماي هيلث التجريبي. اختر حساب المريض التجريبي للمتابعة.'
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
  notes: CHAT_SVG('<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>')
};

/** The icon the app shows on a page button. */
function targetIcon(id) {
  if (/appointment|book|visit/.test(id)) return CHAT_ICONS.calendar;
  if (/message/.test(id)) return CHAT_ICONS.chat;
  if (/medication/.test(id)) return CHAT_ICONS.medication;
  if (/records|imaging|allerg|summary|vitals/.test(id)) return CHAT_ICONS.folder;
  if (/sick_leave|document|policy/.test(id)) return CHAT_ICONS.document;
  if (/payment|billing/.test(id)) return CHAT_ICONS.payments;
  if (/profile|personal|preferences|family|health_details/.test(id)) return CHAT_ICONS.account;
  if (/doctor|clinic|specialty/.test(id)) return CHAT_ICONS.doctor;
  if (/emergency/.test(id)) return CHAT_ICONS.emergency;
  return CHAT_ICONS.open;
}

// The app's source labels (care_navigator_panel.dart). Fixed replies,
// emergencies and medical refusals carry no label, as in the app.
const LABELS = {
  deepseek: [CHAT_ICONS.sparkle, 'DeepSeek', 'DeepSeek'],
  saved: [CHAT_ICONS.history, 'Saved general explanation', 'شرح عام محفوظ'],
  device: [CHAT_ICONS.memory, 'On-device summary · not AI', 'ملخص على الجهاز · ليس ذكاءً اصطناعيًا'],
  guide: [CHAT_ICONS.memory, 'On-device guide · not AI', 'دليل على الجهاز · ليس ذكاءً اصطناعيًا'],
  error: [CHAT_ICONS.error, 'Not answered', 'لم تتم الإجابة']
};

// --- The bundled sample report ------------------------------------------------

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function fetchSampleBytes(config, signal) {
  let response;
  try {
    response = await fetch(new URL(config.sample.pdf, document.baseURI), { signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : signal });
  } catch {
    if (signal.aborted) throw Object.assign(new Error('cancelled'), { cancelled: true });
    throw new Error('The sample PDF could not be downloaded. Check your connection.');
  }
  if (!response.ok) throw new Error(`The sample PDF could not be found (HTTP ${response.status}).`);
  return new Uint8Array(await response.arrayBuffer());
}

/** The sample PDF read with its own parser, for answers made on this device. */
async function readSamplePdf(bytes, config) {
  const pdfjs = await loadPdfjs(config);
  const doc = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise;
  try {
    const pages = await readPdfLines(doc);
    const report = parseSampleReport(pages);
    if (!report.title || !report.results.length) throw new DocumentProblem('malformed');
    return { sha256: await sha256Hex(bytes), report, facts: reportFacts(report), pages, results: report.results, text: pages.flatMap(p => p.lines.map(l => l.text)).join('\n') };
  } finally {
    doc.destroy();
  }
}

// --- Answers made on this device (no AI) ---------------------------------------

function localReportAnswer(sample, intent, lang, test) {
  const t = TEXT[lang];
  const { report, facts } = sample;
  const fact = field => facts.get(field);
  const results = report.results;
  const listResults = sep => results.map(r => `${r.label}: ${r.text}`).join(sep);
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
      return { text: `${t.notListed(ar ? test.ar : test.en)} ${t.lists(results.map(r => r.label).join(ar ? '، ' : ', '))}`, citations: allPages(resultFields) };
    case 'unknown':
      return { text: `${t.notFound} ${t.lists(results.map(r => r.label).join(ar ? '، ' : ', '))}`, citations: allPages(resultFields) };
    default: {
      const r = fact(intent);
      return r ? { text: ar ? `يذكر التقرير أن نتيجة ${r.label} هي ${r.text}.` : `The report lists ${r.label} as ${r.text}.`, citations: [r] } : { text: t.notFound, citations: [] };
    }
  }
}

/** A summary made on this device for any document: what it states, word for word. */
function localDocumentSummary(text, lang) {
  const t = TEXT[lang];
  // Lines with a name, ID, phone or similar are left out (they would be redacted).
  const lines = text.split('\n').map(l => l.trim())
    .filter(l => l.length >= 12 && /\p{L}/u.test(l) && redactDocumentText(l) === l).slice(0, 4);
  return [t.noValues, ...lines.map(l => `${t.states} “${l.length > 200 ? `${l.slice(0, 200)}…` : l}”`)].join('\n');
}

/** The PDF pages a quote from the document appears on. */
function quotePages(doc, quotes) {
  if (!doc.pages) return [];
  const squash = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const pages = new Set();
  for (const q of quotes) {
    // The gateway quotes the redacted text: match the parts around "[id]" and similar.
    const parts = squash(q).split(/\[(?:id|removed|name|date|phone|number|email|link)\]/).map(s => s.trim()).filter(Boolean);
    for (const p of doc.pages) {
      const text = squash(p.lines.map(l => l.text).join(' '));
      if (parts.length && parts.every(part => text.includes(part))) pages.add(p.page);
    }
  }
  return [...pages].filter(Number.isInteger).map(page => ({ page }));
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
  const recheck = $('[data-chat-recheck]');
  const docBar = $('[data-doc]');
  const docTitle = $('[data-doc-title]');
  const docView = $('[data-doc-view]');
  const card = $('[data-attach]');
  const fileInput = $('[data-attach-input]');
  const attachButton = $('[data-attach-open]');
  const sampleChip = $('[data-attach-sample]');
  const suggestions = [...section.querySelectorAll('[data-chat-suggest] button')];
  const phone = window.matchMedia('(max-width: 760px)');
  const gateway = createGatewayClient(config);

  const state = { open: false, messages: [], busy: false, doc: null, attachment: null, gateway: { status: gateway.enabled ? 'idle' : 'off' }, session: 0 };
  let answerAbort = null;
  let attachAbort = null;
  let lastFocus = null;
  let ids = 0;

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

  // --- The document being discussed, and the attachment card ---
  function renderDoc() {
    const d = state.doc;
    docBar.hidden = !d;
    if (d) {
      docTitle.textContent = `Document: ${d.title}`;
      docView.hidden = !d.viewUrl;
      if (d.viewUrl) docView.href = d.viewUrl;
    }
    input.placeholder = d ? 'Ask what this document says…' : 'Ask about the app…';
    sampleChip.hidden = Boolean(d || state.attachment);
  }
  function renderAttachment() {
    const a = state.attachment;
    card.hidden = !a;
    sampleChip.hidden = Boolean(state.doc || a);
    if (!a) return;
    card.classList.toggle('failed', a.status === 'failed');
    $('.mh-attach-icon').innerHTML = { pdf: CHAT_ICONS.pdf, docx: CHAT_ICONS.document, doc: CHAT_ICONS.document, txt: CHAT_ICONS.notes }[a.format] ?? CHAT_ICONS.document;
    $('[data-attach-name]').textContent = a.name;
    $('[data-attach-meta]').textContent = `${formatFileSize(a.size)} · ${DOC_TYPES[a.format] ?? '—'}`;
    const live = state.gateway.status === 'ready' || (gateway.enabled && state.gateway.status !== 'unavailable');
    $('[data-attach-status]').textContent = {
      reading: a.page ? `Reading page ${a.page} of ${a.total} on this device…` : 'Reading the text on this device…',
      ready: `Ready · ${a.chars} characters read — tap Summarize when you want`,
      summarizing: live ? 'Writing the summary…' : 'Making the summary on this device…',
      failed: a.error
    }[a.status];
    $('[data-attach-progress]').hidden = !['reading', 'summarizing'].includes(a.status);
    const summarize = $('[data-attach-summarize]');
    summarize.hidden = a.status !== 'ready';
    summarize.disabled = state.busy;
    $('[data-attach-remove]').setAttribute('aria-label', ['reading', 'summarizing'].includes(a.status) ? 'Cancel' : 'Remove');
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
  function small(text, className = 'mh-small') {
    const p = document.createElement('p');
    p.className = className;
    p.textContent = text;
    return p;
  }
  function appButton(href, label, icon, lang) {
    const a = document.createElement('a');
    a.className = 'mh-action';
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.innerHTML = icon;
    a.append(document.createTextNode(label));
    const hint = document.createElement('span');
    hint.className = 'sr-only';
    hint.textContent = ` (${TEXT[lang].appNote} Opens in a new tab.)`;
    a.append(hint);
    return a;
  }
  function messageNode(m) {
    const lang = m.lang === 'ar' ? 'ar' : 'en';
    const t = TEXT[lang];
    const el = document.createElement('div');
    el.className = `mh-msg ${m.role}${m.alert ? ' alert' : ''}${m.label === 'error' ? ' error' : ''}`;
    el.dataset.id = m.id;
    if (lang === 'ar') { el.dir = 'rtl'; el.lang = 'ar'; }
    const who = document.createElement('span');
    who.className = 'sr-only';
    who.textContent = m.role === 'user' ? 'You said: ' : 'Care Navigator: ';
    el.append(who);
    if (m.pending) {
      const dots = document.createElement('span');
      dots.className = 'mh-typing';
      dots.setAttribute('aria-label', 'Answering');
      dots.innerHTML = '<i></i><i></i><i></i>';
      el.append(dots);
      return el;
    }
    if (m.label) {
      const [icon, en, ar] = LABELS[m.label];
      const label = document.createElement('span');
      label.className = 'mh-source';
      label.innerHTML = icon;
      label.append(document.createTextNode(lang === 'ar' ? ar : en));
      el.append(label);
    }
    const text = document.createElement('p');
    text.textContent = m.text;
    el.append(text);
    if (m.quotes?.length) {
      el.append(small(t.fromDocument));
      for (const q of m.quotes) {
        const quote = document.createElement('blockquote');
        quote.className = 'mh-quote';
        quote.textContent = q;
        el.append(quote);
      }
    }
    if (m.citations?.length) {
      const pages = [...new Set(m.citations.map(c => c.page))].sort((a, b) => a - b);
      el.append(small(lang === 'ar' ? `الصفحة ${pages.join('، ')}` : `Page${pages.length > 1 ? 's' : ''} ${pages.join(', ')}`));
    }
    if (m.note) el.append(small(m.note, 'mh-note'));
    if (m.details) {
      const details = document.createElement('details');
      details.className = 'mh-details';
      const summary = document.createElement('summary');
      summary.textContent = t.howMade;
      const body = document.createElement('p');
      body.textContent = m.details;
      details.append(summary, body);
      el.append(details);
    }
    if (m.disclaimer) el.append(small(t.liveDisclaimer));
    const buttons = [
      ...(m.actions ?? []).filter(id => APP_ACTIONS[id]).map(id => appButton(appLink(APP_ACTIONS[id].route), APP_ACTIONS[id][lang], targetIcon(id), lang)),
      ...(m.targets ?? []).filter(tg => TARGET_ROUTES[tg.id] && tg.label).map(tg => appButton(appLink(TARGET_ROUTES[tg.id]), tg.label, targetIcon(tg.id), lang))
    ];
    if (m.attachAction) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mh-action';
      b.innerHTML = CHAT_ICONS.attach;
      b.append(document.createTextNode(t.attach));
      b.addEventListener('click', () => fileInput.click());
      buttons.push(b);
    }
    if (buttons.length || m.retry) {
      const row = document.createElement('div');
      row.className = 'mh-actions';
      row.append(...buttons);
      if (m.retry) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mh-retry';
        b.innerHTML = CHAT_ICONS.refresh;
        b.append(document.createTextNode(lang === 'ar' ? 'حاول مرة أخرى' : 'Try again'));
        b.disabled = state.busy;
        b.addEventListener('click', () => retry(m));
        row.append(b);
      }
      el.append(row);
    }
    return el;
  }
  function renderMessages() {
    log.replaceChildren(...state.messages.map(messageNode));
    log.scrollTop = log.scrollHeight;
    send.disabled = state.busy;
    for (const b of suggestions) b.disabled = state.busy;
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
      state.gateway = health.ready && health.assistant ? { status: 'ready', documents: health.assistantDocuments === true } : { status: 'unavailable', kind: 'unavailable', reason: 'The AI service is not configured.' };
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

  // --- Attaching a document (document_attachment.dart) ---
  async function attach(name, size, load, { sample = false } = {}) {
    removeAttachment();
    const session = state.session;
    attachAbort = new AbortController();
    const signal = attachAbort.signal;
    const format = documentFormat(name);
    state.attachment = { name, size, format, status: 'reading', sample };
    renderAttachment();
    announce(`Reading ${name}.`);
    const current = () => session === state.session && state.attachment && !signal.aborted;
    try {
      const bytes = await load(signal);
      if (!current()) return;
      state.attachment.size = bytes.length;
      let read;
      if (sample) {
        const parsed = await readSamplePdf(bytes, config);
        read = { format: 'pdf', text: parsed.text, pages: parsed.pages, complete: true, sample: parsed };
      } else {
        read = await readAttachedDocument(name, bytes, config, (page, total) => {
          if (!current()) return;
          Object.assign(state.attachment, { page, total });
          renderAttachment();
        });
      }
      if (!current()) return;
      Object.assign(state.attachment, { status: 'ready', chars: read.text.length, read, bytes });
      renderAttachment();
      announce(`${name} is ready. Tap Summarize when you want.`);
    } catch (error) {
      if (!current() || error.cancelled) return;
      Object.assign(state.attachment, { status: 'failed', error: error instanceof DocumentProblem ? error.message : (error.message || DOC_PROBLEMS.malformed) });
      renderAttachment();
      announce(state.attachment.error);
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
  function attachSample() {
    attach(config.sample.file, 0, signal => fetchSampleBytes(config, signal), { sample: true });
  }
  function removeAttachment() {
    attachAbort?.abort();
    attachAbort = null;
    if (state.attachment?.status === 'summarizing') answerAbort?.abort();
    state.attachment = null;
    renderAttachment();
  }
  /** Summarize: the document becomes the subject of the conversation (showLocalAttachment). */
  async function summarizeAttachment() {
    const a = state.attachment;
    if (!a || a.status !== 'ready' || state.busy) return;
    if (state.doc?.viewUrl?.startsWith('blob:')) URL.revokeObjectURL(state.doc.viewUrl);
    const title = a.sample ? a.read.sample.report.title.value : a.name.replace(/\.(pdf|docx?|txt)$/i, '').trim() || 'Uploaded document';
    state.doc = {
      name: a.name, title, format: a.read.format, text: a.read.text, pages: a.read.pages, complete: a.read.complete,
      sample: a.read.sample ?? null,
      viewUrl: a.sample ? new URL(config.sample.pdf, document.baseURI).href : a.read.format === 'pdf' ? URL.createObjectURL(new Blob([a.bytes], { type: 'application/pdf' })) : null
    };
    a.status = 'summarizing';
    renderDoc();
    renderAttachment();
    const user = add({ role: 'user', text: `📎 ${title}`, lang: 'en', isDocument: true });
    await run(user, (u, pending) => summarize(u, pending));
    if (state.attachment === a) { state.attachment = null; renderAttachment(); }
  }
  /** Leave this document: the app starts over (leaveReport → reset). */
  function leaveDocument() { reset(); }

  // --- Conversation history, as the app sends it ---
  const turns = (channel, before) => state.messages
    .filter(m => m.channel === channel && !m.pending && m.label !== 'error' && m.text.trim() && m.id < before.id)
    .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', text: redactPersonalText(m.text), targets: (m.targets ?? []).map(tg => tg.id) }));
  const documentText = () => redactDocumentText(state.doc.text).trim();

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
    try {
      answerAbort = new AbortController();
      const r = await gateway.assistant({ message: redactPersonalText(q.text), history: turns('assistant', user), lang: q.lang, hasDocument: Boolean(state.doc) }, answerAbort.signal);
      const label = r.fixed || r.emergency || r.medical ? undefined : { deepseek: 'deepseek', cache: 'saved', local: 'guide' }[r.source];
      replace(pending, {
        pending: false, channel: 'assistant', text: r.message, lang: isArabicText(r.message) ? 'ar' : 'en',
        label, alert: r.emergency, note: r.note ?? undefined, targets: r.targets
      });
    } catch (error) {
      return failed(error, q, pending, user);
    }
  }

  async function summarize(user, pending) {
    const doc = state.doc;
    const lang = 'en';
    const t = TEXT[lang];
    const q = { kind: 'summary', lang, text: 'Summarize this document' };
    user.channel = 'document';
    if (gateway.enabled && state.gateway.status !== 'ready') await checkGateway();
    if (state.doc !== doc) return;
    if (state.gateway.status === 'ready' && state.gateway.documents) {
      try {
        answerAbort = new AbortController();
        const s = await gateway.summarize({ text: documentText(), lang, complete: doc.complete }, answerAbort.signal);
        if (s.readable) {
          replace(pending, {
            pending: false, channel: 'document', lang, label: 'deepseek',
            text: [s.overview, ...s.points.map(p => `• ${p}`)].join('\n'),
            quotes: s.quotes, note: s.complete ? undefined : t.partial, details: t.madeDocument, disclaimer: true
          });
          return;
        }
      } catch (error) {
        if (error.kind === 'cancelled') return;
        if (!OFFLINE_KINDS.includes(error.kind)) {
          replace(pending, { pending: false, text: error.message, label: 'error', lang, retry: { id: user.id } });
          return;
        }
        state.gateway = { status: 'unavailable', kind: error.kind, reason: error.message };
        renderGateway();
      }
    }
    // The summary made on this device.
    const local = doc.sample ? localReportAnswer(doc.sample, 'summary', lang) : { text: localDocumentSummary(doc.text, lang), citations: [] };
    replace(pending, {
      pending: false, channel: 'document', lang, label: 'device', text: local.text, citations: local.citations,
      note: doc.complete ? undefined : t.partial, details: t.madeLocal
    });
  }

  async function askDocument(q, pending, user) {
    user.channel = 'document';
    const t = TEXT[q.lang];
    const doc = state.doc;
    try {
      answerAbort = new AbortController();
      const a = await gateway.ask({ text: documentText(), question: redactPersonalText(q.text), history: turns('document', user) }, answerAbort.signal);
      const lang = isArabicText(a.answer) ? 'ar' : 'en';
      if (a.refusal || a.emergency) {
        replace(pending, { pending: false, channel: 'document', lang, text: a.answer, alert: a.emergency, note: a.note ?? undefined, actions: a.actions });
        return;
      }
      replace(pending, {
        pending: false, channel: 'document', lang, label: 'deepseek', text: a.answer, quotes: a.quotes,
        citations: a.quotes.length ? quotePages(doc, a.quotes) : undefined,
        note: a.note ?? undefined, actions: a.actions, details: t.madeDocument, disclaimer: a.supported
      });
    } catch (error) {
      return failed(error, q, pending, user);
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

  /** Without MyHealth AI: the saved MyHealth guide and, for the sample, the browser's own reading. */
  function respondOffline(q, pending, reason) {
    const t = TEXT[q.lang];
    const ar = q.lang === 'ar';
    const note = reason ? t.offlineNote(reason) : undefined;
    const done = next => replace(pending, { pending: false, lang: q.lang, note, ...next });
    const sample = state.doc?.sample;
    switch (q.kind) {
      case 'medical': return done({ text: t.medical, actions: ['open_messages', 'book_appointment'], note: undefined });
      case 'report':
        if (sample) {
          const local = localReportAnswer(sample, q.intent, q.lang, q.test);
          return done({ text: local.text, citations: local.citations, label: 'device' });
        }
        return done({ text: t.guideDown, label: 'error', retry: q.userId ? { id: q.userId } : undefined });
      case 'guide':
      case 'definition':
        if (q.action) return done({ text: NAV_TEXT[q.action][ar ? 1 : 0], label: 'guide', actions: [q.action] });
        return done({ text: t.guideDown, label: 'error', retry: q.userId ? { id: q.userId } : undefined });
      case 'navigate': return done({ text: q.actions.map(a => NAV_TEXT[a][ar ? 1 : 0]).join(' '), label: 'guide', actions: q.actions });
      default: return done({ text: t.fallback, label: 'guide' });
    }
  }

  /** How the app's Care Navigator routes one message (CareNavigator._handle). */
  async function respond(user, pending) {
    const session = state.session;
    const text = user.text;
    const lang = isArabicText(text) ? 'ar' : 'en';
    const t = TEXT[lang];
    const doc = state.doc;
    if (isEmergencyStatement(text)) return replace(pending, { pending: false, lang, text: t.emergency, alert: true });
    if (PRIVACY.test(text)) return replace(pending, { pending: false, lang, text: t.privacy });
    const parsed = doc ? (doc.sample ?? { results: [], text: doc.text }) : null;
    const q = { ...classifyQuestion(text, parsed), text, userId: user.id };
    if (q.kind === 'guide' && q.direct) {
      return replace(pending, { pending: false, lang, text: NAV_TEXT[q.action][lang === 'ar' ? 1 : 0], actions: [q.action] });
    }
    if (gateway.enabled && state.gateway.status !== 'ready') await checkGateway();
    if (session !== state.session) return;
    if (state.gateway.status !== 'ready') {
      if (isSummaryRequest(text) && doc) return summarize(user, pending);
      const reason = gateway.enabled ? (state.gateway.reason ?? t.guideDown) : null;
      return respondOffline(doc?.sample ? q : { ...q, kind: q.kind === 'report' && !doc ? 'fallback' : q.kind }, pending, reason);
    }
    if (doc && q.kind === 'definition') return answerGuide(q, pending, user);
    const topic = appGuideTopic(text);
    if (topic && !isSummaryRequest(text)) return converse(q, pending, user);
    if (isSummaryRequest(text)) {
      if (doc) return summarize(user, pending);
      return replace(pending, { pending: false, lang, text: t.noReport, attachAction: true });
    }
    if (!doc) return converse(q, pending, user);
    if (q.kind === 'navigate') return replace(pending, { pending: false, lang, text: q.actions.map(a => NAV_TEXT[a][lang === 'ar' ? 1 : 0]).join('\n'), actions: q.actions });
    if (isSmallTalk(text)) return converse(q, pending, user);
    if (!state.gateway.documents) return respondOffline(q, pending, t.guideDown);
    return askDocument(q, pending, user);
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
        if (last?.role === 'assistant' && !last.pending) announce(last.text);
      }
    }
  }

  async function ask(raw) {
    const text = raw.trim().slice(0, 1000);
    if (!text || state.busy) return false;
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
    await run(user, user.isDocument ? (u, p) => summarize(u, p) : respond);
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
  /** Starts over: cancels anything in flight, the attachment and the document included. */
  function endSession() {
    state.session++;
    answerAbort?.abort();
    removeAttachment();
    if (state.doc?.viewUrl?.startsWith('blob:')) URL.revokeObjectURL(state.doc.viewUrl);
    state.doc = null;
    state.busy = false;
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
  attachButton.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => { const file = fileInput.files?.[0]; fileInput.value = ''; attachFile(file); });
  sampleChip.addEventListener('click', attachSample);
  $('[data-attach-remove]').addEventListener('click', removeAttachment);
  $('[data-attach-summarize]').addEventListener('click', summarizeAttachment);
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
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab' || !(state.open && phone.matches)) return;
    const focusable = [...section.querySelectorAll('a[href], button:not([disabled]), textarea, summary, [tabindex="0"]')].filter(el => el.offsetParent !== null);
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
  return { open, close, minimise, reset, ask, attachFile, attachSample, state };
}
