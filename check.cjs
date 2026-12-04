const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=path.join(__dirname,'dist'),pages=Object.keys(require('./src/page-manifest.json'));let localLinks=0,images=0;
for(const page of pages){
const html=fs.readFileSync(path.join(dir,page+'.html'),'utf8');
assert.equal((html.match(/<h1[ >]/g)||[]).length,1,`${page}: main heading`);assert(html.includes('<main id="main">'),`${page}: main landmark`);assert(!/\b(undefined|NaN|TODO)\b|lorem ipsum/i.test(html),`${page}: unfinished text`);
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,`${page}: duplicate IDs`);
for(const m of html.matchAll(/(?:src|href)="([^"]+)"/g)){const url=m[1];if(/^(https?:|mailto:|data:)/.test(url))continue;const [rawFile,anchor]=url.split('#'),file=rawFile.split('?')[0],target=file||page+'.html';assert(fs.existsSync(path.join(dir,target)),`${page}: missing ${target}`);localLinks++;if(anchor&&target.endsWith('.html'))assert(fs.readFileSync(path.join(dir,target),'utf8').includes(`id="${anchor}"`),`${page}: missing anchor ${url}`);}
for(const tag of html.matchAll(/<img\b[^>]*>/g)){assert(/\balt="[^"]*"/.test(tag[0]),`${page}: missing image alternative`);images++;}
console.log(`${page}: headings, landmarks, assets, anchors, and image alternatives passed`);
}
for (const script of ['app.js','patient-preview.js']) new vm.Script(fs.readFileSync(path.join(dir,script),'utf8'));
const standalone=fs.readFileSync(path.join(__dirname,'START-HERE.html'),'utf8');for(const script of standalone.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(script[1]);assert(!/src="(?:https?:)?\/\//.test(standalone),'Standalone remote asset dependency');
const patientHome=fs.readFileSync(path.join(dir,'index.html'),'utf8');
assert.deepEqual(pages, ['index'], 'Only one content page is built');
const sectionIds = ['home', 'about', 'solutions', 'how-it-works', 'demo', 'why-myhealth', 'features', 'team'];
const navigation = patientHome.match(/<nav id="navigation"[^>]*>(.*?)<\/nav>/s)?.[1];
assert(navigation, 'Main navigation is present');
assert.deepEqual([...navigation.matchAll(/href="#([^"]+)"/g)].map(m => m[1]), ['home', 'about', 'solutions', 'features', 'team', 'contact']);
for (const id of sectionIds) assert(new RegExp(`<section[^>]* id="${id}"`).test(patientHome), `Missing section: ${id}`);
const footer = patientHome.match(/<footer[^>]* id="contact"[\s\S]*?<\/footer>/)?.[0];
assert(footer?.includes('href="mailto:info@myhealthbh.online"'), 'Contact is the app email in the footer');
assert(!/<form\b/.test(footer), 'Contact has no form');
assert(/class="[^"]*header-cta[^"]*" href="#demo">Explore the Demo/.test(patientHome), 'Demo button stays on the page');
assert(!/href="[^"]+\.html(?:#|")/.test(patientHome.replace(/href="https?:[^"]+"/g, '')), 'Local content links use section anchors');
const oldPages = {about: 'about', services: 'solutions', features: 'features', contact: 'contact', demo: 'demo', 'project-details': 'about', mohammed: 'mohammed', ali: 'ali', sayed: 'sayed'};
for (const [page, section] of Object.entries(oldPages)) {
  const redirect = fs.readFileSync(path.join(dir, page + '.html'), 'utf8');
  assert(redirect.includes(`content="0; url=index.html#${section}"`), `Incorrect redirect: ${page}`);
  assert(patientHome.includes(`id="${section}"`), `Missing redirect destination: ${section}`);
}
assert(patientHome.includes('id="patient-preview"') && /src="patient-preview\.js\?v=[0-9a-f]{10}"/.test(patientHome), 'Home mounts the patient preview');
assert.equal((patientHome.match(/data-preview-image=/g) || []).length, 3, 'Home includes three patient screenshots');
// --- MyHealth AI Chat ---
const config=require('./src/config.cjs'),{gatewayConfig}=require('./src/gateway-config.cjs');
if (config.walkthroughVideo) {
  const player = patientHome.match(/<video\b[^>]*>/)?.[0];
  assert(player?.includes(' autoplay muted playsinline'), 'Native walkthrough starts muted');
} else if (config.youtubeVideoId) {
  const player = patientHome.match(/<iframe\b[^>]*data-autoplay-src="([^"]+)"[^>]*>/);
  assert(player, 'YouTube walkthrough waits until the player is visible');
  const params = new URL(player[1].replace(/&amp;/g, '&')).searchParams;
  for (const key of ['autoplay', 'mute', 'playsinline']) assert.equal(params.get(key), '1');
  assert(player[0].includes('allow="autoplay;'), 'The embedded player has autoplay permission');
}
assert.deepEqual(
  [...patientHome.matchAll(/class="team-person team-person-(?:left|middle|right)" href="#([^"]+)"/g)].map(m => m[1]),
  require('./src/team.cjs').hasImage() ? ['mohammed', 'ali', 'sayed'] : [],
  'The team illustration links each character to their profile',
);
for (const member of require('./src/team.cjs').members) {
  const section = patientHome.match(new RegExp(`<section class="section member-profile" id="${member.slug}"[\\s\\S]*?<\\/section>`))?.[0];
  assert(section?.includes('data-typewriter'), `The original role effect is available for ${member.name}`);
  assert(section.includes('href="#team"'), `The ${member.name} profile links back to Team`);
}
// Demo documents: copies of the gateway's trusted registry, byte for byte (the gateway checks the same fingerprints).
const crypto=require('node:crypto');assert(config.demoDocuments.list.length>=10,'Demo documents listed');
for(const d of config.demoDocuments.list){const bytes=fs.readFileSync(path.join(dir,config.demoDocuments.dir,d.file));assert.equal(bytes.subarray(0,5).toString(),'%PDF-',`${d.file} is a PDF`);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),d.sha256,`${d.file} matches its registered fingerprint`);assert(patientHome.includes(`data-demo-file="${d.file}"`),`${d.file} is offered`);}
for(const f of ['pdf.min.js','pdf.worker.min.js','LICENSE.txt'])assert(fs.existsSync(path.join(dir,'vendor/pdfjs-4.10.38',f)),`pdf.js ${f} is bundled`);
for(const text of ['data-chat-open','id="patient-chat"','Care Navigator','assets/care-navigator.png','data-attach-open','data-attach-input','accept=".pdf,.docx,.doc,.txt','data-demo-open','data-demo-list','data-attach-summarize','data-doc-view','data-doc-switch','data-chat-reset','data-chat-close','data-question="How do I book an appointment?"','Only documents issued by MyHealth are explained'])assert(patientHome.includes(text),`Chat markup: ${text}`);
const gw=gatewayConfig(process.env);
for(const page of pages){const html=fs.readFileSync(path.join(dir,page+'.html'),'utf8');const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];assert(csp&&csp.includes("script-src 'self' https://static.cloudflareinsights.com;"),`${page}: CSP present`);assert(csp.includes(`connect-src 'self' https://cloudflareinsights.com${gw.origin?' '+gw.origin:''};`),`${page}: CSP connect-src matches the gateway origin`);}
// Document facts come from the gateway's registry at run time, never from the UI source.
const uiSources=['src/patient-ai.js','src/patient-documents.js','src/patient-policy.js','src/patient-chat.js','src/patient-preview.js','src/patient-preview.cjs','dist/patient-preview.js','dist/index.html'];
for(const f of uiSources){const s=fs.readFileSync(path.join(__dirname,f),'utf8');for(const v of ['11.2 g/dL','Amoxicillin','27.500','7KQ4M-2HXPD','Layla Hassan'])assert(!s.includes(v),`${f}: hard-coded document value ${v}`);}
// The website never sends document text: only the fingerprint and printed code.
{const ai=fs.readFileSync(path.join(__dirname,'src/patient-ai.js'),'utf8');for(const p of ['/v1/assistant/document/summarize','/v1/assistant/document/ask'])assert(!ai.includes(p),`patient-ai.js must not call ${p}`);for(const p of ['/v1/assistant/document/verify','/v1/assistant/document/explain','/v1/assistant/document/followup'])assert(ai.includes(p),`patient-ai.js calls ${p}`);
 const chat=fs.readFileSync(path.join(__dirname,'src/patient-chat.js'),'utf8');assert(/gateway\.verify\(\{ sha256, reference, lang/.test(chat),'verification sends only sha256, reference and language');
 // Each document is explained in its own language, never the previous document's.
 {const at=chat.indexOf("const lang = doc.card.language === 'ar' ? 'ar' : 'en';");assert(at>0&&chat.slice(at,at+500).includes('explainDoc(u, pending, doc, { lang, evidence: true })'),'each document is explained in its own language');}
 assert(chat.includes("state.lang = isArabicText(text) ? 'ar' : 'en';"),'the conversation language follows the latest message');}
// No provider key anywhere; the offline file carries no client token.
for(const f of fs.readdirSync(dir).filter(f=>/\.(html|js|css)$/.test(f)).map(f=>path.join(dir,f)).concat(path.join(__dirname,'START-HERE.html'))){const s=fs.readFileSync(f,'utf8');assert(!/\bsk-[A-Za-z0-9]{20,}/.test(s)&&!s.includes('DEEPSEEK_API_KEY'),`${path.basename(f)}: provider key`);}
assert(/"token":""/.test(fs.readFileSync(path.join(__dirname,'START-HERE.html'),'utf8')),'START-HERE.html carries no client token');
// Question routing (shared with the browser bundle).
{const sandbox={};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(__dirname,'src/patient-policy.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/patient-documents.js'),'utf8')+';globalThis.classify=classifyQuestion;globalThis.findRef=findVerificationReference;',sandbox);
 const report={results:[{key:'hemoglobin',label:'Hemoglobin'},{key:'platelet_count',label:'Platelet count'}],text:'Hemoglobin\nPlatelet count'};
 for(const [q,kind,intent] of [['Summarize this report','report','summary'],['What is the hemoglobin result?','report','result:hemoglobin'],['How do I book an appointment?','guide'],['What is the platelet count?','report','result:platelet_count'],['When was this report made?','report','report_date'],['Is my hemoglobin normal?','medical'],['Should I take iron tablets?','medical'],['ما هي نتيجة الهيموغلوبين؟','report','result:hemoglobin'],['What is my cholesterol?','report','not_listed'],['Does the report list reference ranges?','report','notes'],['What is hemoglobin?','definition'],["I can't breathe",'emergency'],['open my records','guide'],['hello','smalltalk']]){const r=sandbox.classify(q,report);assert.equal(r.kind,kind,`classify "${q}" kind`);if(intent)assert.equal(r.intent,intent,`classify "${q}" intent`);}
 for(const [text,ref] of [['Verification: 7KQ4M-2HXPD.','7KQ4M-2HXPD'],['R8TW3-K6NJA • 2026-11-29 • 1\nVerification: R8TW3-K6NJA','R8TW3-K6NJA'],['ﺭﻣﺰ ﺍﻟﺘﺤﻘﻖ: .W4XB6-8HRPN  W4XB6-8HRPN','W4XB6-8HRPN'],['Royal Hospital report ID 123-456',null],['ABCDE-12345 BH-MD-20417',null]])assert.equal(sandbox.findRef(text),ref,`reference in "${text}"`);
 console.log('Chat: demo documents match the registry, pdf.js, markup, CSP, no document text sent, no hard-coded values or keys, 14 question routes, reference extraction passed');}
for (const phrase of ['Sayed Hussain Ali Shubbar Hasan','info@myhealthbh.online','Arabic','data-step-toggle','data-feature-prev','data-feature-next','class="video-laptop"','assets/doctor.png','assets/ai-peek.png']) assert(patientHome.includes(phrase), `Coverage: ${phrase}`);
assert(!patientHome.includes('href="downloads/project-'), 'Project documents are absent from the page');
assert.equal((patientHome.match(/role="tab"/g) || []).length, 4, 'About has four tabs');
assert.equal((patientHome.match(/class="showcase-card"(?: id="[^"]+")?>/g) || []).length, 6, 'Services has six cards');
console.log(`PASS: ${pages.length} pages; ${localLinks} local links/assets; ${images} image alternatives; JS syntax; standalone asset isolation; critical source coverage.`);

