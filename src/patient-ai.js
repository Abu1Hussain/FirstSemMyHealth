// MyHealth AI gateway client for the public website chat.
//
// The same requests the MyHealth app's Care Navigator makes
// (lib/services/ai/report_ai_client.dart in Meftah7/myhealthcare_v2):
//   GET  /v1/health                            readiness (no body)
//   POST /v1/assistant                         open conversation: {message, history, role, lang, context}
//   POST /v1/assistant/document/summarize      summary of the attached document's text
//   POST /v1/assistant/document/ask            a question about what the document says
//   POST /v1/care-guide                        what a test measures (generic definition)
// The visitor's typed message, the recent conversation and the fictional sample
// report's text are sent to the gateway, which removes identifiers again before
// DeepSeek sees them. The client token is a public installation token that
// identifies this website build to the gateway; it does not identify a visitor.

const GATEWAY_TIMEOUTS = { health: 45000, answer: 45000, summary: 90000 };
const ASSISTANT_LIMITS = { messageChars: 1000, historyTurns: 20, turnChars: 2000, maxTargets: 3 };
const DOCUMENT_LIMITS = { textChars: 50000, questionChars: 1000, historyTurns: 12, turnChars: 2000 };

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
  invalid: 'MyHealth AI could not give a usable answer. Try again.',
  failed: 'MyHealth AI could not answer right now. Try again.'
};

function gatewayKind(status, code) {
  if (status === 401) return 'unauthorized';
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

  /** MyHealth AI's summary of the attached document. */
  async function summarize({ text, lang, complete }, signal) {
    const sent = bounded(text, 120000);
    const key = `site${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
    // No sourceChars: the gateway removes identifiers (a sample ID becomes "[id]"), which
    // shortens the text, so it measures coverage on the text it actually reads.
    const data = await call('/v1/assistant/document/summarize', {
      text: sent, lang, extractionComplete: complete && sent.length === text.length
    }, GATEWAY_TIMEOUTS.summary, signal, { 'Idempotency-Key': key });
    if (typeof data.overview !== 'string' || !data.overview.trim()) throw new GatewayFailure('invalid', gatewayFailureText.invalid);
    return {
      overview: data.overview.trim(), points: stringList(data.points), quotes: stringList(data.quotes),
      readable: data.readable !== false, complete: data.coverage?.complete !== false
    };
  }

  /** MyHealth AI's answer about what the attached document says. */
  async function ask({ text, question, history }, signal) {
    const data = await call('/v1/assistant/document/ask', {
      text: bounded(text, DOCUMENT_LIMITS.textChars),
      question: bounded(question, DOCUMENT_LIMITS.questionChars),
      history: history.filter(t => t.text.trim()).slice(-DOCUMENT_LIMITS.historyTurns)
        .map(t => ({ role: t.role, text: bounded(t.text.trim(), DOCUMENT_LIMITS.turnChars) }))
    }, GATEWAY_TIMEOUTS.answer, signal);
    if (typeof data.answer !== 'string' || !data.answer.trim()) throw new GatewayFailure('invalid', gatewayFailureText.invalid);
    return {
      answer: data.answer.trim(), supported: data.supported === true, quotes: stringList(data.quotes),
      actions: [...new Set([data.action, ...stringList(data.actions)].filter(a => typeof a === 'string'))],
      refusal: data.refusal === true || data.medical === true, emergency: data.emergency === true,
      note: typeof data.note === 'string' ? data.note : null
    };
  }

  return {
    enabled,
    health: signal => call('/v1/health', null, GATEWAY_TIMEOUTS.health, signal),
    careGuide: (topic, lang, signal) => call('/v1/care-guide', { topic, lang }, GATEWAY_TIMEOUTS.answer, signal),
    assistant,
    summarize,
    ask
  };
}
