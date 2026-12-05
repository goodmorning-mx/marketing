(() => {
  const isSpanish = () => document.documentElement.lang === "es";
  const t = (en, es) => isSpanish() ? es : en;
  const request = (path, options) => window.GMAuth.request(path, options);
  const platformNames = { facebook: "Facebook", instagram: "Instagram" };
  const stateNames = {
    scheduled: ["Scheduled", "Programada"], publishing: ["Publishing", "Publicando"],
    published: ["Published", "Publicada"], failed: ["Failed", "Fallida"],
    awaiting_confirmation: ["Awaiting confirmation", "Pendiente de confirmación"],
    cancelled: ["Cancelled", "Cancelada"],
  };
  const errorNames = {
    approval_revoked: ["Approval changed.", "La aprobación cambió."],
    destination_disconnected: ["Destination disconnected.", "Se desconectó el destino."],
    reconnect_required: ["Reconnect in Channels.", "Vuelve a conectar en Canales."],
    throttled: ["Provider rate limit.", "Límite del proveedor."],
    quota_preflight_retry: ["Provider quota check is unavailable or at its limit.", "La cuota del proveedor no está disponible o alcanzó su límite."],
    media_unavailable: ["Approved media unavailable.", "El archivo aprobado no está disponible."],
    provider_rejected: ["Provider rejected the post.", "El proveedor rechazó la publicación."],
    published_id_unavailable: ["Meta reported publication. The post ID is pending.", "Meta indicó que se publicó. El ID sigue pendiente."],
    ambiguous_publish: ["The provider outcome is unknown.", "Se desconoce el resultado del proveedor."],
    dispatch_interrupted: ["An interrupted attempt needs confirmation.", "El intento interrumpido requiere confirmación."],
  };

  function node(tag, text, className) {
    const result = document.createElement(tag);
    if (text) result.textContent = text;
    if (className) result.className = className;
    return result;
  }

  const pendingLoads = new Map();
  function load(id) {
    const key = String(id || "");
    if (!pendingLoads.has(key)) {
      const response = request("/workspace/deliveries" + (id ? "?campaign_id=" + encodeURIComponent(id) : ""))
        .then((result) => {
          if (!result.ok) throw Error("delivery load");
          return result.json();
        }).finally(() => pendingLoads.delete(key));
      pendingLoads.set(key, response);
    }
    return pendingLoads.get(key);
  }

  function deliveryTime(delivery) {
    const time = delivery.published_at || delivery.scheduled_at;
    const zone = delivery.display_timezone;
    return new Intl.DateTimeFormat(isSpanish() ? "es-MX" : "en-US", {
      dateStyle: "medium", timeStyle: "short", timeZone: zone,
    }).format(new Date(time)) + " (" + zone + ")";
  }

  function rows(deliveries, refresh, mayCancel = false, showTitle = true) {
    const output = node("ul", "", "delivery-list");
    for (const delivery of deliveries) {
      const state = stateNames[delivery.status];
      const row = node("li");
      const platform = platformNames[delivery.platform] || delivery.platform;
      row.append(node("strong", showTitle && delivery.content_title ? delivery.content_title + " · " + platform : platform));
      row.append(node("span", " · " + (state ? t(...state) : delivery.status) + " · " + deliveryTime(delivery)));
      const error = errorNames[delivery.error_code];
      if (error) row.append(node("small", t(...error)));
      if (delivery.permalink && delivery.status === "published") {
        const url = new URL(delivery.permalink);
        if (url.protocol === "https:") {
          const link = node("a", t("View post", "Ver publicación"), "subtle-link");
          link.href = url.href;
          link.rel = "noopener noreferrer";
          link.target = "_blank";
          row.append(link);
        }
      }
      if (mayCancel && delivery.cancellable) {
        const cancel = node("button", t("Cancel", "Cancelar"), "secondary-link");
        cancel.type = "button";
        const feedback = node("small");
        feedback.setAttribute("role", "status");
        cancel.addEventListener("click", async () => {
          cancel.disabled = true;
          try {
            const result = await request("/workspace/deliveries/" + delivery.id, { method: "DELETE" });
            if (!result.ok) throw Error("cancel");
            await refresh();
          } catch {
            feedback.textContent = t("Delivery could not be cancelled. Refresh to check its status.",
                                     "No se pudo cancelar. Actualiza para verificar el estado.");
            cancel.disabled = false;
          }
        });
        row.append(cancel, feedback);
      }
      output.append(row);
    }
    return output;
  }

  function manualTime(value, zone) {
    if (zone === "UTC") return new Date(value + "Z");
    const time = new Date(value);
    if (Number.isNaN(time.getTime())) return time;
    const pad = (number) => String(number).padStart(2, "0");
    const local = (date) => [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-") +
      "T" + [pad(date.getHours()), pad(date.getMinutes())].join(":");
    if (local(time) !== value) return new Date(NaN);
    const day = 24 * 60 * 60 * 1000;
    const offsets = [-day, day].map((delta) => new Date(time.getTime() + delta).getTimezoneOffset() - time.getTimezoneOffset());
    if (offsets.some((delta) => delta && local(new Date(time.getTime() + delta * 60000)) === value)) return new Date(NaN);
    return time;
  }

  function mount(item, options) {
    const host = node("section", "", "campaign-delivery");
    const status = node("div");
    const label = node("h4", t("Delivery status", "Estado de publicación"));
    const refresh = node("button", t("Refresh status", "Actualizar estado"), "secondary-link");
    refresh.type = "button";
    const formHost = node("div");
    let formAvailable = false;
    async function reload() {
      refresh.disabled = true;
      try {
        const result = await load(options.campaignId);
        if (!host.isConnected) return;
        const deliveries = result.deliveries.filter((delivery) => delivery.content_id === item.id);
        status.replaceChildren(deliveries.length ? rows(deliveries, reload, options.editable, false) :
          node("p", t("No deliveries scheduled.", "No hay publicaciones programadas.")));
        if (item.status === "approved" && options.editable && !formAvailable) {
          if (result.ready) {
            formHost.replaceChildren(scheduleForm(item, options, reload, deliveries));
            formAvailable = true;
          } else {
            formHost.replaceChildren(node("p", t("Publishing is unavailable in this environment.", "La publicación no está disponible en este entorno.")));
          }
        }
      } catch {
        status.textContent = t("Delivery status is unavailable.", "El estado de publicación no está disponible.");
      } finally {
        refresh.disabled = false;
      }
    }
    refresh.addEventListener("click", reload);
    host.append(label, status, refresh, formHost);
    reload();
    return host;
  }

  function scheduleForm(item, options, refresh, deliveries) {
    const form = node("form", "", "delivery-form");
    const field = (caption, input) => {
      const label = node("label", caption, "field");
      label.append(input);
      return label;
    };
    const destinations = node("fieldset");
    destinations.append(node("legend", t("Destinations", "Destinos")));
    const eligible = item.platforms.filter((platform) => {
      return platformNames[platform] && !deliveries.some((delivery) =>
        delivery.platform === platform && delivery.content_revision === item.revision &&
        !["failed", "cancelled"].includes(delivery.status));
    });
    if (!eligible.length) return form;
    const inputs = eligible.map((platform) => {
      const box = node("input");
      box.type = "checkbox";
      box.value = platform;
      box.checked = true;
      const label = node("label");
      label.append(box, document.createTextNode(" " + platformNames[platform]));
      destinations.append(label);
      return box;
    });
    const when = node("select");
    when.append(new Option(t("Publish now", "Publicar ahora"), "now"));
    when.append(new Option(t("Schedule", "Programar"), "later"));
    const time = node("input");
    time.type = "datetime-local";
    const timeLabel = field(t("Delivery date and time", "Fecha y hora de publicación"), time);
    timeLabel.hidden = true;
    const zone = node("select");
    const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    zone.append(new Option(browserZone, browserZone));
    if (browserZone !== "UTC") zone.append(new Option("UTC", "UTC"));
    when.addEventListener("change", () => { timeLabel.hidden = when.value !== "later"; time.required = when.value === "later"; });
    const feedback = node("p");
    feedback.setAttribute("role", "status");
    const button = node("button", t("Confirm delivery", "Confirmar publicación"), "primary-link");
    const channels = node("a", t("Manage connections", "Administrar conexiones"), "subtle-link");
    channels.href = "/workspace/channels/";
    let previous, key;
    form.append(destinations, field(t("When", "Cuándo"), when), field(t("Time zone", "Zona horaria"), zone),
                timeLabel, button, channels, feedback);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (item.dirty || item.file || item.saving || item.status !== "approved") {
        feedback.textContent = t("Save and approve changes first.", "Guarda y aprueba los cambios primero.");
        return;
      }
      const platforms = inputs.filter((box) => box.checked).map((box) => box.value);
      if (!platforms.length) {
        feedback.textContent = t("Choose a destination.", "Elige un destino.");
        return;
      }
      const instant = when.value === "later" ? manualTime(time.value, zone.value) : null;
      if (instant && (!Number.isFinite(instant.getTime()) || instant <= Date.now())) {
        feedback.textContent = t("Choose an unambiguous future time or switch to UTC.",
                                 "Elige una hora futura sin ambigüedad o cambia a UTC.");
        return;
      }
      const body = JSON.stringify({
        platforms, display_timezone: zone.value, scheduled_at: instant ? instant.toISOString() : null,
      });
      if (body !== previous) { previous = body; key = crypto.randomUUID(); }
      button.disabled = true;
      try {
        const result = await request("/workspace/content/" + item.id + "/deliveries", {
          method: "POST", body, headers: { "If-Match": item.etag, "Idempotency-Key": key },
        });
        if (!result.ok) {
          const data = await result.json();
          feedback.textContent = typeof data.detail === "string" ? data.detail :
            t("Delivery could not be scheduled.", "No se pudo programar.");
          button.disabled = false;
          return;
        }
        feedback.textContent = t("Delivery queued.", "Publicación en cola.");
        for (const input of inputs) if (input.checked) { input.checked = false; input.disabled = true; }
        await refresh();
      } catch {
        feedback.textContent = t("No confirmation received. Retry to check the same request.",
                                 "No se recibió confirmación. Reintenta la misma solicitud.");
      }
      button.disabled = inputs.every((input) => input.disabled);
    });
    return form;
  }

  window.GMDelivery = { load, rows, mount };
})();
