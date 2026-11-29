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
