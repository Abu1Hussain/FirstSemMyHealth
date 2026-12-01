// Checks the MyHealth AI gateway for the website chat before a deploy.
//
//   node gateway-check.cjs           CORS, token and readiness
//   node gateway-check.cjs --smoke   also one live MyHealth AI reply and one document answer (DeepSeek)
//
// Uses REPORT_AI_ORIGIN and REPORT_AI_CLIENT_TOKEN from the environment (the
// repository's Actions variables). Fails on configuration the chat cannot
// recover from: an unknown token or this site's origin not allowed. When the
// gateway is unreachable or not ready, it warns: the chat still answers from
// the PDF in the browser and the saved guide, and labels those answers.
// The token is never printed.

const config = require('./src/config.cjs');
const { gatewayConfig } = require('./src/gateway-config.cjs');

const site = config.site;
const smoke = process.argv.includes('--smoke');
const warn = message => console.log(process.env.GITHUB_ACTIONS ? `::warning::${message}` : `WARNING: ${message}`);
const fail = message => { console.error(process.env.GITHUB_ACTIONS ? `::error::${message}` : `ERROR: ${message}`); process.exitCode = 1; };

async function request(url, options, attempts = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(60000) });
      if (![502, 503, 504].includes(response.status) || attempt === attempts) return response;
    } catch (error) {
      if (attempt === attempts) throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 5000)); // Render may be waking up.
  }
}

async function main() {
  const gateway = gatewayConfig(process.env);
  if (gateway.mode === 'offline') {
    warn('REPORT_AI_ORIGIN and REPORT_AI_CLIENT_TOKEN are not set: the chat will answer on the device only.');
    return;
  }
  const headers = { Origin: site, Authorization: `Bearer ${gateway.token}` };
  let preflight;
  try {
    preflight = await request(`${gateway.origin}/v1/assistant`, { method: 'OPTIONS', headers: { Origin: site, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type,idempotency-key' } });
  } catch {
    warn(`Could not reach ${gateway.origin}. The chat will answer on the device until the gateway is available.`);
    return;
  }
  if (preflight.status === 403) return fail(`The gateway does not allow ${site}. Add it to REPORT_AI_ORIGINS on Render (comma-separated, exact origin).`);
  if (preflight.status !== 204 || preflight.headers.get('access-control-allow-origin') !== site) {
    return warn(`Gateway CORS preflight returned HTTP ${preflight.status}. The chat will answer on the device.`);
  }
  const healthResponse = await request(`${gateway.origin}/v1/health`, { headers });
  if (healthResponse.status === 401) return fail('The gateway rejected REPORT_AI_CLIENT_TOKEN. Add this website token to REPORT_AI_CLIENT_TOKENS on Render.');
  if (!healthResponse.ok) return warn(`Gateway readiness returned HTTP ${healthResponse.status}.`);
  const health = await healthResponse.json();
  console.log(`Gateway: CORS allows ${site}; token accepted; ready=${health.ready}; assistant=${health.assistant === true}; documents=${health.assistantDocuments === true}; knowledge=${health.knowledgeRevision ?? '?'}.`);
  if (!health.ready || health.assistant !== true) return warn('The gateway has no AI provider or MyHealth AI assistant: answers will be made on the device.');
  if (health.assistantDocuments !== true) warn('The gateway has no document assistant: report answers will be read on the device.');
  if (!smoke) return;

  const post = async (path, body) => {
    const response = await request(`${gateway.origin}${path}`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, 1);
    return { response, body: await response.json().catch(() => null) };
  };
  const chat = await post('/v1/assistant', { message: 'How do I book an appointment?', history: [], role: 'patient', lang: 'en', context: { hasDocument: true } });
  if (!chat.response.ok) return warn(`MyHealth AI returned HTTP ${chat.response.status} (${chat.body?.code ?? 'no code'}). The chat will fall back to the device.`);
  if (typeof chat.body?.message !== 'string' || !Array.isArray(chat.body.actions)) return fail('MyHealth AI did not return the {message, actions, status} reply the chat expects.');
  console.log(`MyHealth AI: status=${chat.body.status}; source=${chat.body.source}; buttons=${chat.body.actions.map(a => a.target_id).join(',') || 'none'}.`);

  if (health.assistantDocuments !== true) return;
  // A neutral, non-medical document: the check only needs a grounded lookup.
  const ask = await post('/v1/assistant/document/ask', { text: 'Clinic notice\nOpening hours: 8 am to 4 pm, Sunday to Thursday.', question: 'What are the opening hours?', history: [] });
  if (!ask.response.ok) return warn(`Document answer returned HTTP ${ask.response.status} (${ask.body?.code ?? 'no code'}). Report answers will be read on the device.`);
  if (typeof ask.body?.answer !== 'string') return fail('The document assistant did not return an answer.');
  console.log(`Document answer: supported=${ask.body.supported}; quotes=${ask.body.quotes?.length ?? 0}; source=${ask.body.source}.`);
}

main().catch(error => fail(error.message));
