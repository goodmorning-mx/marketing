(() => {
  const api = window.GM_API_URL || `https://api.${location.host}`;
  const t = (en, es) => document.documentElement.lang === "es" ? es : en;
  const endpoint = "/admin/meta-integration";
  const redirect = "https://dev.marketing.goodmorning.mx/workspace/channels/oauth/";
  const panel = document.querySelector("#meta-integration-setup");
  const accessStatus = document.querySelector("#meta-operator-access-status");
  const signIn = document.querySelector("#meta-operator-signin");
  const form = document.querySelector("#meta-operator-form");
  const saveStatus = document.querySelector("#meta-operator-status");
  const submit = form.querySelector("button[type=submit]");
  const request = (path, options = {}) => fetch(api + path, {
    credentials: "include", cache: "no-store", ...options,
  });
  const accessMessages = {
    operator_not_designated: () => t("This account is not designated for DEV Meta setup.", "Esta cuenta no está designada para configurar Meta en DEV."),
    operator_account_inactive: () => t("This DEV operator account is inactive; account support must restore it before Meta setup can open.", "Esta cuenta operadora de DEV está inactiva; soporte debe restaurarla antes de abrir la configuración de Meta."),
    operator_account_not_found: () => t("The account record is no longer available. Account support is required.", "El registro de la cuenta ya no está disponible. Se requiere soporte de cuenta."),
    setup_not_available: () => t("Meta setup is available only in the DEV environment.", "La configuración de Meta solo está disponible en el entorno DEV."),
    session: () => t("Sign in with the designated operator account, then return to this page.", "Inicia sesión con la cuenta operadora designada y luego vuelve a esta página."),
    unavailable: () => t("Could not check DEV Meta setup access. Retry after the service is available.", "No se pudo comprobar el acceso a la configuración de Meta en DEV. Vuelve a intentarlo cuando el servicio esté disponible."),
  };

  function renderReadiness(state) {
    const statuses = {
      "client-id": state.client_id_present,
      secret: state.client_secret_present,
      facebook: state.facebook_ready,
      instagram: state.instagram_page_ready,
    };
    for (const [key, ready] of Object.entries(statuses)) {
      panel.querySelector(`[data-setup-status="${key}"]`).textContent = ready ? t("Ready", "Listo") : t("Not ready", "No listo");
    }
  }

  async function loadOperatorSetup() {
    try {
      let response = await request(endpoint);
      if (response.status === 401) {
        const refreshed = await request("/auth/session/refresh", { method: "POST" });
        if (refreshed.ok) response = await request(endpoint);
      }
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const code = response.status === 401 ? "session"
          : response.status === 404 ? "setup_not_available" : data.detail?.code;
        accessStatus.textContent = (Object.hasOwn(accessMessages, code) ? accessMessages[code] : accessMessages.unavailable)();
        signIn.hidden = code !== "session";
        return;
      }
      renderReadiness(await response.json());
      accessStatus.hidden = true;
      panel.hidden = false;
    } catch {
      accessStatus.textContent = accessMessages.unavailable();
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (panel.hidden || submit.disabled) return;
    const secret = form.elements.client_secret;
    const payload = {
      client_id: form.elements.client_id.value,
      client_secret: secret.value,
      fb_config_id: form.elements.fb_config_id.value,
      ig_page_config_id: form.elements.ig_page_config_id.value,
      fb_redirect_uri: redirect,
      ig_redirect_uri: redirect,
    };
    secret.value = "";
    submit.disabled = true;
    saveStatus.textContent = t("Saving securely…", "Guardando de forma segura…");
    try {
      const response = await request(endpoint, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      if (!response.ok) throw Error();
      renderReadiness(await response.json());
      saveStatus.textContent = t("Settings saved. Only readiness is displayed.", "Configuración guardada. Solo se muestra el estado.");
      form.reset();
    } catch {
      saveStatus.textContent = t("Save failed. Check the IDs and exact DEV redirect, then try again.", "No se pudo guardar. Revisa los ID y la URL de retorno DEV exacta e inténtalo de nuevo.");
    } finally {
      secret.value = "";
      submit.disabled = false;
    }
  });
  loadOperatorSetup();
})();
