// Checks the MyHealth AI gateway for the website chat before a deploy.
//
//   node gateway-check.cjs           CORS, token and readiness
//   node gateway-check.cjs --smoke   also one live MyHealth AI reply and one verified demo document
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

  if (health.verifiedDocuments !== true) return warn('The gateway does not check MyHealth documents yet (deploy the gateway with verified_documents.mjs): attached documents will not be explained.');
  // A fictional demo document from the registry: verified by its fingerprint, explained from the gateway's copy.
  const demo = config.demoDocuments.list[0];
  const verify = await post('/v1/assistant/document/verify', { sha256: demo.sha256, lang: 'en' });
  if (!verify.response.ok) return warn(`Document check returned HTTP ${verify.response.status} (${verify.body?.code ?? 'no code'}).`);
  if (verify.body?.document_verified !== true || typeof verify.body.handle !== 'string') return fail(`The gateway did not verify the demo document ${demo.file}: its registry and this website's copy differ.`);
  const external = await post('/v1/assistant/document/verify', { sha256: '0'.repeat(64), lang: 'en' });
  if (external.body?.document_verified !== false) return fail('The gateway accepted a document it did not issue.');
  const explained = await post('/v1/assistant/document/explain', { handle: verify.body.handle, lang: 'en' });
  if (!explained.response.ok || !Array.isArray(explained.body?.sections) || !explained.body.health_status?.level) return fail('The gateway did not return a structured explanation.');
  console.log(`Verified documents: registry ${health.documentRegistry}; ${demo.file} verified; explanation sections=${explained.body.sections.map(x => x.type).join(',')}; level=${explained.body.health_status.level}; source=${explained.body.source}.`);
  // This website may discuss verified documents only.
  const ask = await post('/v1/assistant/document/ask', { text: 'Clinic notice', question: 'What does it say?', history: [] });
  if (ask.response.status !== 403) warn('The gateway still accepts document text from this website. Add its token to REPORT_AI_VERIFIED_ONLY_TOKENS on Render.');
}

main().catch(error => fail(error.message));
