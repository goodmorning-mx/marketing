(() => {
  const es = () => document.documentElement.lang === "es";
  const t = (en, spanish) => es() ? spanish : en;
  const base = "/workspace/meta/connections";
  const returnPath = "/workspace/channels/";
  const pendingKey = "gm-meta-connection-attempt";
  const providers = {
    facebook: { name: "Facebook Page", spanish: "Página de Facebook", host: "www.facebook.com" },
    instagram: { name: "Instagram professional account", spanish: "Cuenta profesional de Instagram", host: "www.instagram.com" },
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
      if (!pending || !providers[pending.platform] || !code || !state || state !== pending.state || params.has("error")) {
        status.textContent = commonStatus();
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
        if (!result.ok) throw Error("oauth");
        const data = await result.json();
        const instagram = pending.platform === "instagram";
        if (instagram && !pending.method && data.status === "connected") {
          location.replace(returnPath);
          return;
        }
        const accounts = instagram ? data.accounts : data.pages;
        if (!Array.isArray(accounts) || !accounts.length) throw Error("no accounts");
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
              if (!selected.ok) throw Error("page");
              location.replace(returnPath);
            } catch {
              status.textContent = commonStatus();
            }
          });
          return action;
        });
        host.replaceChildren(...choices);
      } catch {
        status.textContent = commonStatus();
      }
    }
    complete();
    return;
  }

  const host = document.querySelector("#meta-connection-list");
  if (!host) return;
  const feedback = document.querySelector("#meta-connection-feedback");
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
        const copy = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = t(provider.name, provider.spanish);
        const description = document.createElement("small");
        const active = connection?.status === "connected";
        const reconnect = connection?.status === "reconnect_required";
        description.textContent = active ? connection.name : reconnect ? t("Reconnect required", "Requiere reconexión") :
          (configured ? t("Disconnected", "Sin conexión") : t("Unavailable in this environment", "No disponible en este entorno"));
        copy.append(name, description);
        card.append(copy);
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
              if (active) {
                const result = await auth.request(base + "/" + connection.id, { method: "DELETE" });
                if (!result.ok) throw Error("disconnect");
                feedback.textContent = t("Destination disconnected.", "Destino desconectado.");
                await render();
                return;
              }
              const query = method ? "?method=" + encodeURIComponent(method) : "";
              const result = await auth.request(base + "/" + platform + "/start" + query, { method: "POST" });
              if (!result.ok) throw Error("start");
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
        if (platform === "instagram" && !active) {
          if (reconnect) {
            const method = connection.onboarding_method;
            if (instagramMethods[method] && result.instagram_methods?.[method] === true) {
              addAction(t("Reconnect Instagram", "Reconectar Instagram"), method);
            }
            const disconnect = button(t("Disconnect to change method", "Desconectar para cambiar de método"));
            disconnect.addEventListener("click", async () => {
              disconnect.disabled = true;
              try {
                const result = await auth.request(base + "/" + connection.id, { method: "DELETE" });
                if (!result.ok) throw Error("disconnect");
                await render();
              } catch {
                feedback.textContent = commonStatus();
                disconnect.disabled = false;
              }
            });
            actions.append(disconnect, guideLink());
            return card;
          }
          for (const [method, label] of Object.entries(instagramMethods)) {
            if (result.instagram_methods?.[method] === true) {
              addAction(t("Connect through ", "Conectar con ") + label(), method);
            } else {
              const unavailable = document.createElement("small");
              unavailable.textContent = label() + " · " + t("Unavailable", "No disponible");
              copy.append(unavailable);
            }
          }
          if (!Object.values(result.instagram_methods || {}).includes(true)) {
            description.textContent = t("Ask your workspace support contact when Instagram connection will be available.", "Consulta con la persona de soporte de tu espacio cuándo estará disponible la conexión con Instagram.");
          }
          actions.append(guideLink());
          return card;
        }
        if (!configured && !active) {
          const note = document.createElement("small");
          note.textContent = t("Ask your workspace support contact when this connection will be available.", "Consulta con la persona de soporte de tu espacio cuándo estará disponible esta conexión.");
          copy.append(note);
          actions.append(guideLink());
          return card;
        }
        addAction(active ? t("Disconnect", "Desconectar") : reconnect ? t("Reconnect", "Reconectar") : t("Connect", "Conectar"));
        return card;
      }));
    } catch {
      feedback.replaceChildren(document.createTextNode(t("Connection status is unavailable. ", "El estado de conexión no está disponible. ")), guideLink());
    }
  }
  document.addEventListener("goodmarketing:account-ready", render);
  document.addEventListener("goodmarketing:language-change", render);
})();
