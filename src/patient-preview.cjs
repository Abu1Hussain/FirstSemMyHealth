const { arrow, config, esc } = require('./components.cjs');

const screens = [
  ['home', 'Home', 'The MyHealth patient home screen with report tools, services, and quick access'],
  ['appointments', 'Appointments', 'The MyHealth Book Appointment screen with appointment history, clinic, and doctor choices'],
  ['records', 'Health records', 'The MyHealth patient health records screen']
];

const svg = (paths, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"${extra}>${paths}</svg>`;
const icons = {
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  reset: svg('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>'),
  pdf: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 14h6M9 17h4"/>'),
  send: svg('<path d="M4 12 20 4l-6 16-3-7z"/>')
};
const suggestions = ['Summarize this report', 'What is the report date?', 'How do I book an appointment?'];
const sample = config.sampleReport;

const chat = () => `<section id="patient-chat" class="mh-chat" aria-labelledby="mh-chat-title" hidden>
      <div class="mh-chat-shell" aria-labelledby="mh-chat-title">
        <header class="mh-chat-head">
          <button type="button" class="mh-icon-button mh-close" data-chat-close aria-label="Close AI chat">${icons.back}<span class="mh-close-back">Back</span>${icons.close}</button>
          <img class="mh-logo" src="assets/logo.png" alt="" width="36" height="36">
          <div class="mh-title">
            <h3 id="mh-chat-title">MyHealth AI Chat <span class="mh-badge">Sample mode</span></h3>
            <p class="mh-gateway" data-chat-gateway></p>
          </div>
          <button type="button" class="mh-reset" data-chat-reset>${icons.reset}<span>Reset</span></button>
        </header>
        <div class="mh-doc">
          <span class="mh-doc-icon">${icons.pdf}</span>
          <div class="mh-doc-text">
            <span class="mh-doc-label">Attached document</span>
            <strong data-doc-title>${esc(sample.file)}</strong>
            <span class="mh-doc-state" data-doc-state></span>
          </div>
          <div class="mh-doc-actions">
            <a class="mh-doc-link" href="${esc(sample.path)}" target="_blank" rel="noopener">View sample PDF<span class="sr-only"> (opens in a new tab)</span></a>
            <button type="button" class="mh-doc-retry" data-doc-retry hidden>Try again</button>
          </div>
        </div>
        <div class="mh-log" data-chat-log role="log" aria-label="Conversation" tabindex="0"></div>
        <div class="mh-suggest" data-chat-suggest role="group" aria-label="Suggested questions">
          ${suggestions.map(q => `<button type="button" data-question="${esc(q)}">${esc(q)}</button>`).join('')}
        </div>
        <form class="mh-form" data-chat-form>
          <label class="sr-only" for="mh-input">Message MyHealth AI about the sample report or the app</label>
          <textarea id="mh-input" rows="1" maxlength="1000" enterkeyhint="send" autocomplete="off" placeholder="Ask MyHealth AI…"></textarea>
          <button type="submit" class="mh-send" data-chat-send>${icons.send}<span>Send</span></button>
        </form>
        <p class="mh-foot">Fictional sample · Not medical advice · Messages are answered by MyHealth AI (DeepSeek); names and IDs are removed first.</p>
        <p class="sr-only" role="status" aria-live="polite" data-chat-announce></p>
      </div>
    </section>`;

module.exports = () => `<section class="section" id="patient-preview" aria-labelledby="patient-preview-title">
  <div class="wrap app-preview-grid">
    <div class="app-preview-copy">
      <h2 id="patient-preview-title">See the patient app</h2>
      <p>Scroll through real screens from MyHealth, then open the app and choose the Patient demo to try it yourself.</p>
      <div class="app-preview-controls" role="group" aria-label="Choose a patient screen">
        ${screens.map(([key, label], index) => `<button type="button" class="app-preview-tab" data-preview-screen="${key}" aria-pressed="${index === 0}" aria-controls="app-phone-screen">${label}</button>`).join('')}
      </div>
      <div class="button-row">
        <a class="button" href="${config.demo}" target="_blank" rel="noopener noreferrer">Try the app ${arrow}</a>
        <button type="button" class="button secondary" data-chat-open aria-controls="patient-chat" aria-expanded="false" hidden>Open AI chat</button>
      </div>
      <p class="app-chat-offline small-text" data-chat-offline hidden>The AI chat runs on the published website. <a href="${config.site}/#patient-chat" target="_blank" rel="noopener noreferrer">Open it at ${config.site.replace('https://', '')} ${arrow}</a></p>
    </div>
    <div class="app-preview-stage">
      <figure class="app-preview-figure">
        <div class="app-phone">
          <div id="app-phone-screen" class="app-phone-screen" tabindex="0" role="region" aria-label="Scrollable patient app screenshot">
            ${screens.map(([key, , alt], index) => `<img src="assets/patient-preview-${key}.png" data-preview-image="${key}" alt="${alt}" width="390" height="1500" loading="lazy"${index === 0 ? '' : ' hidden'}>`).join('')}
          </div>
        </div>
        <figcaption>MyHealth Flutter app · sample account</figcaption>
      </figure>
      ${chat()}
    </div>
  </div>
</section>`;
