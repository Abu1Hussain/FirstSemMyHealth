const fs=require('node:fs'),path=require('node:path');
const {header,footer,esc}=require('./src/components.cjs'),content=require('./src/content.cjs'),details=require('./src/details.cjs');
const root=__dirname,dist=path.join(root,'dist');
const pages={index:{key:'home',title:'One place for your health',render:content.home},about:{key:'about',title:'Our story and team',render:content.about},services:{key:'services',title:'Solutions for patients and clinics',render:content.services},features:{key:'features',title:'Product features',render:content.features},demo:{key:'demo',title:'Explore the demo',render:content.demo},contact:{key:'contact',title:'Contact the team',render:content.contact},'project-details':{key:'details',title:'Project details and roadmap',render:details}};
const team=require('./src/team.cjs');
for(const member of team.members)pages[member.slug]={key:'about',title:member.name+' | '+member.roles.join(' & '),render:()=>team.profile(member.slug)};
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
const aiConfig=token=>JSON.stringify({ gateway: gatewaySettings.origin, token, appBase: config.demo, sample: { id: config.sampleReport.id, file: config.sampleReport.file, pdf: config.sampleReport.path }, pdfjs: `${pdfjsDir}/pdf.min.js`, pdfWorker: `${pdfjsDir}/pdf.worker.min.js` }).replace(/</g, '\\u003c');
// sample-report.mjs is shared verbatim with the gateway (plain ES module); drop `export` to bundle it.
const chatSources=[patientSource('sample-report.mjs').replace(/^export /gm, ''), ...['patient-ai.js', 'patient-policy.js', 'patient-documents.js', 'patient-chat.js', 'patient-preview.js'].map(patientSource)].join('\n');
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
const fragments={};
for(const [file,p] of Object.entries(pages)){
 const body=`${header(p.key)}<main id="main">${p.render()}</main>${footer()}`;fragments[file]=body;const pageBody=withImageVersions(body);
 const patientAssets = file === 'index' ? `<link rel="stylesheet" href="patient-preview.css?v=${v.pcss}"><script src="patient-preview.js?v=${v.pjs}" defer></script>` : '';
 const html=`<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${esc(p.title)} | myhealth</title><meta name="description" content="Explore myhealth: records, appointments, report explanations and clinic work in one University of Bahrain prototype."><meta name="theme-color" content="#102d51"><meta property="og:title" content="${esc(p.title)} | myhealth"><meta property="og:description" content="One place for your health. One clearer way to care."><meta property="og:type" content="website"><link rel="icon" href="assets/logo.png"><link rel="stylesheet" href="style.css?v=${v.css}"><script src="app.js?v=${v.js}" defer></script>${patientAssets}</head><body data-page="${p.key}">${pageBody}</body></html>\n`;
 fs.writeFileSync(path.join(dist,`${file}.html`),html);
}
const assets={};for(const name of fs.readdirSync(path.join(dist,'assets'))){if(/\.(png|jpg|webp|svg)$/.test(name)){const ext=path.extname(name).slice(1);assets[`assets/${name}`]=`data:image/${ext==='svg'?'svg+xml':ext};base64,${fs.readFileSync(path.join(dist,'assets',name)).toString('base64')}`;}}
const downloads={};for(const name of ['project-report.txt','project-proposal.txt'])downloads['downloads/'+name]='data:text/plain;charset=utf-8;base64,'+fs.readFileSync(path.join(dist,'downloads',name)).toString('base64');
const safeJSON=x=>JSON.stringify(x).replace(/</g,'\\u003c');
const standaloneScript=`const pages=${safeJSON(fragments)},assets=${safeJSON(assets)},downloads=${safeJSON(downloads)},titles=${safeJSON(Object.fromEntries(Object.entries(pages).map(([k,p])=>[k,p.title])))};
function renderStandalone(){const [page='index',anchor]=location.hash.slice(1).split('/');const key=pages[page]?page:'index';const website=document.getElementById('website');website.innerHTML=pages[key];document.title=titles[key]+' | myhealth';document.querySelectorAll('#website img').forEach(img=>{if(assets[img.getAttribute('src')])img.src=assets[img.getAttribute('src')]});document.querySelectorAll('#website a').forEach(a=>{const href=a.getAttribute('href');if(!href)return;if(downloads[href]){a.href=downloads[href];return}const [f,h]=href.split('#');if(f.endsWith('.html')&&pages[f.slice(0,-5)])a.href='#'+f.slice(0,-5)+(h?'/'+h:'');else if(href.startsWith('#'))a.href='#'+key+'/'+href.slice(1)});window.MyHealthSite.init(website);window.MyHealthPatient.init(website);if(anchor)requestAnimationFrame(()=>document.getElementById(anchor)?.scrollIntoView());else window.scrollTo(0,0)}
window.addEventListener('hashchange',renderStandalone);document.addEventListener('DOMContentLoaded',renderStandalone);`;
fs.writeFileSync(path.join(root,'START-HERE.html'),`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>myhealth | Website preview</title><meta name="theme-color" content="#102d51"><style>${css}\n${patientCss}</style></head><body><div id="website"><p style="padding:30px">Opening myhealth… Enable JavaScript for this standalone preview, or open dist/index.html.</p></div><script>${js}</script><script>${patientJsStandalone}</script><script>${standaloneScript}</script></body></html>`);
fs.writeFileSync(path.join(root,'src','page-manifest.json'),JSON.stringify(Object.fromEntries(Object.entries(pages).map(([k,p])=>[k,{key:p.key,title:p.title}])),null,2)+'\n');
fs.writeFileSync(path.join(root,'src','rendered-pages.json'),JSON.stringify(fragments));
console.log(`Built ${Object.keys(pages).length} complete HTML pages and START-HERE.html (${(fs.statSync(path.join(root,'START-HERE.html')).size/1024/1024).toFixed(2)} MB).`);
