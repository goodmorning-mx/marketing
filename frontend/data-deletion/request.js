(() => {
  const api = window.GM_API_URL || `https://api.${location.host}`;
  const copy = {
    en: { signedOut: "Sign in as the workspace owner and try again.", invalid: "We could not verify workspace ownership. Check your password.", duplicate: "A request for these data is already pending. Use the original receipt.", sent: "Request received. Save the receipt below before leaving.", missing: "No request matches that receipt.", pending: "Your request is awaiting review.", withdrawn: "This request was withdrawn.", ownership_changed: "Workspace ownership changed. Sign in as the current owner to make a new request.", shared_workspace: "This account has shared workspace access. Ask your privacy contact for a manual review.", completed: "Primary data deletion is complete.", error: "Could not check or submit your request. Try again." },
    es: { signedOut: "Inicia sesión como propietario del espacio e inténtalo de nuevo.", invalid: "No pudimos verificar que eres propietario del espacio. Revisa tu contraseña.", duplicate: "Ya hay una solicitud pendiente para estos datos. Usa el comprobante original.", sent: "Recibimos tu solicitud. Guarda el comprobante antes de salir.", missing: "No encontramos una solicitud con ese comprobante.", pending: "Tu solicitud está pendiente de revisión.", withdrawn: "Esta solicitud se retiró.", ownership_changed: "Cambió el propietario del espacio. Inicia sesión como propietario actual para hacer otra solicitud.", shared_workspace: "Esta cuenta tiene acceso a espacios compartidos. Pide una revisión manual a tu contacto de privacidad.", completed: "Se completó la eliminación de los datos principales.", error: "No pudimos consultar o enviar tu solicitud. Inténtalo de nuevo." }
  };
  const request = document.querySelector("#deletion-request");
  const status = document.querySelector("#deletion-status");
  const receipt = document.querySelector("#deletion-receipt");
  const messages = new Map();
  function message(form, key) {
    messages.set(form, key);
    form.querySelector('[role="status"]').textContent = copy[document.documentElement.lang === "es" ? "es" : "en"][key] || "";
  }
  document.addEventListener("goodmarketing:language-change", () => {
    for (const [form, key] of messages) message(form, key);
  });

  function bind(form, path, errors, success) {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector("button");
      button.disabled = true;
      message(form, "");
      const body = JSON.stringify(Object.fromEntries(new FormData(form)));
      if (form === request) form.elements.password.value = "";
      try {
        const response = await fetch(api + "/auth/data-deletion/" + path, {
          method: "POST", credentials: form === request ? "include" : "omit",
          headers: {"Content-Type": "application/json"}, body
        });
        if (!response.ok) return message(form, errors[response.status] || "error");
        success(await response.json());
      } catch {
        message(form, "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  bind(request, "request", {401: "signedOut", 403: "invalid", 409: "duplicate"}, (result) => {
    receipt.querySelector("input").value = result.receipt;
    receipt.hidden = false;
    message(request, "sent");
  });
  bind(status, "status", {404: "missing"}, (result) => {
    message(status, result.status === "declined" ? result.disposition : result.status);
  });
})();
