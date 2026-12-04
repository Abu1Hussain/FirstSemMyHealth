const config = require('./config.cjs');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iconPaths = {
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-13 5h3"/>',
 record:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4"/>',
 people:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m2-16a3 3 0 0 1 0 6m2 4a5 5 0 0 1 2 4v2"/>',
 shield:'<path d="m12 3 8 4v5c0 5-8 9-8 9s-8-4-8-9V7l8-4Z"/><path d="m8 12 3 3 5-6"/>',
 chat:'<path d="M21 11a8 8 0 0 1-8 8H8l-5 3V11a9 9 0 0 1 18 0Z"/><path d="M8 11h8m-8 4h5"/>',
 spark:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 6 8 6 8-6"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/>',
 play:'<path d="m9 5 11 7-11 7V5Z"/>',
 plus:'<path d="M12 4v16M4 12h16"/>',
 linkedin:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 10v7m0-10v.2M11 17v-7m0 3a3 3 0 0 1 6 0v4"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]||iconPaths.plus}</svg>`;
const arrow = icon('arrow');
const brand = () => '<a class="brand" href="index.html" aria-label="myhealth home"><img src="assets/logo.png" width="42" height="42" alt=""><span>myhealth<span class="brand-dot">.</span></span></a>';
const nav = [['home','Home','index.html'],['about','About','about.html'],['services','Solutions','services.html'],['features','Features','features.html'],['demo','Demo','demo.html'],['contact','Contact','contact.html']];
const header = page => `<a class="skip" href="#main">Skip to content</a><header class="site-header"><div class="wrap nav-wrap">${brand()}<button class="menu-toggle" aria-label="Open navigation" aria-expanded="false" aria-controls="navigation">Menu <span>☰</span></button><nav id="navigation" aria-label="Main navigation">${nav.map(([id,title,href])=>`<a href="${href}" ${page===id?'aria-current="page"':''}>${title}</a>`).join('')}</nav><a class="button small header-cta" href="demo.html">Explore the Demo ${arrow}</a></div></header>`;
const footer = () => `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-main">
      ${brand()}
      <div class="footer-links">
        <a href="features.html">Features</a>
        <a href="project-details.html">Project details</a>
        <a href="demo.html#walkthrough">Video walkthrough</a>
        <a href="contact.html">Contact</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© 2026 myhealth · University of Bahrain</span>
      <a href="project-details.html#scope">Demo scope</a>
    </div>
  </div>
</footer>`;
const tag = text => `<span class="eyebrow">${text}</span>`;
const intro = (eyebrow,title,desc) => `<section class="page-intro"><div class="wrap">${tag(eyebrow)}<h1>${title}</h1><p class="lead">${desc}</p></div></section>`;
const checklist = items => `<ul class="checklist">${items.map(x=>`<li>${icon('check')}<span>${x}</span></li>`).join('')}</ul>`;
const cta = () => `<section class="section"><div class="wrap"><div class="cta"><div>${tag('Your next step')}<h2>See how it all<br>comes together.</h2><p>Explore the patient, care team, and clinic experiences.</p><a class="button light" href="demo.html">Take a look inside ${arrow}</a></div><img src="assets/ai-guide.png" alt="The myhealth AI guide waving" width="320" height="320" loading="lazy"></div></div></section>`;
const video = () => `<section class="section" id="walkthrough"><div class="wrap"><div class="section-heading"><div>${tag('A closer look')}<h2>A little tour.<br>A clearer picture.</h2></div><p>A place for your full walkthrough: from the first sign-in to the patient, staff, and admin experiences.</p></div><div class="video-stage${!config.walkthroughVideo&&config.youtubeVideoId?' has-feature':''}" data-video-stage>${config.walkthroughVideo?`<video controls playsinline preload="metadata" aria-label="myhealth walkthrough"><source src="${esc(config.walkthroughVideo)}" type="video/mp4">${config.walkthroughCaptions?`<track kind="captions" src="${esc(config.walkthroughCaptions)}" srclang="en" label="English" default>`:''}Your browser does not support video playback.</video>`:config.youtubeVideoId?`<div class="video-feature"><img class="video-doctor" src="assets/doctor.png" alt="" width="270" height="333" loading="lazy"><div class="video-center"><h3>Meet myhealth</h3><p class="video-kicker">Watch the MyHealth demo</p><div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${esc(config.youtubeVideoId)}?rel=0" title="MyHealth demo video" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div><a class="video-youtube-link" href="https://youtu.be/${esc(config.youtubeVideoId)}" target="_blank" rel="noopener noreferrer">${icon('play')} Watch on YouTube <span class="sr-only">(opens in a new tab)</span></a><a href="${config.demo}" class="button light" target="_blank" rel="noopener noreferrer">Try the app today ${arrow}</a></div><img class="video-mascot" src="assets/ai-guide.png" alt="" width="250" height="250" loading="lazy"></div>`:`<div class="video-placeholder"><img class="video-doctor" src="assets/doctor.png" alt="" width="270" height="333" loading="lazy"><div class="video-title"><span class="play-disc">${icon('play')}</span><h3>Meet myhealth</h3><p>The video walkthrough is coming soon.</p><a href="${config.demo}" class="button light" target="_blank" rel="noopener noreferrer">Try the app today ${arrow}</a></div><img class="video-mascot" src="assets/ai-guide.png" alt="" width="250" height="250" loading="lazy"></div>`}</div><div class="video-caption"><span>Patient → Care team → Clinic management</span><details class="video-local"><summary>Preview your own video</summary><div><label>Choose a video from your device<input type="file" accept="video/*" data-video-file></label><p class="small-text">Plays here only. It is not uploaded or saved to the website.</p><p data-video-status role="status"></p><button class="text-button" data-video-reset type="button" hidden>Remove preview</button></div></details></div></div></section>`;
module.exports = {config,esc,icon,arrow,brand,nav,header,footer,tag,intro,checklist,cta,video};
