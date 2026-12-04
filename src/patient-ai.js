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
          relationship: str(d.relationship, 40), healthRelated: d.health_related === true, language: d.language === 'ar' ? 'ar' : 'en'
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
