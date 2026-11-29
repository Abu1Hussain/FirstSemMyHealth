function initPatientPreview(root = document) {
  const preview = root.querySelector('#patient-preview');
  if (!preview || preview.dataset.mounted) return;
  preview.dataset.mounted = 'true';

  const screen = preview.querySelector('#app-phone-screen');
  const buttons = [...preview.querySelectorAll('[data-preview-screen]')];
  const captures = [...screen.querySelectorAll('[data-preview-image]')];
  let chat = null;
  for (const button of buttons) {
    button.addEventListener('click', () => {
      chat?.minimise();
      for (const choice of buttons) choice.setAttribute('aria-pressed', String(choice === button));
      for (const capture of captures) capture.hidden = capture.dataset.previewImage !== button.dataset.previewScreen;
      screen.scrollTop = 0;
    });
  }

  // The chat needs pdf.js as an ES module and Web Crypto, so it runs only on
  // the published website (https or localhost), not in START-HERE.html.
  const offline = preview.querySelector('[data-chat-offline]');
  if (window.location.protocol === 'file:' || !window.isSecureContext || !window.crypto?.subtle) {
    if (offline) offline.hidden = false;
    return;
  }
  chat = initPatientChat(root, patientAiConfig);
}
