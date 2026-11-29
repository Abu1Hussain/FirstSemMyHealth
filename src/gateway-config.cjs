// Public build settings for the website AI chat, from the environment
// (GitHub Actions repository variables in CI). Mirrors pageGatewayConfig in
// Meftah7/myhealthcare_v2 services/report_ai/config.mjs.
//
//   REPORT_AI_ORIGIN        https://<gateway host>  (exact origin, no path)
//   REPORT_AI_CLIENT_TOKEN  public installation token listed in the gateway's
//                           REPORT_AI_CLIENT_TOKENS (32–128 base64url chars)
//   REPORT_AI_MODE          live (default) or offline
//
// With neither variable set the chat still works and labels every answer
// "Read on this device". Values are validated but never printed.

const TOKEN = /^[A-Za-z0-9_-]{32,128}$/;
const PLACEHOLDER = /(?:placeholder|replace[-_ ]?me|changeme|your[-_ ]?(?:client|gateway|deepseek)|example[-_ ]?(?:token|key))/i;

function exactOrigin(raw, allowLoopback) {
  let url;
  try { url = new URL(raw); } catch { throw new Error('REPORT_AI_ORIGIN must be a URL origin such as https://myhealth-ai-gateway.onrender.com.'); }
  const loopback = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(allowLoopback && loopback && url.protocol === 'http:')) throw new Error('REPORT_AI_ORIGIN must use HTTPS.');
  if (raw !== url.origin) throw new Error('REPORT_AI_ORIGIN must be only the origin: no path, trailing slash, or credentials.');
  return url.origin;
}

function gatewayConfig(env) {
  const mode = env.REPORT_AI_MODE?.trim() || 'live';
  if (!['live', 'offline'].includes(mode)) throw new Error('REPORT_AI_MODE must be live or offline.');
  const rawOrigin = env.REPORT_AI_ORIGIN?.trim() || '';
  const token = env.REPORT_AI_CLIENT_TOKEN?.trim() || '';
  if (mode === 'offline' || (!rawOrigin && !token)) return { mode: 'offline', origin: '', token: '' };
  if (!rawOrigin || !token) throw new Error('Set both REPORT_AI_ORIGIN and REPORT_AI_CLIENT_TOKEN, or neither for an offline chat.');
  const origin = exactOrigin(rawOrigin, env.REPORT_AI_ALLOW_LOOPBACK === '1');
  if (!TOKEN.test(token) || PLACEHOLDER.test(token) || /^sk-/i.test(token)) {
    throw new Error('REPORT_AI_CLIENT_TOKEN must be the generated base64url installation token (32–128 characters), never a provider key.');
  }
  return { mode: 'live', origin, token };
}

module.exports = { gatewayConfig, exactOrigin };
