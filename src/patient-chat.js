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
