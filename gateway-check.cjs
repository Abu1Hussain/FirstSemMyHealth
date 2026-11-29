// Checks the MyHealth AI gateway for the website chat before a deploy.
//
//   node gateway-check.cjs           CORS, token and readiness
//   node gateway-check.cjs --smoke   also one live sample answer (DeepSeek)
//
// Uses REPORT_AI_ORIGIN and REPORT_AI_CLIENT_TOKEN from the environment (the
// repository's Actions variables). Fails on configuration the chat cannot
// recover from: an unknown token, this site's origin not allowed, or a gateway
// fixture made from a different PDF than the one the website serves. When the
// gateway is unreachable or has no demo endpoint yet, it warns: the chat still
// answers from the PDF in the browser and labels those answers.
// The token is never printed.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const config = require('./src/config.cjs');
const { gatewayConfig } = require('./src/gateway-config.cjs');

const site = config.site;
const smoke = process.argv.includes('--smoke');
const warn = message => console.log(process.env.GITHUB_ACTIONS ? `::warning::${message}` : `WARNING: ${message}`);
const fail = message => { console.error(process.env.GITHUB_ACTIONS ? `::error::${message}` : `ERROR: ${message}`); process.exitCode = 1; };

async function request(url, options, attempts = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(45000) });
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
    warn('REPORT_AI_ORIGIN and REPORT_AI_CLIENT_TOKEN are not set: the chat will read the sample on the device only.');
    return;
  }
  const headers = { Origin: site, Authorization: `Bearer ${gateway.token}` };
  let preflight;
  try {
    preflight = await request(`${gateway.origin}/v1/demo/sample-answer`, { method: 'OPTIONS', headers: { Origin: site, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' } });
  } catch {
    warn(`Could not reach ${gateway.origin}. The chat will read the sample on the device until the gateway is available.`);
    return;
  }
  if (preflight.status === 403) return fail(`The gateway does not allow ${site}. Add it to REPORT_AI_ORIGINS on Render (comma-separated, exact origin).`);
  if (preflight.status !== 204 || preflight.headers.get('access-control-allow-origin') !== site) {
    return warn(`Gateway CORS preflight returned HTTP ${preflight.status}. The chat will read the sample on the device.`);
  }
  const healthResponse = await request(`${gateway.origin}/v1/health`, { headers });
  if (healthResponse.status === 401) return fail('The gateway rejected REPORT_AI_CLIENT_TOKEN. Add this website token to REPORT_AI_CLIENT_TOKENS on Render.');
  if (!healthResponse.ok) return warn(`Gateway readiness returned HTTP ${healthResponse.status}.`);
  const health = await healthResponse.json();
  console.log(`Gateway: CORS allows ${site}; token accepted; ready=${health.ready}; careGuide=${health.careGuide}; demoSample=${health.demoSample === true}.`);
  if (!health.ready) return warn('The gateway has no AI provider configured: answers will be read on the device.');
  if (health.demoSample !== true) return warn('The gateway has not deployed POST /v1/demo/sample-answer yet: report answers will be read on the device until it does.');
  if (!smoke) return;

  const pdf = fs.readFileSync(path.join(__dirname, 'dist', config.sampleReport.path));
  const sha256 = crypto.createHash('sha256').update(pdf).digest('hex');
  const answer = await request(`${gateway.origin}/v1/demo/sample-answer`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sampleId: config.sampleReport.id, intent: 'summary', lang: 'en' })
  }, 1);
  const body = await answer.json().catch(() => null);
  if (!answer.ok) return warn(`Sample answer returned HTTP ${answer.status} (${body?.code ?? 'no code'}). The chat will fall back to reading on the device.`);
  if (body.sha256 !== sha256) return fail('The gateway fixture was made from a different PDF than dist/' + config.sampleReport.path + '. Regenerate it in Meftah7/myhealthcare_v2 (node tools/generate_demo_sample.mjs) with the same PDF.');
  if (!['deepseek', 'cache'].includes(body.source) || !Array.isArray(body.citations) || !body.citations.length) return fail('The sample answer was not a validated DeepSeek answer with page citations.');
  console.log(`Sample answer: source=${body.source}; pages=${[...new Set(body.citations.map(c => c.page))].join(',')}; same PDF (sha256 ${sha256.slice(0, 12)}…).`);
}

main().catch(error => fail(error.message));
