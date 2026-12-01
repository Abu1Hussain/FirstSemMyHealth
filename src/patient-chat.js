// MyHealth AI Chat on the public website: one chat, opened from "Open AI chat".
//
// It works like the MyHealth app's Care Navigator for a signed-in patient with
// a document attached (lib/features/ai_chat/application/care_navigator.dart in
// Meftah7/myhealthcare_v2). The attached document is the bundled fictional
// sample PDF, read in the browser with pdf.js.
//
//   - Emergencies and a plain "open X" are answered at once, as in the app.
//   - "Summarize" goes to MyHealth AI's document summary; questions about what
//     the report says go to its document lookup (answers quote the document).
//   - Everything else is MyHealth AI's open conversation (DeepSeek through the
//     MyHealth gateway): the same replies, refusals and page buttons as the app.
//   - When the gateway cannot be reached, the chat answers from its own reading
//     of the PDF and the saved MyHealth guide, and labels those answers.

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
    welcome: 'Hi! I’m MyHealth AI. The sample report is attached. Ask me to summarize it, ask what it says, or ask how to do something in MyHealth.',
    emergency: 'If this is an emergency, call your local emergency number now (999 in Bahrain) or go to the nearest emergency department. This assistant cannot help in an emergency.',
    medical: 'I can help you understand what is written in your medical report, but I cannot provide medical advice. Please contact a healthcare professional for further assistance.',
    privacy: 'This demo reads the fictional sample PDF in your browser. Your message and the recent conversation are sent to MyHealth AI, which removes names, IDs, phone numbers, emails and similar details before asking DeepSeek. For a summary or a question about the report, the sample’s text is sent the same way. The PDF file itself is not sent.',
    fallback: 'I can help you book or manage appointments, find your records and documents, message your doctor, change settings, or summarize a document you attach. What would you like to do?',
    notFound: 'I couldn’t find that information in this document.',
    notListed: t => `This sample report does not list ${t}.`,
    lists: list => `It lists: ${list}.`,
    docError: 'I can’t read the sample report right now, so I can’t answer report questions yet. Use “Try again” on the report above.',
    guideDown: 'MyHealth AI is not available for this answer. Try again.',
    offlineNote: reason => `${reason} This answer was made on this device.`,
    partial: 'This summary covers only part of the document.',
    fromDocument: 'From your document:',
    liveDisclaimer: 'AI summary of what the document says — not medical advice.',
    howMade: 'How this answer was made',
    madeDocument: 'MyHealth read the sample document in your browser. The gateway removed names, patient and document IDs, phone numbers, emails, addresses and some dates, then sent the remaining text to DeepSeek to make this answer. The PDF file was not sent.',
    answering: 'Answering…',
    appNote: 'Opens the MyHealth demo app. Choose the Patient demo to continue.'
  },
  ar: {
    welcome: 'مرحبًا! أنا مساعد ماي هيلث الذكي. تقرير العينة مرفق. اطلب مني تلخيصه، أو اسأل عمّا يذكره، أو عن طريقة القيام بشيء في ماي هيلث.',
    emergency: 'إذا كانت هذه حالة طارئة، اتصل برقم الطوارئ المحلي الآن (999 في البحرين) أو توجّه إلى أقرب قسم طوارئ. لا يستطيع هذا المساعد المساعدة في حالات الطوارئ.',
    medical: 'يمكنني مساعدتك في فهم ما هو مكتوب في تقريرك الطبي، لكن لا يمكنني تقديم نصيحة طبية. يرجى التواصل مع مختص رعاية صحية لمزيد من المساعدة.',
    privacy: 'يقرأ هذا العرض ملف PDF الخيالي في متصفحك. تُرسل رسالتك والمحادثة الأخيرة إلى مساعد ماي هيلث الذكي، الذي يحذف الأسماء والمعرّفات وأرقام الهواتف والبريد الإلكتروني وما شابهها قبل سؤال DeepSeek. وعند طلب ملخص أو سؤال عن التقرير يُرسل نص العينة بالطريقة نفسها. لا يُرسل ملف PDF نفسه.',
    fallback: 'يمكنني مساعدتك في حجز المواعيد وإدارتها، والعثور على سجلاتك ومستنداتك، ومراسلة طبيبك، وتغيير الإعدادات، أو تلخيص مستند ترفقه. ماذا تريد أن تفعل؟',
    notFound: 'لم أجد هذه المعلومة في هذا المستند.',
    notListed: t => `لا يذكر تقرير العينة ${t}.`,
    lists: list => `يذكر: ${list}.`,
    docError: 'لا يمكنني قراءة تقرير العينة الآن، لذلك لا يمكنني الإجابة عن أسئلة التقرير بعد. استخدم «حاول مرة أخرى» على التقرير في الأعلى.',
    guideDown: 'مساعد ماي هيلث الذكي غير متاح لهذه الإجابة. حاول مرة أخرى.',
    offlineNote: reason => `${reason} أُعدت هذه الإجابة على هذا الجهاز.`,
    partial: 'يغطي هذا الملخص جزءًا فقط من المستند.',
    fromDocument: 'من مستندك:',
    liveDisclaimer: 'ملخص بالذكاء الاصطناعي لما يذكره المستند — ليس نصيحة طبية.',
    howMade: 'كيف أُعدت هذه الإجابة؟',
    madeDocument: 'قرأ ماي هيلث مستند العينة في متصفحك. حذفت الخدمة الأسماء ومعرّفات المريض والمستند وأرقام الهواتف والبريد الإلكتروني والعناوين وبعض التواريخ، ثم أرسلت النص المتبقي إلى DeepSeek لإعداد هذه الإجابة. لم يُرسل ملف PDF.',
    answering: 'جارٍ الإجابة…',
    appNote: 'يفتح تطبيق ماي هيلث التجريبي. اختر حساب المريض التجريبي للمتابعة.'
  }
};

// The app's source labels (care_navigator_panel.dart). Fixed replies,
// emergencies and medical refusals carry no label, as in the app.
const LABELS = {
  deepseek: ['DeepSeek', 'DeepSeek'],
  saved: ['Saved general explanation', 'شرح عام محفوظ'],
  device: ['Read on this device · not AI', 'مقروء على هذا الجهاز · ليس ذكاءً اصطناعيًا'],
  guide: ['On-device guide · not AI', 'دليل على الجهاز · ليس ذكاءً اصطناعيًا'],
  error: ['Not answered', 'لم تتم الإجابة']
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

// --- Answers built from this browser's reading of the PDF (offline) ---------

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

/** The PDF pages a quote from the document appears on. */
function quotePages(doc, quotes) {
  const squash = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const pages = new Set();
  for (const q of quotes) {
    // The gateway quotes the redacted text: match the parts around "[id]" and similar.
    const parts = squash(q).split(/\[(?:id|removed|name)\]/).map(s => s.trim()).filter(Boolean);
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
  const appLink = route => `${config.appBase}#${route}`;

  // --- Status lines ---
  function renderGateway() {
    const g = state.gateway;
    const text = {
      off: 'MyHealth AI is not connected on this page · answers are made on this device',
      idle: 'MyHealth AI: not checked yet',
      checking: 'Connecting to MyHealth AI…',
      waking: 'Waking up MyHealth AI (this can take up to a minute)…',
      ready: 'MyHealth AI connected · DeepSeek',
      unavailable: `MyHealth AI unavailable · answers are made on this device${g.reason ? ` (${g.reason})` : ''}`
    }[g.status];
    gatewayLine.textContent = text;
    gatewayLine.dataset.state = g.status;
  }
  function renderDoc() {
    const d = state.doc;
    docTitle.textContent = d.status === 'ready' ? d.data.report.title.value : config.sample.file;
    docState.textContent = {
      idle: 'Not opened yet', loading: 'Reading the PDF on this device…',
      ready: d.status === 'ready' ? `PDF · ${d.data.report.pageCount} page${d.data.report.pageCount === 1 ? '' : 's'} · attached` : '',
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
  function appButton(href, text, lang) {
    const a = document.createElement('a');
    a.className = 'mh-action';
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = text;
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
    el.className = `mh-msg ${m.role}${m.alert ? ' alert' : ''}${m.pending ? ' pending' : ''}${m.label === 'error' ? ' error' : ''}`;
    el.dataset.id = m.id;
    if (lang === 'ar') { el.dir = 'rtl'; el.lang = 'ar'; }
    const who = document.createElement('span');
    who.className = 'sr-only';
    who.textContent = m.role === 'user' ? 'You said: ' : 'MyHealth AI: ';
    const text = document.createElement('p');
    text.textContent = m.text;
    el.append(who, text);
    if (m.label) {
      const label = document.createElement('span');
      label.className = `mh-source ${m.label}`;
      label.textContent = LABELS[m.label][lang === 'ar' ? 1 : 0];
      el.prepend(label);
    }
    if (m.quotes?.length) {
      const head = document.createElement('p');
      head.className = 'mh-cite';
      head.textContent = t.fromDocument;
      el.append(head);
      for (const q of m.quotes) {
        const quote = document.createElement('blockquote');
        quote.className = 'mh-quote';
        quote.textContent = q;
        el.append(quote);
      }
    }
    if (m.citations?.length) {
      const pages = [...new Set(m.citations.map(c => c.page))].sort((a, b) => a - b);
      const cite = document.createElement('p');
      cite.className = 'mh-cite';
      cite.textContent = lang === 'ar' ? `المصدر: ملف PDF للعينة، صفحة ${pages.join('، ')}` : `Source: sample PDF, page${pages.length > 1 ? 's' : ''} ${pages.join(', ')}`;
      el.append(cite);
    }
    if (m.note) {
      const note = document.createElement('p');
      note.className = 'mh-note';
      note.textContent = m.note;
      el.append(note);
    }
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
    if (m.disclaimer) {
      const d = document.createElement('p');
      d.className = 'mh-cite';
      d.textContent = t.liveDisclaimer;
      el.append(d);
    }
    const buttons = [
      ...(m.actions ?? []).filter(id => APP_ACTIONS[id]).map(id => [appLink(APP_ACTIONS[id].route), APP_ACTIONS[id][lang]]),
      ...(m.targets ?? []).filter(tg => TARGET_ROUTES[tg.id] && tg.label).map(tg => [appLink(TARGET_ROUTES[tg.id]), tg.label])
    ];
    if (buttons.length || m.retry) {
      const row = document.createElement('div');
      row.className = 'mh-actions';
      for (const [href, label] of buttons) row.append(appButton(href, label, lang));
      if (m.retry) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mh-retry';
        b.textContent = lang === 'ar' ? 'حاول مرة أخرى' : 'Try again';
        b.disabled = state.busy;
        b.addEventListener('click', () => retry(m));
        row.append(b);
      }
      el.append(row);
      if (buttons.length) {
        const note = document.createElement('p');
        note.className = 'mh-app-note';
        note.textContent = t.appNote;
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
      announce(`Sample report attached: ${data.report.title.value}.`);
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
  let healthPromise = null;
  function checkGateway() {
    if (!gateway.enabled || state.gateway.status === 'ready') return Promise.resolve();
    if (healthPromise) return healthPromise;
    state.gateway = { status: 'checking' };
    renderGateway();
    wakeTimer = window.setTimeout(() => { if (state.gateway.status === 'checking') { state.gateway = { status: 'waking' }; renderGateway(); } }, 6000);
    healthPromise = gateway.health().then(health => {
      state.gateway = health.ready && health.assistant ? { status: 'ready', documents: health.assistantDocuments === true } : { status: 'unavailable', reason: 'not configured' };
    }, error => {
      state.gateway = { status: 'unavailable', reason: error.message.replace(/\.$/, '') };
    }).finally(() => {
      window.clearTimeout(wakeTimer);
      healthPromise = null;
      renderGateway();
    });
    return healthPromise;
  }

  // --- Conversation history, as the app sends it ---
  const turns = (channel, before) => state.messages
    .filter(m => m.channel === channel && m !== before && !m.pending && m.label !== 'error' && m.text.trim() && m.id < before.id)
    .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', text: m.text, targets: (m.targets ?? []).map(tg => tg.id) }));

  // --- Answering ---
  const OFFLINE_KINDS = ['unreachable', 'unauthorized', 'origin', 'unavailable'];

  /** A failed MyHealth AI call: on-device answer when the service is not usable here, else "try again". */
  function failed(error, q, pending, user) {
    if (error.kind === 'cancelled') return null;
    if (OFFLINE_KINDS.includes(error.kind)) {
      state.gateway = { status: 'unavailable', reason: error.message.replace(/\.$/, '') };
      renderGateway();
      return respondOffline(q, pending, error.message);
    }
    replace(pending, { pending: false, text: error.message, label: 'error', lang: q.lang, retry: { text: user.text } });
    return null;
  }

  async function converse(q, pending, user, hasDocument) {
    user.channel = 'assistant';
    try {
      answerAbort = new AbortController();
      const r = await gateway.assistant({ message: q.text, history: turns('assistant', user), lang: q.lang, hasDocument }, answerAbort.signal);
      const label = r.fixed || r.emergency || r.medical ? undefined : { deepseek: 'deepseek', cache: 'saved', local: 'guide' }[r.source];
      replace(pending, {
        pending: false, channel: 'assistant', text: r.message, lang: isArabicText(r.message) ? 'ar' : 'en',
        label, alert: r.emergency, note: r.note ?? undefined, targets: r.targets
      });
    } catch (error) {
      return failed(error, q, pending, user);
    }
  }

  async function summarizeDocument(q, pending, user, doc) {
    user.channel = 'document';
    const t = TEXT[q.lang];
    try {
      answerAbort = new AbortController();
      const s = await gateway.summarize({ text: doc.text, lang: q.lang, complete: true }, answerAbort.signal);
      if (!s.readable) return respondOffline(q, pending);
      replace(pending, {
        pending: false, channel: 'document', lang: q.lang, label: 'deepseek',
        text: [s.overview, ...s.points.map(p => `• ${p}`)].join('\n'),
        quotes: s.quotes, note: s.complete ? undefined : t.partial, details: t.madeDocument, disclaimer: true
      });
    } catch (error) {
      return failed(error, q, pending, user);
    }
  }

  async function askDocument(q, pending, user, doc) {
    user.channel = 'document';
    const t = TEXT[q.lang];
    try {
      answerAbort = new AbortController();
      const a = await gateway.ask({ text: doc.text, question: q.text, history: turns('document', user) }, answerAbort.signal);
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

  async function answerGuide(q, pending) {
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
      replace(pending, { pending: false, text: t.guideDown, label: 'error', note: error.message, lang: q.lang, retry: { text: q.text } });
    }
  }

  /** Without MyHealth AI: the on-device reading of the PDF and the saved MyHealth guide. */
  async function respondOffline(q, pending, reason) {
    const t = TEXT[q.lang];
    const ar = q.lang === 'ar';
    const note = reason ? t.offlineNote(reason) : undefined;
    const done = next => replace(pending, { pending: false, lang: q.lang, note, ...next });
    switch (q.kind) {
      case 'medical': return done({ text: t.medical, actions: ['open_messages', 'book_appointment'], note: undefined });
      case 'report': {
        let doc;
        try { doc = await loadDocument(); } catch (error) {
          if (error.cancelled) return;
          return done({ text: t.docError, label: 'guide' });
        }
        const local = localReportAnswer(doc, q.intent, q.lang, q.test);
        return done({ text: local.text, citations: local.citations, label: 'device', retry: reason ? { text: q.text } : undefined });
      }
      case 'guide':
      case 'definition':
        if (q.action) return done({ text: NAV_TEXT[q.action][ar ? 1 : 0], label: 'guide', actions: [q.action] });
        return done({ text: t.guideDown, label: 'error', retry: { text: q.text } });
      case 'navigate': return done({ text: q.actions.map(a => NAV_TEXT[a][ar ? 1 : 0]).join(' '), label: 'guide', actions: q.actions });
      default: return done({ text: t.fallback, label: 'guide' });
    }
  }

  async function respond(user, pending) {
    const session = state.session;
    const text = user.text;
    const lang = isArabicText(text) ? 'ar' : 'en';
    const t = TEXT[lang];
    // As in the app: emergencies, the privacy question and a plain "open X" are answered at once.
    if (isEmergencyStatement(text)) return replace(pending, { pending: false, lang, text: t.emergency, alert: true });
    if (PRIVACY.test(text)) return replace(pending, { pending: false, lang, text: t.privacy, label: 'guide' });
    let doc = state.doc.status === 'ready' ? state.doc.data : null;
    let q = { ...classifyQuestion(text, doc), text };
    if (q.kind === 'guide' && q.direct) {
      return replace(pending, { pending: false, lang, text: NAV_TEXT[q.action][lang === 'ar' ? 1 : 0], actions: [q.action] });
    }
    if (!doc) {
      // Asked while the PDF is still being read: wait for it, then decide.
      try { doc = await loadDocument(); } catch { doc = null; }
      if (session !== state.session) return;
      q = { ...classifyQuestion(text, doc), text };
    }
    if (gateway.enabled && state.gateway.status !== 'ready') await checkGateway();
    if (session !== state.session) return;
    if (state.gateway.status !== 'ready') {
      const reason = gateway.enabled ? (state.gateway.reason ? `${state.gateway.reason.replace(/\.$/, '')}.` : t.guideDown) : null;
      return respondOffline(q, pending, reason);
    }
    if (q.kind === 'definition') return answerGuide(q, pending);
    // Questions about what the attached report says go to the document lookup;
    // the gateway applies the app's medical rules to them.
    const intent = doc ? reportIntent(text, doc)?.intent : null;
    if (doc && state.gateway.documents && intent === 'summary') return summarizeDocument(q, pending, user, doc);
    if (doc && state.gateway.documents && intent) return askDocument(q, pending, user, doc);
    return converse(q, pending, user, Boolean(doc));
  }

  async function ask(raw) {
    const text = raw.trim().slice(0, 1000);
    if (!text || state.busy) return false;
    const session = state.session;
    const lang = isArabicText(text) ? 'ar' : 'en';
    const user = add({ role: 'user', text, lang });
    state.busy = true;
    const pending = add({ role: 'assistant', text: TEXT[lang].answering, pending: true, lang });
    announce(lang === 'ar' ? 'جارٍ الإجابة.' : 'MyHealth AI is answering.');
    try {
      await respond(user, pending);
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
    const index = state.messages.indexOf(message);
    const user = [...state.messages.slice(0, index)].reverse().find(m => m.role === 'user' && m.text === message.retry.text);
    if (!user) return;
    if (state.gateway.status === 'unavailable') state.gateway = { status: 'idle' };
    state.busy = true;
    const lang = isArabicText(user.text) ? 'ar' : 'en';
    for (const key of ['note', 'retry', 'citations', 'actions', 'targets', 'quotes', 'label', 'details', 'disclaimer', 'alert', 'channel']) delete message[key];
    replace(message, { pending: true, text: TEXT[lang].answering, lang });
    const session = state.session;
    try { await respond(user, message); } finally {
      if (session === state.session) { state.busy = false; renderMessages(); }
    }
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
  /** Close ends the session: the conversation and the attached sample are cleared. */
  function close() {
    endSession();
    state.doc = { status: 'idle' };
    minimise();
    renderMessages();
    (lastFocus && document.contains(lastFocus) ? lastFocus : openers[0])?.focus();
    announce('AI chat closed.');
  }
  /** Reset clears the conversation and keeps the same sample attached (no re-download). */
  function reset() {
    const keep = state.doc.status === 'ready' ? state.doc : { status: 'idle' };
    endSession();
    state.doc = keep;
    welcome();
    renderDoc();
    if (keep.status !== 'ready') loadDocument().catch(() => {});
    input.value = '';
    input.focus();
    announce('Conversation cleared. The sample report is still attached.');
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
  return { open, close, minimise, reset, ask, state };
}
