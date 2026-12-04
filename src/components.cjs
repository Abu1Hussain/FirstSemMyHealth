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
const brand = () => '<a class="brand" href="#home" aria-label="myhealth home"><img src="assets/logo.png" width="42" height="42" alt=""><span>myhealth<span class="brand-dot">.</span></span></a>';
const nav = [['home','Home'],['about','About'],['solutions','Services'],['features','Features'],['team','Team'],['contact','Contact']];
const header = () => `<a class="skip" href="#main">Skip to content</a><header class="site-header"><div class="wrap nav-wrap">${brand()}<button class="menu-toggle" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="navigation">Menu <span>☰</span></button><nav id="navigation" aria-label="Main navigation">${nav.map(([id,title])=>`<a href="#${id}" ${id==='home'?'aria-current="location"':''}>${title}</a>`).join('')}</nav><a class="button small header-cta" href="#demo">Explore the Demo ${arrow}</a></div></header>`;
const footer = () => `<footer class="site-footer showcase-footer" id="contact" aria-labelledby="contact-title">
  <div class="wrap">
    <div class="footer-main">
      ${brand()}
      <div class="showcase-footer-links">
        <h2>Quick links</h2>
        ${nav.filter(([id]) => id !== 'contact').map(([id, title]) => `<a href="#${id}">${title}</a>`).join('')}
      </div>
      <div class="showcase-footer-email">
        <h2 id="contact-title">Contact</h2>
        <a href="mailto:${config.email}">${icon('mail')} ${config.email}</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© 2026 myhealth · University of Bahrain</span>
    </div>
  </div>
</footer>`;
const tag = text => `<span class="eyebrow">${text}</span>`;
const intro = (eyebrow,title,desc) => `<section class="page-intro"><div class="wrap">${tag(eyebrow)}<h1>${title}</h1><p class="lead">${desc}</p></div></section>`;
const checklist = items => `<ul class="checklist">${items.map(x=>`<li>${icon('check')}<span>${x}</span></li>`).join('')}</ul>`;
const cta = () => `<section class="section"><div class="wrap"><div class="cta"><div>${tag('Your next step')}<h2>See how it all<br>comes together.</h2><p>Explore the patient, care team, and clinic experiences.</p><a class="button light" href="demo.html">Take a look inside ${arrow}</a></div><img src="assets/ai-guide.png" alt="The myhealth AI guide waving" width="320" height="320" loading="lazy"></div></div></section>`;
const video = () => {
  const player = config.walkthroughVideo
    ? `<video controls autoplay muted playsinline preload="metadata" aria-label="MyHealth walkthrough">
        <source src="${esc(config.walkthroughVideo)}" type="video/mp4">
        ${config.walkthroughCaptions ? `<track kind="captions" src="${esc(config.walkthroughCaptions)}" srclang="en" label="English" default>` : ''}
      </video>`
    : config.youtubeVideoId
      ? `<iframe data-autoplay-src="https://www.youtube-nocookie.com/embed/${esc(config.youtubeVideoId)}?rel=0&amp;autoplay=1&amp;mute=1&amp;playsinline=1" title="MyHealth demo video" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
      : '<p class="video-coming-soon">Video walkthrough coming soon.</p>';
  return `<div class="showcase-video">
    <div class="video-devices">
      <div class="video-laptop">${player}</div>
      <div class="video-phone" aria-hidden="true"><img src="assets/patient-preview-home.png" alt="" width="390" height="1500" loading="lazy"></div>
    </div>
    ${!config.walkthroughVideo && config.youtubeVideoId ? `<a class="text-link video-fallback" href="https://youtu.be/${esc(config.youtubeVideoId)}" target="_blank" rel="noopener noreferrer">Watch on YouTube ${arrow}</a>` : ''}
  </div>`;
};

module.exports = {config,esc,icon,arrow,brand,nav,header,footer,tag,intro,checklist,cta,video};
