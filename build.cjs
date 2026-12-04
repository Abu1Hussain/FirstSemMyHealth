const fs=require('node:fs'),path=require('node:path');
const {header,footer,esc}=require('./src/components.cjs');
const {home}=require('./src/content.cjs');
const root=__dirname,dist=path.join(root,'dist');
const title='One place for your health';
const redirects={
  about: 'about', services: 'solutions', features: 'features',
  contact: 'contact', demo: 'demo', 'project-details': 'project-details',
  ...Object.fromEntries(require('./src/team.cjs').members.map(member => [member.slug, member.slug])),
};
const teamStyleMarker='/* Team image hotspots and individual profiles. */';
const css=fs.readFileSync(path.join(dist,'style.css'),'utf8').split(teamStyleMarker)[0].trimEnd()+'\n'+fs.readFileSync(path.join(root,'src/team.css'),'utf8'),js=fs.readFileSync(path.join(root,'src/client.js'),'utf8');fs.writeFileSync(path.join(dist,'style.css'),css);fs.writeFileSync(path.join(dist,'app.js'),js);
const patientSource = name => fs.readFileSync(path.join(root, 'src', name), 'utf8');
const patientCss = patientSource('patient-preview.css');
// MyHealth AI gateway for the website chat (GitHub Actions variables REPORT_AI_ORIGIN and
// REPORT_AI_CLIENT_TOKEN). The token is a public installation token: it ships in the browser
// bundle by design, so it is validated here but never printed.
const {gatewayConfig}=require('./src/gateway-config.cjs');
const gatewaySettings=gatewayConfig(process.env);
const config=require('./src/config.cjs');
const pdfjsDir='vendor/pdfjs-4.10.38';
const aiConfig=token=>JSON.stringify({ gateway: gatewaySettings.origin, token, appBase: config.demo, demoDocuments: { dir: config.demoDocuments.dir, list: config.demoDocuments.list.map(({ file, label }) => ({ file, label })) }, pdfjs: `${pdfjsDir}/pdf.min.js`, pdfWorker: `${pdfjsDir}/pdf.worker.min.js` }).replace(/</g, '\\u003c');
const chatSources=['patient-ai.js', 'patient-policy.js', 'patient-documents.js', 'patient-chat.js', 'patient-preview.js'].map(patientSource).join('\n');
const bundle=token=>`(() => {\n'use strict';\nconst patientAiConfig = ${aiConfig(token)};\n${chatSources}\nwindow.MyHealthPatient = { init: initPatientPreview };\n})();`;
const patientJs = bundle(gatewaySettings.token);
// START-HERE.html runs from file://, where the chat is off: leave the token out of it.
const patientJsStandalone = bundle('');
// Content-Security-Policy for every page: same-origin code, the YouTube player, and the gateway.
// Cloudflare (which proxies myhealthbh.online) injects its Web Analytics beacon; allow only that script and its endpoint.
const csp=["default-src 'self'","script-src 'self' https://static.cloudflareinsights.com","style-src 'self' 'unsafe-inline'","img-src 'self' data: blob:","font-src 'self' data:",`connect-src 'self' https://cloudflareinsights.com${gatewaySettings.origin ? ' ' + gatewaySettings.origin : ''}`,"worker-src 'self' blob:","frame-src https://www.youtube-nocookie.com","media-src 'self' blob:","object-src 'none'","base-uri 'self'","form-action 'self'"].join('; ');
fs.writeFileSync(path.join(dist, 'patient-preview.css'), patientCss);
fs.writeFileSync(path.join(dist, 'patient-preview.js'), `${patientJs}\nwindow.MyHealthPatient.init();\n`);
// Content-hash query strings so a CDN never pairs new HTML with stale CSS/JS.
const version=text=>require('node:crypto').createHash('sha256').update(text).digest('hex').slice(0,10);
const v={css:version(css),js:version(js),pcss:version(patientCss),pjs:version(patientJs)};
// Content-hash query strings on images too: a replaced screenshot keeps its file name, and
// browsers cache images for hours, so the URL must change when the bytes do.
const imageVersions=new Map();
const withImageVersions=html=>html.replace(/(src=")(assets\/[^"?#]+\.(?:png|jpe?g|webp|svg))"/g,(m,pre,file)=>{if(!imageVersions.has(file)){const p=path.join(dist,file);imageVersions.set(file,fs.existsSync(p)?version(fs.readFileSync(p)):null);}const h=imageVersions.get(file);return h?`${pre}${file}?v=${h}"`:m;});
const body=`${header()}<main id="main">${home()}</main>${footer()}`.replace(/[ \t]+$/gm, '');
const html=`<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${esc(title)} | myhealth</title><meta name="description" content="Explore myhealth: records, appointments, report explanations and clinic work in one University of Bahrain prototype."><meta name="theme-color" content="#102d51"><meta property="og:title" content="${esc(title)} | myhealth"><meta property="og:description" content="One place for your health. One clearer way to care."><meta property="og:type" content="website"><link rel="icon" href="assets/logo.png"><link rel="stylesheet" href="style.css?v=${v.css}"><link rel="stylesheet" href="patient-preview.css?v=${v.pcss}"><script src="app.js?v=${v.js}" defer></script><script src="patient-preview.js?v=${v.pjs}" defer></script></head><body data-page="home">${withImageVersions(body)}</body></html>\n`;
fs.writeFileSync(path.join(dist,'index.html'),html);
for(const [file, section] of Object.entries(redirects)){
  const target=`index.html#${section}`;
  fs.writeFileSync(path.join(dist,`${file}.html`),`<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${target}"><title>myhealth</title></head><body><a href="${target}">Continue to myhealth</a></body></html>\n`);
}
const assets={};
for(const [,file] of body.matchAll(/src="(assets\/[^"]+\.(?:png|jpg|webp|svg))"/g)){
  if(assets[file])continue;
  const ext=path.extname(file).slice(1);
  assets[file]=`data:image/${ext==='svg'?'svg+xml':ext};base64,${fs.readFileSync(path.join(dist,file)).toString('base64')}`;
}
const downloads={};for(const name of ['project-report.txt','project-proposal.txt'])downloads['downloads/'+name]='data:text/plain;charset=utf-8;base64,'+fs.readFileSync(path.join(dist,'downloads',name)).toString('base64');
const safeJSON=x=>JSON.stringify(x).replace(/</g,'\\u003c');
const standaloneScript=`const content=${safeJSON(body)},assets=${safeJSON(assets)},downloads=${safeJSON(downloads)};
document.addEventListener('DOMContentLoaded', () => {
  const website=document.getElementById('website');
  website.innerHTML=content;
  website.querySelectorAll('img').forEach(img=>{if(assets[img.getAttribute('src')])img.src=assets[img.getAttribute('src')]});
  website.querySelectorAll('a[download]').forEach(link=>{if(downloads[link.getAttribute('href')])link.href=downloads[link.getAttribute('href')]});
  window.MyHealthSite.init(website);
  window.MyHealthPatient.init(website);
  requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
});`;
fs.writeFileSync(path.join(root,'START-HERE.html'),`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>myhealth | Website preview</title><meta name="theme-color" content="#102d51"><style>${css}\n${patientCss}</style></head><body><div id="website"><p style="padding:30px">Opening myhealth… Enable JavaScript for this standalone preview, or open dist/index.html.</p></div><script>${js}</script><script>${patientJsStandalone}</script><script>${standaloneScript}</script></body></html>`);
fs.writeFileSync(path.join(root,'src','page-manifest.json'),JSON.stringify({index:{key:'home',title}},null,2)+'\n');
fs.writeFileSync(path.join(root,'src','rendered-pages.json'),JSON.stringify({index:body}));
console.log(`Built one website page, ${Object.keys(redirects).length} redirects, and START-HERE.html (${(fs.statSync(path.join(root,'START-HERE.html')).size/1024/1024).toFixed(2)} MB).`);
