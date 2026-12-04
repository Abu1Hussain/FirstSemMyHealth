const { arrow, config, esc } = require('./components.cjs');

const screens = [
  ['home', 'Home', 'The MyHealth patient home screen with report tools, services, and quick access'],
  ['appointments', 'Appointments', 'The MyHealth Book Appointment screen with appointment history, clinic, and doctor choices'],
  ['records', 'Health records', 'The MyHealth patient health records screen']
];

const svg = (paths, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"${extra}>${paths}</svg>`;
// Material icons the app's Care Navigator uses (refresh, close, attach_file, send, description).
const icons = {
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  reset: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
  doc: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),
  attach: svg('<path d="M21 11.5 12.6 19.9a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8"/>'),
  send: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3.4 20.4 20.9 12 3.4 3.6 3.4 10.1 15.9 12 3.4 13.9z"/></svg>',
  summarize: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8.5 12.5h7M8.5 16h4"/>')
};
const demos = config.demoDocuments;

// The website version of the app's Care Navigator panel (care_navigator_panel.dart).
const chat = () => `<section id="patient-chat" class="mh-chat" aria-labelledby="mh-chat-title" hidden>
      <div class="mh-chat-shell" aria-labelledby="mh-chat-title">
        <header class="mh-chat-head">
          <button type="button" class="mh-icon-button mh-back" data-chat-close aria-label="Close Care Navigator">${icons.back}</button>
          <img class="mh-avatar" src="assets/care-navigator.png" alt="" width="40" height="40">
          <div class="mh-title">
            <h3 id="mh-chat-title">Care Navigator</h3>
            <p class="mh-gateway" data-chat-gateway></p>
            <button type="button" class="mh-recheck" data-chat-recheck hidden>Check again</button>
          </div>
          <button type="button" class="mh-icon-button" data-chat-reset aria-label="Restart conversation" title="Restart conversation">${icons.reset}</button>
          <button type="button" class="mh-icon-button mh-close" data-chat-close aria-label="Close Care Navigator" title="Close">${icons.close}</button>
        </header>
        <div class="mh-doc" data-doc hidden>
          ${icons.doc}
          <span class="mh-doc-title" data-doc-title></span>
          <label class="sr-only" for="mh-doc-switch">Choose the document to discuss</label>
          <select id="mh-doc-switch" class="mh-doc-switch" data-doc-switch hidden></select>
          <a class="mh-doc-link" data-doc-view href="#" target="_blank" rel="noopener" hidden>View original<span class="sr-only"> (opens in a new tab)</span></a>
          <button type="button" class="mh-icon-button mh-doc-leave" data-doc-leave aria-label="Leave this document" title="Leave this document">${icons.close}</button>
        </div>
        <div class="mh-log" data-chat-log role="log" aria-label="Conversation" tabindex="0"></div>
        <div class="mh-attach" data-attach hidden>
          <div class="mh-attach-row">
            <span class="mh-attach-icon">${icons.doc}</span>
            <div class="mh-attach-text"><strong data-attach-name></strong><span data-attach-meta></span></div>
            <button type="button" class="mh-icon-button" data-attach-remove aria-label="Remove">${icons.close}</button>
          </div>
          <p class="mh-attach-status" data-attach-status aria-live="polite"></p>
          <div class="mh-progress" data-attach-progress hidden><span></span></div>
          <button type="button" class="mh-summarize" data-attach-summarize hidden>${icons.summarize}<span>Explain</span></button>
        </div>
        <div class="mh-demo" id="mh-demo-list" data-demo-list role="group" aria-label="MyHealth demo documents (fictional)" hidden>
          <p class="mh-demo-note">Fictional documents issued by MyHealth for the demo account. Pick one to see how it is checked and explained.</p>
          <div class="mh-demo-grid">
            ${demos.list.map(d => `<button type="button" data-demo-file="${esc(d.file)}">${icons.doc}<span>${esc(d.label)}</span></button>`).join('')}
          </div>
        </div>
        <div class="mh-suggest" data-chat-suggest role="group" aria-label="Suggestions">
          <button type="button" data-demo-open aria-expanded="false" aria-controls="mh-demo-list">Try a MyHealth demo document</button>
          <button type="button" data-question="How do I book an appointment?">How do I book an appointment?</button>
        </div>
        <form class="mh-form" data-chat-form>
          <button type="button" class="mh-icon-button mh-attach-button" data-attach-open aria-label="Attach a document (PDF, Word or text)" title="Attach a document (PDF, Word or text)">${icons.attach}</button>
          <input type="file" data-attach-input accept="${DOC_ACCEPT}" hidden>
          <label class="sr-only" for="mh-input">Message Care Navigator</label>
          <textarea id="mh-input" rows="1" maxlength="1000" enterkeyhint="send" autocomplete="off" placeholder="Ask about the app…"></textarea>
          <button type="submit" class="mh-send" data-chat-send aria-label="Send">${icons.send}</button>
        </form>
        <p class="mh-foot">Not medical advice · Only documents issued by MyHealth are explained. Your file stays in your browser: only its fingerprint is sent to check it, and names, IDs and dates never reach DeepSeek.</p>
        <p class="sr-only" role="status" aria-live="polite" data-chat-announce></p>
      </div>
    </section>`;
const DOC_ACCEPT = '.pdf,.docx,.doc,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,text/plain';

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
