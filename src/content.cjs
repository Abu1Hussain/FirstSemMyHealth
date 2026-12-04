const { config, esc, icon, arrow, video } = require('./components.cjs');
const { members, hasImage } = require('./team.cjs');
const patientPreview = require('./patient-preview.cjs');

const solutions = [
  ['people', 'Patients', 'Book visits and keep health information together.'],
  ['record', 'Care teams', 'Review records, document visits, and manage follow-up work.'],
  ['shield', 'Clinic administrators', 'Manage staff, departments, and clinic activity.'],
];

const features = [
  ['calendar', 'Appointments', 'Find a clinic or doctor and choose an available time.'],
  ['record', 'Health records', 'See visits, medicines, and documents in one timeline.'],
  ['spark', 'Care Navigator', 'Try a plain-language explanation of a sample MyHealth report.'],
  ['globe', 'English and Arabic', 'Use the app in either language, with right-to-left layouts in Arabic.'],
];

const items = list => list.map(([glyph, title, copy]) => `
  <article>
    ${icon(glyph)}
    <h3>${title}</h3>
    <p>${copy}</p>
  </article>`).join('');

const home = () => `
  <section class="landing-hero" id="home" aria-labelledby="landing-title">
    <div class="wrap landing-hero-inner">
      <div class="landing-copy">
        <h1 id="landing-title">Your health,<br>in one place.</h1>
        <p>Book appointments, find your health records, and understand reports in plain language.</p>
        <div class="button-row">
          <a class="button light" href="#demo">Explore the Demo ${arrow}</a>
          <a class="landing-preview-link" href="#patient-preview">See the patient app</a>
        </div>
      </div>
      <div class="landing-screen">
        <img class="landing-doctor" src="assets/doctor.png" alt="MyHealth’s doctor character in a white coat and red ghutra">
        <img class="landing-phone" src="assets/patient-preview-home.png" alt="MyHealth patient home screen with appointment and report tools" width="390" height="1500" fetchpriority="high">
        <img class="landing-mascot" src="assets/ai-peek.png" alt="MyHealth’s AI guide peeking in">
      </div>
    </div>
  </section>
  <section class="section onepage-section" id="about" aria-labelledby="about-title">
    <div class="wrap onepage-about">
      <div>
        <h2 id="about-title">About MyHealth</h2>
        <p>MyHealth is a University of Bahrain project that brings patient records, appointments, and clinic work into one app.</p>
        <details id="team" class="onepage-disclosure">
          <summary>Meet the team</summary>
          <ul class="onepage-team">
            ${members.map(member => `<li id="${member.slug}"><strong>${esc(member.fullName)}</strong><span>${esc(member.roles.join(' · '))}</span></li>`).join('')}
          </ul>
        </details>
        <details id="project-details" class="onepage-disclosure">
          <summary>Project documents</summary>
          <div class="onepage-downloads">
            <a class="text-link" href="downloads/project-proposal.txt" download>Project proposal ${arrow}</a>
            <a class="text-link" href="downloads/project-report.txt" download>Project report ${arrow}</a>
          </div>
        </details>
      </div>
      ${hasImage() ? '<img class="onepage-team-image" src="assets/team.png" alt="Illustration of the three MyHealth team members" loading="lazy">' : ''}
    </div>
  </section>
  <section class="section soft onepage-section" id="solutions" aria-labelledby="solutions-title">
    <div class="wrap" id="workspaces">
      <h2 id="solutions-title">Solutions</h2>
      <div class="landing-service-list">${items(solutions)}</div>
    </div>
  </section>
  <section class="section onepage-section" id="features" aria-labelledby="features-title">
    <div class="wrap" id="records">
      <h2 id="features-title">Features</h2>
      <div class="landing-service-list onepage-features">${items(features)}</div>
    </div>
  </section>
  <section class="section soft onepage-section" id="contact" aria-labelledby="contact-title">
    <div class="wrap">
      <h2 id="contact-title">Contact</h2>
      <p>Have a question or feedback about MyHealth?</p>
      <a class="text-link" href="mailto:${config.email}">${config.email} ${arrow}</a>
      <details class="onepage-disclosure onepage-form">
        <summary>Write a message</summary>
        <form class="contact-form" id="contact-form" data-email="${config.email}"><p>This form prepares a message in your email app. You choose when to send it.</p><label for="contact-name">Your name</label><input id="contact-name" name="name" autocomplete="name" maxlength="100" required placeholder="Your name"><label for="contact-email">Your email</label><input id="contact-email" name="email" type="email" autocomplete="email" maxlength="200" required placeholder="you@example.com"><label for="contact-topic">What is your message about?</label><select id="contact-topic" name="topic"><option>General question</option><option>Website or app feedback</option><option>Project demonstration</option><option>Collaboration</option></select><label for="contact-message">Your message</label><textarea id="contact-message" name="message" rows="5" maxlength="4000" required placeholder="Tell us a little about your idea or question."></textarea><p class="small-text">Please keep medical records and personal health details out of this contact form.</p><button class="button" type="submit">Open email draft ${arrow}</button><p id="form-status" role="status" class="small-text"></p></form>
      </details>
    </div>
  </section>
  <section class="section onepage-section onepage-demo" id="demo" aria-labelledby="demo-title">
    <div class="wrap">
      <h2 id="demo-title">Explore the Demo</h2>
      <p>Try MyHealth with sample data as a patient, staff member, or administrator.</p>
      <a class="button" href="${config.demo}" target="_blank" rel="noopener noreferrer">Open the full app ${arrow}</a>
    </div>
    ${patientPreview()}
    <div class="wrap">
      <details class="onepage-disclosure" id="guided-demo">
        <summary>Try a guided example</summary>
        <div class="guide-layout"><div class="guide-choices" aria-label="Select a guided example"><button type="button" data-journey="record" aria-pressed="true">${icon('record')} Upload &amp; review a report ${arrow}</button><button type="button" data-journey="visit" aria-pressed="false">${icon('calendar')} Book &amp; complete a visit ${arrow}</button><button type="button" data-journey="task" aria-pressed="false">${icon('people')} Follow up a staff task ${arrow}</button><span class="small-text">Illustrative workflow · no patient data required</span></div><div class="guide-card"><div class="guide-progress"><span id="guide-position">Step 1 of 4</span><div id="guide-dots" aria-hidden="true"></div></div><div id="guide-content" aria-live="polite"><span class="eyebrow">Patient workspace</span><h3>Add a sample report</h3><p>Choose a supported PDF and enter its date and source. The app checks the file and looks for duplicates.</p><div class="guide-result"><span>Example result</span><strong>Original file kept with its source</strong></div></div><div class="guide-actions"><button type="button" class="button secondary" id="guide-prev" disabled>Previous</button><button type="button" class="button" id="guide-next">Next step ${arrow}</button></div></div></div>
      </details>
      <details class="onepage-disclosure" id="walkthrough">
        <summary>Watch the video walkthrough</summary>
        ${video()}
      </details>
    </div>
  </section>`;

module.exports = { home };
