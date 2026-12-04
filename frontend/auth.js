(() => {
  const api = window.GM_API_URL || `https://api.${location.host}`;
  const lang = () => document.documentElement.lang === 'es' ? 'es' : 'en';
  const copy = {
    en: { logout: 'Log out', logoutFailed: 'Could not log out. Try again.', workspace: 'Workspace', account: 'Signed in as', load: 'Brand details could not be loaded.', retry: 'Try again', boot: 'Account details could not be loaded. Your access is protected; retry or sign in again.', savedReload: 'Your brief was saved, but the page could not reload it. Retry loading.' },
    es: { logout: 'Cerrar sesión', logoutFailed: 'No se pudo cerrar la sesión. Inténtalo de nuevo.', workspace: 'Espacio de trabajo', account: 'Sesión iniciada como', load: 'No se pudieron cargar los datos de la marca.', retry: 'Intentar de nuevo', boot: 'No se pudieron cargar los datos de la cuenta. El acceso está protegido; inténtalo de nuevo o inicia sesión.', savedReload: 'El brief se guardó, pero no se pudo volver a cargar. Intenta cargarlo de nuevo.' }
  };
  async function request(path, options = {}) {
    return fetch(api + path, { credentials: 'include', ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  }
  async function boot() {
    let response;
    try { response = await request('/auth/session/me'); } catch { return showWorkspaceError(true); }
    if (!response.ok && response.status >= 500) return showWorkspaceError(true);
    if (!response.ok) {
      try { await request('/auth/session/refresh', { method: 'POST' }); response = await request('/auth/session/me'); } catch { return showWorkspaceError(true); }
    }
    if (response.status >= 500) return showWorkspaceError(true);
    if (!response.ok) {
      const inline = document.querySelector('[data-inline-signin]');
      if (inline) {
        inline.hidden = false;
        document.documentElement.classList.remove('auth-pending');
        document.documentElement.classList.add('auth-required');
        document.dispatchEvent(new CustomEvent('goodmarketing:auth-required'));
        return;
      }
      const next = location.pathname + location.search;
      location.replace('/login/?next=' + encodeURIComponent(next));
      return;
    }
    let identity, workspace, profile;
    try { identity = await response.json(); workspace = await request('/workspace'); if (!workspace.ok) return showWorkspaceError(workspace.status >= 500, identity); profile = await workspace.json(); } catch { return showWorkspaceError(true, identity); }
    window.GMAuth = {
      identity,
      api,
      key: (name) => `goodmarketing:${identity.organization_id}:${identity.user_id}:${name}`,
      request
    };
    initializeWorkspaceNavigation();
    document.documentElement.classList.remove('auth-pending');
    document.documentElement.classList.add('auth-ready');
    renderAccount(identity);
    document.querySelectorAll('[data-owner-only]').forEach((node) => {
      node.hidden = !identity.roles.includes('owner') || !identity.permissions.includes('marketing:write');
    });
    document.querySelectorAll('[data-brand-name]').forEach((node) => node.textContent = profile.brand_name);
    document.querySelectorAll('[data-account-name]').forEach((node) => node.textContent = identity.name || identity.email);
    document.dispatchEvent(new CustomEvent('goodmarketing:account-ready', { detail: { identity, workspace: profile } }));
  }
  function initializeWorkspaceNavigation() {
    const nav = document.querySelector('.side-nav');
    if (!nav || !window.GMAuth?.identity) return;
    const language = () => document.documentElement.lang === 'es' ? 'es' : 'en';
    const labels = { en: { up: 'Move up', down: 'Move down', group: 'Reorder navigation' }, es: { up: 'Subir', down: 'Bajar', group: 'Reordenar navegación' } };
    const anchors = [...nav.querySelectorAll(':scope > a')];
    const rows = anchors.map((link) => {
      const id = link.dataset.navId || link.getAttribute('href');
      link.dataset.navId = id;
      const row = document.createElement('div');
      row.className = 'side-nav-item';
      const controls = document.createElement('span');
      controls.className = 'side-nav-reorder';
      controls.setAttribute('role', 'group');
      controls.setAttribute('aria-label', labels[language()].group);
      for (const direction of ['up', 'down']) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `side-nav-move side-nav-move-${direction}`;
        button.dataset.direction = direction;
        button.textContent = direction === 'up' ? '↑' : '↓';
        button.addEventListener('click', () => {
          const index = [...nav.children].indexOf(row);
          const next = index + (direction === 'up' ? -1 : 1);
          const items = [...nav.children];
          if (next < 0 || next >= items.length) return;
          if (direction === 'up') nav.insertBefore(row, items[next]);
          else nav.insertBefore(items[next], row);
          persist();
          updateControls();
          const movedControl = row.querySelector(`button[data-direction="${direction}"]`);
          const focusTarget = movedControl.disabled
            ? row.querySelector(`button[data-direction="${direction === 'up' ? 'down' : 'up'}"]`)
            : movedControl;
          focusTarget?.focus();
        });
        controls.append(button);
      }
      row.append(link, controls);
      return row;
    });
    const persist = () => {
      try { localStorage.setItem(window.GMAuth.key('workspace-navigation-order'), JSON.stringify([...nav.children].map((row) => row.querySelector('a').dataset.navId))); } catch {}
    };
    const updateControls = () => {
      nav.querySelectorAll('.side-nav-reorder').forEach((group) => group.setAttribute('aria-label', labels[language()].group));
      [...nav.children].forEach((row, index, items) => {
        row.querySelectorAll('button').forEach((button) => {
          const direction = button.dataset.direction;
          button.disabled = direction === 'up' ? index === 0 : index === items.length - 1;
          button.setAttribute('aria-label', labels[language()][direction]);
          button.title = labels[language()][direction];
        });
      });
    };
    rows.forEach((row) => nav.append(row));
    try {
      const saved = JSON.parse(localStorage.getItem(window.GMAuth.key('workspace-navigation-order')) || 'null');
      if (Array.isArray(saved)) {
        const rowById = new Map(rows.map((row) => [row.querySelector('a').dataset.navId, row]));
        const ordered = [...new Set(saved.filter((id) => typeof id === 'string' && rowById.has(id)))].map((id) => rowById.get(id));
        rows.filter((row) => !ordered.includes(row)).forEach((row) => ordered.push(row));
        ordered.forEach((row) => nav.append(row));
      }
    } catch {}
    updateControls();
    document.addEventListener('goodmarketing:language-change', updateControls);
  }
  function showWorkspaceError(recoverable = false, identity = null) {
    const section = document.createElement('main');
    section.setAttribute('role', 'alert');
    section.style.cssText = 'max-width:42rem;margin:12vh auto;padding:2rem;color:#f5f7ff;font:16px/1.5 system-ui,sans-serif';
    const message = document.createElement('p');
    let saved = false;
    try { const state = JSON.parse(sessionStorage.getItem('gm-brief-navigation-status') || 'null'); saved = Boolean(identity?.organization_id && state?.workspace === identity.organization_id && state?.path === location.pathname); } catch {}
    message.textContent = saved ? copy[lang()].savedReload : (recoverable ? copy[lang()].boot : copy[lang()].load);
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = copy[lang()].retry;
    retry.addEventListener('click', () => location.reload());
    const login = document.createElement('a'); login.href = '/login/'; login.textContent = lang() === 'es' ? 'Iniciar sesión' : 'Sign in'; section.append(login);
    section.append(message, retry);
    document.body.replaceChildren(section);
    document.documentElement.classList.remove('auth-pending');
  }
  function renderAccount(identity) {
    const actions = document.querySelector('.top-actions');
    if (!actions) return;
    const box = document.createElement('div');
    box.className = 'account-chip';
    box.innerHTML = `<span><strong data-account-name></strong><small data-brand-name></small><small role="status" data-auth-logout-status></small></span><button type="button" data-auth-logout>${copy[lang()].logout}</button>`;
    actions.append(box);
    box.querySelector('[data-account-name]').textContent = identity.name || identity.email;
    const logout = box.querySelector('[data-auth-logout]');
    const logoutStatus = box.querySelector('[data-auth-logout-status]');
    document.addEventListener('goodmarketing:language-change', () => {
      logout.textContent = copy[lang()].logout;
      if (logoutStatus.textContent) logoutStatus.textContent = copy[lang()].logoutFailed;
    });
    logout.addEventListener('click', async () => {
      logout.disabled = true;
      logoutStatus.textContent = '';
      try {
        const result = await request('/auth/session/logout', { method: 'POST' });
        if (!result.ok) throw new Error();
        location.replace('/login/');
      } catch {
        logoutStatus.textContent = copy[lang()].logoutFailed;
        logout.disabled = false;
      }
    });
  }
  window.GMAuth = { api, request, ready: boot() };
})();
