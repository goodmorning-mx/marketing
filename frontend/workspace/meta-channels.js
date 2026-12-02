(() => {
  const es = () => document.documentElement.lang === "es";
  const t = (en, spanish) => es() ? spanish : en;
  const base = "/workspace/meta/connections";
  const returnPath = "/workspace/channels/";
  const pendingKey = "gm-meta-connection-attempt";
  const providers = {
    facebook: { name: "Facebook Page", spanish: "Página de Facebook", host: "www.facebook.com", logo: "/assets/brand/social/facebook.png" },
    instagram: { name: "Instagram professional account", spanish: "Cuenta profesional de Instagram", host: "www.instagram.com", logo: "/assets/brand/social/instagram-gradient.png" },
  };
  const instagramMethods = {
    unified: () => t("Meta business portfolio", "Portafolio comercial de Meta"),
    facebook_page: () => t("Linked Facebook Page", "Página de Facebook vinculada")
  };
  const button = (label) => {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "connect-button";
    element.textContent = label;
    return element;
  };
  const guideLink = () => {
    const link = document.createElement("a");
    link.className = "connect-button";
    link.href = "/workspace/connections-guide/";
    link.textContent = t("Setup guide", "Guía de configuración");
    return link;
  };
  const commonStatus = () => t("Could not complete the connection. Return to Channels to try again.",
                                "No se pudo completar la conexión. Vuelve a Canales para intentarlo de nuevo.");
  const errorMessages = {
    state_expired: () => t("This connection attempt expired. Return to Channels and start again.", "Este intento de conexión venció. Vuelve a Canales e inténtalo de nuevo."),
    permissions_missing: () => t("Meta did not grant all requested permissions. Return to Channels and retry.", "Meta no concedió todos los permisos solicitados. Vuelve a Canales e inténtalo de nuevo."),
    permissions_unsupported: () => t("This Meta connection method requested permissions outside the GoodMarketing setup. Review the guide or contact workspace support.", "Este método de Meta solicitó permisos ajenos a la configuración de GoodMarketing. Consulta la guía o contacta a soporte del espacio."),
    no_eligible_asset: () => t("No eligible account was found. Review the setup guide, then retry from Channels.", "No se encontró una cuenta compatible. Consulta la guía y vuelve a intentarlo desde Canales."),
    asset_not_authorized: () => t("That account was not authorized. Return to Channels and choose an account you can manage.", "Esa cuenta no fue autorizada. Vuelve a Canales y elige una cuenta que puedas administrar."),
    connection_conflict: () => t("Disconnect this destination before changing its connection method or account.", "Desconecta este destino antes de cambiar el método de conexión o la cuenta."),
    setup_unavailable: () => t("Meta connection setup is unavailable in this environment. Contact workspace support.", "La configuración de Meta no está disponible en este entorno. Contacta a soporte del espacio."),
    session: () => t("Your session expired. Sign in again, then retry the connection.", "Tu sesión venció. Inicia sesión de nuevo y vuelve a intentar la conexión."),
    provider_error: () => t("Meta authorization could not be completed. Return to Channels to retry.", "No se pudo completar la autorización de Meta. Vuelve a Canales para intentarlo de nuevo."),
    canceled: () => t("You canceled authorization in Meta. Return to Channels to try again.", "Cancelaste la autorización en Meta. Vuelve a Canales para intentarlo de nuevo."),
  };
  const failureMessage = (response, data) => {
    const detail = data?.detail;
    let code = typeof detail === "object" && detail ? detail.code : typeof detail === "string" ? detail : "";
    if (response?.status === 401) code = "session";
    else if (response?.status === 503) code = "setup_unavailable";
    else if (response?.status === 502) code = "provider_error";
    return Object.hasOwn(errorMessages, code) ? errorMessages[code]() : commonStatus();
  };

  const callback = document.querySelector("#meta-oauth-callback");
  if (callback) {
    const params = new URLSearchParams(location.search);
    history.replaceState(null, "", location.pathname);
    let pending;
    try {
      pending = JSON.parse(sessionStorage.getItem(pendingKey));
      sessionStorage.removeItem(pendingKey);
    } catch { /* A valid tab-local attempt is required. */ }
    const code = params.get("code");
    const state = params.get("state");
    const status = document.querySelector("#meta-oauth-status");
    const request = (path, method, body) => fetch((window.GM_API_URL || "https://api." + location.host) + path, {
      method, credentials: "include", cache: "no-store", referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });

    async function complete() {
      if (params.has("error")) {
        status.textContent = params.get("error") === "access_denied"
          ? errorMessages.canceled() : errorMessages.provider_error();
        return;
      }
      if (!pending || !providers[pending.platform] || !code || !state || state !== pending.state) {
        status.textContent = errorMessages.state_expired();
        return;
      }
      status.textContent = t("Checking your authorization…", "Verificando tu autorización…");
      try {
        let result = await request(base + "/oauth", "POST", { platform: pending.platform, state, code });
        if (result.status === 401) {
          const refreshed = await request("/auth/session/refresh", "POST", {});
          if (!refreshed.ok) throw Error("session");
          result = await request(base + "/oauth", "POST", { platform: pending.platform, state, code });
        }
        const data = await result.json().catch(() => ({}));
        if (!result.ok) { status.textContent = failureMessage(result, data); return; }
        const instagram = pending.platform === "instagram";
        if (instagram && !pending.method && data.status === "connected") {
          location.replace(returnPath);
          return;
        }
        const accounts = instagram ? data.accounts : data.pages;
        if (!Array.isArray(accounts) || !accounts.length) { status.textContent = errorMessages.no_eligible_asset(); return; }
        status.textContent = instagram
          ? t("Choose your authorized Instagram account.", "Elige tu cuenta de Instagram autorizada.")
          : t("Choose your authorized Facebook Page.", "Elige tu página de Facebook autorizada.");
        const host = document.querySelector("#meta-oauth-pages");
        const choices = accounts.map((account) => {
          const action = button(account.name);
          action.addEventListener("click", async () => {
            for (const option of choices) option.disabled = true;
            try {
              const selected = await request(base + (instagram ? "/instagram/accounts" : "/facebook/pages"), "POST", {
                state: data.selection_state || state,
                [instagram ? "account_id" : "page_id"]: String(account.id || account.page_id),
              });
              if (!selected.ok) {
                status.textContent = failureMessage(selected, await selected.json().catch(() => ({})));
                for (const option of choices) option.disabled = false;
                return;
              }
              location.replace(returnPath);
            } catch {
              status.textContent = commonStatus();
              for (const option of choices) option.disabled = false;
            }
          });
          return action;
        });
        host.replaceChildren(...choices);
      } catch (error) {
        status.textContent = error?.message === "session" ? errorMessages.session() : commonStatus();
      }
    }
    complete();
    return;
  }

  const host = document.querySelector("#meta-connection-list");
  if (!host) return;
  const feedback = document.querySelector("#meta-connection-feedback");
  const signInForm = document.querySelector("#channels-signin-form");
  if (signInForm) signInForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const status = document.querySelector("#channels-signin-status");
    const buttonEl = signInForm.querySelector("button[type=submit]");
    const password = signInForm.elements.password;
    const credentials = { email: signInForm.elements.email.value, password: password.value };
    const chosen = signInForm.elements.organization_id?.value;
    buttonEl.disabled = true;
    status.textContent = "";
    try {
      const workspacesResponse = await fetch((window.GM_API_URL || "https://api." + location.host) + "/auth/workspaces", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(credentials),
      });
      if (!workspacesResponse.ok) throw Error();
      const { workspaces } = await workspacesResponse.json();
      const choice = signInForm.querySelector(".channels-workspace-choice");
      if (workspaces.length > 1 && !chosen) {
        signInForm.elements.organization_id.replaceChildren(...workspaces.map((workspace) => {
          const option = document.createElement("option");
          option.value = workspace.organization_id;
          option.textContent = workspace.name;
          return option;
        }));
        choice.hidden = false;
        status.textContent = t("Choose your workspace, then sign in again.", "Elige tu espacio de trabajo e inicia sesión de nuevo.");
        buttonEl.disabled = false;
        return;
      }
      if (chosen && !workspaces.some((workspace) => workspace.organization_id === chosen)) throw Error();
      const response = await fetch((window.GM_API_URL || "https://api." + location.host) + "/auth/session/login", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...credentials, ...(chosen ? { organization_id: chosen } : {}) }),
      });
      if (!response.ok) throw Error();
      password.value = "";
      location.reload();
    } catch {
      password.value = "";
      status.textContent = t("Sign-in failed. Check your email and password, then try again.", "No se pudo iniciar sesión. Revisa tu correo y contraseña e inténtalo de nuevo.");
      buttonEl.disabled = false;
    }
  });

  const operatorPanel = document.querySelector("#meta-integration-setup");
  const operatorAccessStatus = document.querySelector("#meta-operator-access-status");
  const operatorAccessMessages = {
    operator_not_designated: (email) => t(`Signed in as ${email}. This account is not designated for DEV Meta setup.`, `Sesión iniciada como ${email}. Esta cuenta no está designada para configurar Meta en DEV.`),
    operator_account_inactive: (email) => t(`Signed in as ${email}. This DEV operator account is inactive; account support must restore it before Meta setup can open.`, `Sesión iniciada como ${email}. Esta cuenta operadora de DEV está inactiva; soporte debe restaurarla antes de abrir la configuración de Meta.`),
    operator_account_consent_required: (email) => t(`Signed in as ${email}. This account has no recorded Terms and Privacy consent. Meta setup stays closed until approved documents are available and you accept them.`, `Sesión iniciada como ${email}. Esta cuenta no tiene consentimiento registrado de Términos y Privacidad. La configuración de Meta seguirá cerrada hasta que haya documentos aprobados y los aceptes.`),
    operator_account_not_found: (email) => t(`Signed in as ${email}, but the account record is no longer available. Account support is required.`, `Sesión iniciada como ${email}, pero el registro de la cuenta ya no está disponible. Se requiere soporte de cuenta.`),
    setup_not_available: () => t("Meta setup is available only in the DEV environment.", "La configuración de Meta solo está disponible en el entorno DEV."),
    session: () => t("Sign in again to check DEV Meta setup access.", "Inicia sesión de nuevo para comprobar el acceso a la configuración de Meta en DEV."),
    unavailable: () => t("Could not check DEV Meta setup access. Retry after the service is available.", "No se pudo comprobar el acceso a la configuración de Meta en DEV. Vuelve a intentarlo cuando el servicio esté disponible."),
  };
  function showOperatorAccess(message) {
    if (!operatorAccessStatus) return;
    operatorAccessStatus.hidden = false;
    operatorAccessStatus.textContent = message;
  }
  async function loadOperatorSetup() {
    const auth = window.GMAuth;
    if (!auth?.identity || !operatorPanel) return;
    const email = typeof auth.identity.email === "string" ? auth.identity.email : "your account";
    try {
      const response = await auth.request("/admin/meta-integration", { cache: "no-store" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const detail = data?.detail;
        let code = typeof detail === "object" && detail ? detail.code : "";
        if (response.status === 401) code = "session";
        else if (response.status === 404) code = "setup_not_available";
        const message = operatorAccessMessages[code]?.(email) || operatorAccessMessages.unavailable();
        showOperatorAccess(message);
        return;
      }
      const state = await response.json();
      operatorPanel.hidden = false;
      if (operatorAccessStatus) operatorAccessStatus.hidden = true;
      const value = (key, ready) => { operatorPanel.querySelector(`[data-setup-status="${key}"]`).textContent = ready ? t("Ready", "Listo") : t("Not ready", "No listo"); };
      value("client-id", state.client_id_present);
      value("secret", state.client_secret_present);
      value("facebook", state.facebook_ready);
      value("instagram", state.instagram_page_ready);
      if (location.hash === "#meta-integration-setup") operatorPanel.scrollIntoView({ block: "start" });
    } catch {
      showOperatorAccess(operatorAccessMessages.unavailable());
    }
  }
  const setupForm = document.querySelector("#meta-operator-form");
  if (setupForm) setupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const status = document.querySelector("#meta-operator-status");
    const submit = setupForm.querySelector("button[type=submit]");
    const secret = setupForm.elements.client_secret;
    const payload = {
      client_id: setupForm.elements.client_id.value,
      client_secret: secret.value,
      fb_config_id: setupForm.elements.fb_config_id.value,
      ig_page_config_id: setupForm.elements.ig_page_config_id.value,
      fb_redirect_uri: "https://dev.marketing.goodmorning.mx/workspace/channels/oauth/",
      ig_redirect_uri: "https://dev.marketing.goodmorning.mx/workspace/channels/oauth/",
    };
    secret.value = "";
    submit.disabled = true;
    status.textContent = t("Saving securely…", "Guardando de forma segura…");
    try {
      const response = await window.GMAuth.request("/admin/meta-integration", { method: "PUT", cache: "no-store", body: JSON.stringify(payload) });
      if (!response.ok) throw Error();
      const state = await response.json();
      const value = (key, ready) => { operatorPanel.querySelector(`[data-setup-status="${key}"]`).textContent = ready ? t("Ready", "Listo") : t("Not ready", "No listo"); };
      value("client-id", state.client_id_present);
      value("secret", state.client_secret_present);
      value("facebook", state.facebook_ready);
      value("instagram", state.instagram_page_ready);
      status.textContent = t("Settings saved. Only readiness is displayed.", "Configuración guardada. Solo se muestra el estado.");
      setupForm.reset();
    } catch {
      status.textContent = t("Save failed. Check the IDs and exact DEV redirect, then try again.", "No se pudo guardar. Revisa los ID y la URL de retorno DEV exacta e inténtalo de nuevo.");
    } finally { secret.value = ""; submit.disabled = false; }
  });
  document.addEventListener("goodmarketing:account-ready", loadOperatorSetup);
  async function render() {
    const auth = window.GMAuth;
    if (!auth) return;
    try {
      const response = await auth.request(base);
      if (!response.ok) throw Error("connections");
      const result = await response.json();
      const owner = auth.identity.roles.includes("owner") && auth.identity.permissions.includes("marketing:write");
      host.replaceChildren(...Object.entries(providers).map(([platform, provider]) => {
        const connection = result.connections.find((item) => item.platform === platform);
        const configured = result.configured?.[platform] === true;
        const card = document.createElement("article");
        card.className = "account-row";
        const mark = document.createElement("span");
        mark.className = "channel-mark meta";
        const logo = document.createElement("img");
        logo.src = provider.logo;
        logo.alt = "";
        mark.append(logo);
        const copy = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = t(provider.name, provider.spanish);
        const description = document.createElement("small");
        const active = connection?.status === "connected";
        const reconnect = connection?.status === "reconnect_required";
        description.textContent = active ? connection.name : reconnect ? t("Reconnect required", "Requiere reconexión") :
          (configured ? t("Disconnected", "Sin conexión") : t("Unavailable in this environment", "No disponible en este entorno"));
        copy.append(name, description);
        card.append(mark, copy);
        if (!owner) {
          const note = document.createElement("small");
          note.textContent = t("Ask the workspace owner to manage this connection.", "Pide al propietario del espacio que administre esta conexión.");
          card.append(note);
          return card;
        }
        const actions = document.createElement("div");
        actions.className = "meta-connection-actions";
        card.append(actions);
        const addAction = (label, method) => {
          const action = button(label);
          action.addEventListener("click", async () => {
            action.disabled = true;
            try {
              const query = method ? "?method=" + encodeURIComponent(method) : "";
              const result = await auth.request(base + "/" + platform + "/start" + query, { method: "POST" });
              if (!result.ok) {
                const data = await result.json().catch(() => ({}));
                feedback.textContent = failureMessage(result, data);
                action.disabled = false;
                return;
              }
              const attempt = await result.json();
              const url = new URL(attempt.authorization_url);
              const host = method ? "www.facebook.com" : provider.host;
              if (url.protocol !== "https:" || url.host !== host || url.username || url.password || !attempt.state) {
                throw Error("invalid provider");
              }
              sessionStorage.setItem(pendingKey, JSON.stringify({ platform, state: attempt.state, method }));
              location.assign(url.href);
            } catch {
              feedback.textContent = commonStatus();
              action.disabled = false;
            }
          });
          actions.append(action);
        };
        const addDisconnect = (label = t("Disconnect", "Desconectar")) => {
          const disconnect = button(label);
          disconnect.addEventListener("click", async () => {
            disconnect.disabled = true;
            try {
              const result = await auth.request(base + "/" + connection.id, { method: "DELETE" });
              if (!result.ok) throw Error("disconnect");
              feedback.textContent = t("Destination disconnected.", "Destino desconectado.");
              await render();
            } catch {
              feedback.textContent = commonStatus();
              disconnect.disabled = false;
            }
          });
          actions.append(disconnect);
        };
        if (active) {
          addDisconnect();
          return card;
        }
        if (platform === "instagram") {
          if (reconnect) {
            const method = connection.onboarding_method;
            if (instagramMethods[method] && result.instagram_methods?.[method] === true) addAction(t("Reconnect Instagram", "Reconectar Instagram"), method);
            else {
              const unavailable = button(t("Reconnect Instagram", "Reconectar Instagram"));
              unavailable.disabled = true;
              actions.append(unavailable);
            }
            addDisconnect(t("Disconnect to change method", "Desconectar para cambiar de método"));
            actions.append(guideLink());
            return card;
          }
          const hasMethod = Object.keys(instagramMethods).some((method) => result.instagram_methods?.[method] === true);
          if (!hasMethod) {
            description.textContent = t("Instagram setup is unavailable in this environment. Contact workspace support.", "La configuración de Instagram no está disponible en este entorno. Contacta a soporte del espacio.");
            const unavailable = button(t("Connect Instagram", "Conectar Instagram"));
            unavailable.disabled = true;
            actions.append(unavailable);
            const setup = document.createElement("small");
            setup.textContent = t("Methods: Meta business portfolio or linked Facebook Page.", "Métodos: portafolio comercial de Meta o página de Facebook vinculada.");
            copy.append(setup);
            const methodGuide = guideLink();
            methodGuide.textContent = t("Compare Instagram setup methods", "Compara los métodos de configuración de Instagram");
            actions.append(methodGuide);
            return card;
          }
          for (const [method, label] of Object.entries(instagramMethods)) {
            if (result.instagram_methods?.[method] === true) {
              addAction(t("Connect Instagram · ", "Conectar Instagram · ") + label(), method);
            } else {
              const unavailable = button(t("Connect Instagram · ", "Conectar Instagram · ") + label() + t(" (unavailable)", " (no disponible)"));
              unavailable.disabled = true;
              actions.append(unavailable);
            }
          }
          const methodGuide = guideLink();
          methodGuide.textContent = t("Compare Instagram setup methods", "Compara los métodos de configuración de Instagram");
          actions.append(methodGuide);
          return card;
        }
        const actionLabel = reconnect ? t("Reconnect Facebook", "Reconectar Facebook") : t("Connect Facebook", "Conectar Facebook");
        if (configured) addAction(actionLabel);
        else {
          const unavailable = button(actionLabel);
          unavailable.disabled = true;
          actions.append(unavailable, guideLink());
          const note = document.createElement("small");
          note.textContent = t("Connection is unavailable in this environment. Contact workspace support.", "La conexión no está disponible en este entorno. Contacta a soporte del espacio.");
          copy.append(note);
        }
        if (reconnect) addDisconnect();
        return card;
      }));
    } catch {
      feedback.replaceChildren(document.createTextNode(t("Connection status is unavailable. ", "El estado de conexión no está disponible. ")), guideLink());
    }
  }
  document.addEventListener("goodmarketing:account-ready", render);
  document.addEventListener("goodmarketing:language-change", render);
})();
