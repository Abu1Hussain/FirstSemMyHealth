const { config, esc, icon, arrow, tag, video } = require('./components.cjs');
const { members, hasImage, portrait, profile } = require('./team.cjs');
const patientPreview = require('./patient-preview.cjs');

const about = [
  ['vision', 'Vision', 'Make healthcare easier to navigate', 'We want patients and care teams in Bahrain to find the information they need for each visit.'],
  ['mission', 'Mission', 'Bring everyday care into one place', 'MyHealth connects appointments, health records, and clinic workflows in a bilingual app.'],
  ['purpose', 'Purpose', 'Reduce the work of keeping track of care', 'The University of Bahrain project explores how patients can follow their care and how teams can coordinate visits.'],
  ['identity', 'Name & Logo', 'MyHealth puts the patient first', 'The name reflects a personal view of health. The pulse in the logo connects that idea to everyday care.'],
];

const services = [
  ['calendar', 'Book an appointment', 'Find a clinic or doctor and choose an available time.'],
  ['record', 'Health records', 'See visits, medicines, and documents in one timeline.', 'records'],
  ['spark', 'Explain a report', 'Use Care Navigator to understand a sample MyHealth report.'],
  ['shield', 'Medical documents', 'Request supported documents and download issued copies.'],
  ['people', 'Family access', 'See records for linked family members when they grant permission.'],
  ['chat', 'Care team messages', 'Follow conversations with your care team.'],
];

const steps = [
  ['Open MyHealth', 'Sign in, or choose Patient in the demo.'],
  ['Choose a service', 'Book a visit, open your records, or select a report.'],
  ['Review the details', 'Check your appointment, document, or report explanation.'],
  ['Follow up', 'Return to MyHealth to review updates and next steps.'],
];

const features = [
  ['spark', 'Care Navigator', 'Get plain-language explanations of sample MyHealth reports.'],
  ['globe', 'English and Arabic', 'Switch languages with right-to-left layouts for Arabic.'],
  ['plus', 'Adjustable display', 'Choose a text size and appearance that suit you.'],
  ['people', 'Role-based workspaces', 'Explore dedicated patient, staff, and admin views.'],
  ['shield', 'Document verification', 'Check whether MyHealth issued a supported document.'],
  ['calendar', 'Appointment history', 'Find previous and upcoming visits in one place.'],
];

const cards = (entries, className) => entries.map(([glyph, title, copy, id]) => `
  <article class="${className}"${id ? ` id="${id}"` : ''}>
    <span class="showcase-icon">${icon(glyph)}</span>
    <h3>${title}</h3>
    <p>${copy}</p>
  </article>`).join('');

const home = () => `
  <section class="landing-hero" id="home" aria-labelledby="landing-title">
    <div class="wrap landing-hero-inner">
      <div class="landing-copy">
        ${tag('University of Bahrain project')}
        <h1 id="landing-title">Your health,<br><em>in one place.</em></h1>
        <p>Book appointments, find your health records, and understand reports in plain language.</p>
        <div class="button-row">
          <a class="button light" href="#solutions">Explore services ${arrow}</a>
          <a class="landing-preview-link" href="#demo">${icon('play')} Watch the demo</a>
        </div>
      </div>
      <div class="hero-device">
        <figure class="app-laptop">
          <img src="assets/staff.png" alt="MyHealth staff workspace displayed on a laptop" width="1440" height="1000" fetchpriority="high">
        </figure>
        <img class="hero-device-doctor" src="assets/doctor.png" alt="MyHealth’s doctor character" width="1132" height="1390">
        <img class="hero-device-mascot" src="assets/ai-peek.png" alt="MyHealth’s AI guide" width="1254" height="1254">
      </div>
    </div>
  </section>
  <section class="section showcase-section" id="about" aria-labelledby="about-title">
    <div class="wrap about-narrow">
      <div class="showcase-heading">
        <h2 id="about-title">About MyHealth</h2>
        <p>MyHealth is a University of Bahrain project that brings patient records, appointments, and clinic work into one app.</p>
      </div>
      <div class="about-tabs" role="tablist" aria-label="About MyHealth">
        ${about.map(([id, label], index) => `<button type="button" id="tab-${id}" role="tab" aria-controls="about-${id}" aria-selected="${index === 0}"${index ? ' tabindex="-1"' : ''}>${esc(label)}</button>`).join('')}
      </div>
      ${about.map(([id, , title, copy], index) => `
        <div class="about-panel" id="about-${id}" role="tabpanel" aria-labelledby="tab-${id}" tabindex="0"${index ? ' hidden' : ''}>
          ${id === 'identity' ? '<img src="assets/logo.png" width="52" height="52" alt="MyHealth logo">' : ''}
          <h3>${title}</h3>
          <p>${copy}</p>
        </div>`).join('')}
    </div>
  </section>
  <section class="section soft showcase-section" id="solutions" aria-labelledby="solutions-title">
    <div class="wrap" id="workspaces">
      <div class="showcase-heading">
        <h2 id="solutions-title">MyHealth services</h2>
      </div>
      <div class="service-card-grid">${cards(services, 'showcase-card')}</div>
    </div>
  </section>
  <section class="section showcase-section" id="how-it-works" aria-labelledby="how-title">
    <div class="wrap showcase-split" id="guided-demo">
      <div class="showcase-illustration how-art">
        <img src="assets/doctor.png" alt="" width="1132" height="1390" loading="lazy">
      </div>
      <div class="how-content" data-step-demo>
        <h2 id="how-title">How it works</h2>
        <p>Follow a typical visit in MyHealth.</p>
        <ol class="how-steps">
          ${steps.map(([title, copy]) => `<li><div><h3>${title}</h3><p>${copy}</p></div></li>`).join('')}
        </ol>
        <button class="text-button" type="button" data-step-toggle hidden>Pause steps</button>
      </div>
    </div>
  </section>
  <section class="section soft showcase-section" id="demo" aria-labelledby="demo-title">
    <div class="wrap showcase-split demo-split" id="walkthrough">
      <div>
        <h2 id="demo-title">Explore the Demo</h2>
        <p>Watch MyHealth in action or try it yourself with sample data.</p>
        <div class="button-row">
          <a class="button" href="${config.demo}" target="_blank" rel="noopener noreferrer">Open the full app ${arrow}</a>
          <a class="text-link" href="#patient-preview">See the patient app</a>
        </div>
      </div>
      ${video()}
    </div>
    <details class="wrap preview-disclosure">
      <summary>Interactive patient preview and Care Navigator</summary>
      ${patientPreview()}
    </details>
  </section>
  <section class="section showcase-section" id="why-myhealth" aria-labelledby="why-title">
    <div class="wrap showcase-split">
      <div class="showcase-illustration why-art">
        <img src="assets/ai-guide.png" alt="" width="1254" height="1254" loading="lazy">
      </div>
      <div>
        <h2 id="why-title">Why choose MyHealth?</h2>
        <p>Built in Bahrain for patients and the teams who care for them.</p>
        <ul class="why-list">
          <li><span class="showcase-icon">${icon('record')}</span>Appointments and records in one place</li>
          <li><span class="showcase-icon">${icon('chat')}</span>Plain-language support for reports</li>
          <li><span class="showcase-icon">${icon('globe')}</span>English and Arabic throughout the app</li>
        </ul>
      </div>
    </div>
  </section>
  <section class="section soft showcase-section" id="features" aria-labelledby="features-title">
    <div class="wrap" data-features-carousel>
      <div class="showcase-heading">
        <h2 id="features-title">MyHealth features</h2>
      </div>
      <div class="feature-carousel">
        <button type="button" class="feature-arrow" data-feature-prev aria-label="Previous features" aria-controls="feature-track" hidden>‹</button>
        <div class="feature-track" id="feature-track" tabindex="0" role="region" aria-label="MyHealth feature cards">
          ${cards(features, 'showcase-card feature-card')}
        </div>
        <button type="button" class="feature-arrow" data-feature-next aria-label="Next features" aria-controls="feature-track" hidden>›</button>
      </div>
      <progress class="feature-progress" value="0" max="100" aria-label="Position in feature cards" hidden></progress>
    </div>
  </section>
  <section class="section showcase-section" id="team" aria-labelledby="team-title">
    <div class="wrap">
      <div class="showcase-split team-overview">
        <div>
          <h2 id="team-title">Meet the MyHealth team</h2>
          <p>Three University of Bahrain students working together on healthcare software.</p>
        </div>
        ${hasImage() ? `<div class="showcase-team-art"><div class="team-stage showcase-team-figure">
          <img class="team-group" src="assets/team.png" alt="The three illustrated MyHealth team members" width="1448" height="1086" loading="lazy">
          <div class="team-hotspots">
            ${members.map(member => `<a class="team-person team-person-${member.position}" href="#${member.slug}" aria-label="View ${esc(member.fullName)}’s profile"><span class="team-name">${esc(member.name)} ${arrow}</span></a>`).join('')}
          </div>
        </div></div>` : ''}
      </div>
      <div class="showcase-team-cards">
        ${members.map(member => `
          <article class="showcase-card team-card">
            <a href="#${member.slug}">
              ${portrait(member)}
              <strong>${esc(member.fullName)}</strong>
              <span>${esc(member.roles.join(' · '))}</span>
              <span class="team-profile-link">View profile ${arrow}</span>
            </a>
          </article>`).join('')}
      </div>
    </div>
  </section>
  ${members.map(member => profile(member.slug)).join('')}`;

module.exports = { home };
