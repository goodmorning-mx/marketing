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
    const labels = {
      en: { drag: 'Drag to reorder', pickup: 'Press Space to pick up. Use arrow keys to move, Space to drop, or Escape to cancel.', dropped: (name, index, total) => `${name} moved to position ${index} of ${total}.` },
      es: { drag: 'Arrastra para reordenar', pickup: 'Presiona Espacio para tomar. Usa las flechas para mover, Espacio para soltar o Escape para cancelar.', dropped: (name, index, total) => `${name} se movió a la posición ${index} de ${total}.` }
    };
    const anchors = [...nav.querySelectorAll(':scope > a')];
    const announcement = document.createElement('span');
    announcement.className = 'side-nav-live';
    announcement.setAttribute('aria-live', 'polite');
    announcement.setAttribute('aria-atomic', 'true');
    nav.after(announcement);
    let activeDrag = null;
    const orderedRows = () => [...nav.children];
    const saveOrder = () => {
      try { localStorage.setItem(window.GMAuth.key('workspace-navigation-order'), JSON.stringify(orderedRows().map((item) => item.querySelector('a').dataset.navId))); } catch {}
    };
    const snapshotOrder = () => orderedRows().map((item) => item.querySelector('a').dataset.navId);
    const restoreOrder = (order) => {
      const rowById = new Map(orderedRows().map((item) => [item.querySelector('a').dataset.navId, item]));
      order.forEach((itemId) => { const item = rowById.get(itemId); if (item) nav.append(item); });
    };
    const announcePosition = (row) => {
      const link = row.querySelector('a');
      const name = link?.querySelector('[data-en]')?.dataset[language()] || link?.textContent.trim();
      announcement.textContent = labels[language()].dropped(name, orderedRows().indexOf(row) + 1, nav.children.length);
    };
    const finishDrag = (save) => {
      if (!activeDrag) return;
      const { row, moved, restore } = activeDrag;
      const handle = row.querySelector('.side-nav-drag-handle');
      row.classList.remove('is-dragging', 'is-keyboard-dragging');
      handle?.setAttribute('aria-pressed', 'false');
      activeDrag = null;
      if (!save) restoreOrder(restore);
      else if (moved) { saveOrder(); announcePosition(row); }
      handle?.focus();
    };
    const moveBy = (row, offset) => {
      const items = orderedRows();
      const index = items.indexOf(row);
      const target = index + offset;
      if (target < 0 || target >= items.length) return false;
      if (offset < 0) nav.insertBefore(row, items[target]);
      else nav.insertBefore(row, items[target].nextElementSibling);
      if (activeDrag) activeDrag.moved = true;
      return true;
    };
    const rows = anchors.map((link) => {
      const id = link.dataset.navId || link.getAttribute('href');
      link.dataset.navId = id;
      const row = document.createElement('div');
      row.className = 'side-nav-item';
      const handle = document.createElement('button');
      handle.type = 'button';
      handle.className = 'side-nav-drag-handle';
      handle.textContent = '⠿';
      handle.setAttribute('aria-pressed', 'false');
      handle.setAttribute('aria-label', `${labels[language()].drag}: ${link.querySelector('[data-en]')?.dataset.en || link.textContent.trim()}`);
      handle.title = labels[language()].pickup;
      handle.addEventListener('keydown', (event) => {
        if (event.key === ' ' || event.key === 'Spacebar') {
          event.preventDefault();
          if (!activeDrag) {
            activeDrag = { row, moved: false, restore: snapshotOrder(), mode: 'keyboard' };
            row.classList.add('is-keyboard-dragging');
            handle.setAttribute('aria-pressed', 'true');
            announcement.textContent = labels[language()].pickup;
        } else if (activeDrag.row === row && activeDrag.mode === 'keyboard') finishDrag(true);
          return;
        }
        if (!activeDrag || activeDrag.row !== row || activeDrag.mode !== 'keyboard') return;
        if (event.key === 'Escape') {
          event.preventDefault();
          finishDrag(false);
        } else if (['ArrowUp', 'ArrowLeft'].includes(event.key)) {
          event.preventDefault();
          if (moveBy(row, -1)) { handle.focus(); announcePosition(row); }
        } else if (['ArrowDown', 'ArrowRight'].includes(event.key)) {
          event.preventDefault();
          if (moveBy(row, 1)) { handle.focus(); announcePosition(row); }
        }
      });
      row.append(link, handle);
      return row;
    });
    rows.forEach((row) => nav.append(row));
    nav.addEventListener('pointerdown', (event) => {
      const handle = event.target.closest('.side-nav-drag-handle');
      const row = handle?.closest('.side-nav-item');
      if (!handle || !row || event.button !== 0 || activeDrag) return;
      activeDrag = { row, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false, restore: snapshotOrder(), mode: 'pointer' };
      nav.setPointerCapture(event.pointerId);
    });
    nav.addEventListener('pointermove', (event) => {
      if (!activeDrag || activeDrag.mode !== 'pointer' || activeDrag.pointerId !== event.pointerId) return;
      if (!activeDrag.moved && Math.hypot(event.clientX - activeDrag.x, event.clientY - activeDrag.y) < 5) return;
      activeDrag.moved = true;
      activeDrag.row.classList.add('is-dragging');
      activeDrag.row.querySelector('.side-nav-drag-handle')?.setAttribute('aria-pressed', 'true');
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.side-nav-item');
      if (!target || target.parentElement !== nav || target === activeDrag.row) return;
      const bounds = target.getBoundingClientRect();
      const first = nav.children[0]?.getBoundingClientRect();
      const second = nav.children[1]?.getBoundingClientRect();
      const horizontal = Boolean(first && second && Math.abs(first.top - second.top) < 8);
      const after = horizontal
        ? event.clientX > bounds.left + bounds.width / 2
        : event.clientY > bounds.top + bounds.height / 2;
      nav.insertBefore(activeDrag.row, after ? target.nextElementSibling : target);
    });
    nav.addEventListener('pointerup', () => { if (activeDrag?.mode === 'pointer') finishDrag(true); });
    nav.addEventListener('pointercancel', () => { if (activeDrag?.mode === 'pointer') finishDrag(false); });
    try {
      const saved = JSON.parse(localStorage.getItem(window.GMAuth.key('workspace-navigation-order')) || 'null');
      if (Array.isArray(saved)) {
        const rowById = new Map(rows.map((row) => [row.querySelector('a').dataset.navId, row]));
        const ordered = [...new Set(saved.filter((id) => typeof id === 'string' && rowById.has(id)))].map((id) => rowById.get(id));
        rows.filter((row) => !ordered.includes(row)).forEach((row) => ordered.push(row));
        ordered.forEach((row) => nav.append(row));
      }
    } catch {}
    const updateHandles = () => nav.querySelectorAll('.side-nav-drag-handle').forEach((handle) => {
      const link = handle.closest('.side-nav-item')?.querySelector('a');
      const name = link?.querySelector('[data-en]')?.dataset[language()] || link?.textContent.trim();
      handle.setAttribute('aria-label', `${labels[language()].drag}: ${name}`);
      handle.title = labels[language()].pickup;
    });
    const updateGripPositions = () => {
      const compact = window.matchMedia('(max-width: 820px)').matches;
      nav.querySelectorAll('.side-nav-drag-handle').forEach((handle) => {
        if (compact) { handle.style.removeProperty('left'); handle.style.removeProperty('top'); return; }
        const row = handle.closest('.side-nav-item');
        const label = row?.querySelector('a [data-en]');
        if (!row || !label) return;
        const range = document.createRange();
        range.selectNodeContents(label);
        const lines = range.getClientRects();
        const lastLine = lines[lines.length - 1];
        if (!lastLine) return;
        const rowBounds = row.getBoundingClientRect();
        const handleWidth = handle.getBoundingClientRect().width;
        const rightmostLine = Math.max(...Array.from(lines, (line) => line.right));
        const left = Math.min(rightmostLine - rowBounds.left + 8, rowBounds.width - handleWidth);
        handle.style.left = `${Math.max(0, left)}px`;
        handle.style.top = `${lastLine.top - rowBounds.top + lastLine.height / 2}px`;
      });
    };
    const updateNavigationLabels = () => { updateHandles(); updateGripPositions(); };
    updateNavigationLabels();
    document.addEventListener('goodmarketing:language-change', updateNavigationLabels);
    window.addEventListener('resize', updateGripPositions, { passive: true });
    if (document.fonts?.ready) document.fonts.ready.then(updateGripPositions);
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
