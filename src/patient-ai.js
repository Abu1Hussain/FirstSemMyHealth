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
