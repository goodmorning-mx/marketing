(() => {
  const api = `https://api.${location.host}`;
  const token = new URLSearchParams(location.hash.slice(1)).get('token') || '';
  history.replaceState(null, '', location.pathname);
  const form = document.querySelector('#activate-form');
  const notice = document.querySelector('#notice');
  const lang = () => document.documentElement.lang === 'es' ? 'es' : 'en';
  const message = { en: 'This invitation is invalid, expired, or has already been used.', es: 'Esta invitación no es válida, venció o ya se utilizó.' };
  const policyMessage = { en: 'Account creation is unavailable while the policy pages are review drafts.', es: 'No se pueden crear cuentas mientras las políticas sigan como borradores en revisión.' };
  const changedMessage = { en: 'The policy documents changed. Reload, review them, and accept the current versions.', es: 'Las políticas cambiaron. Recarga, revísalas y acepta las versiones actuales.' };
  if (!token) notice.textContent = message[lang()];
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); if (!token) return;
    const button = form.querySelector('button'); button.disabled = true;
    const data = new FormData(form);
    try {
      const response = await fetch(api + '/auth/activate', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, email: data.get('email'), name: data.get('name'), password: data.get('password'), consent: form.elements.consent.checked, terms_version: document.querySelector('meta[name="gm-terms-version"]')?.content || '', privacy_version: document.querySelector('meta[name="gm-privacy-version"]')?.content || '' }) });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        const failure = new Error(); failure.responseCode = response.status; failure.policyUnavailable = body.detail?.includes('approved');
        throw failure;
      }
      location.replace('/workspace/');
    } catch (error) {
      if (error.responseCode === 409) notice.textContent = changedMessage[lang()];
      else if (error.responseCode === 503 && error.policyUnavailable) notice.textContent = policyMessage[lang()];
      else notice.textContent = message[lang()];
      button.disabled = false;
    }
  });
})();
