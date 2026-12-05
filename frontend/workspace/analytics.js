(() => {
  const panel = document.querySelector(".analytics-panel");
  if (!panel) return;

  const state = { platform: "facebook", view: "account", period: "7d", before: null, stack: [], payload: null, loading: false, requestSeq: 0, renderedKey: null };
  const $ = (selector) => panel.querySelector(selector);
  const lang = () => document.documentElement.lang === "es" ? "es" : "en";
  const locale = () => lang() === "es" ? "es-MX" : "en-US";
  const copy = {
    en: {
      loading: "Loading platform analytics…", failed: "Analytics could not be loaded. Check your connection and try again.", unsupported_period: "This platform does not provide an accurate report for this range.",
      disconnected: "Connect this platform to view analytics.", disabled: "Analytics collection is not enabled for this workspace.",
      collecting: "Collection is in progress. Try refreshing shortly.", ready: "Provider reported data", unavailable: "No analytics are currently available.",
      failedState: "The latest analytics request failed.", permission_required: "This connection needs analytics permission. Review permissions or reconnect the account.",
      reconnect_required: "Reconnect this account to resume analytics.", stale: "Showing the last available data; it may be out of date.",
      reason_threshold: "The provider requires a minimum audience before showing this metric.", reason_retention: "This content is outside the provider’s analytics retention period.",
      reason_provider_empty: "The provider has not returned values for this content yet.", reason_throttled: "The provider is rate limiting requests. Try again later.",
      account: "Account", content: "Published content", noData: "No data", period: "Reporting window", coverage: "Coverage",
      refreshed: "Last successful refresh", attempt: "Last attempt", source: "Data source", paid: "Paid and organic activity may be included.", organic: "Organic activity only.",
      mediaViews: "Media views", uniqueViewers: "Unique media viewers", reach: "Reach", interactions: "Interactions", reactions: "Reactions",
      facebook_media: "Media displayed or played, including repeats.", facebook_unique: "Distinct viewers; estimated by Meta.",
      post_media: "Post displays or plays; paid distribution may be included.", post_unique: "Distinct viewers of this post; estimated by Meta.",
      ig_reach: "Unique accounts reached; estimated and may include ads.", ig_interactions: "Interactions across account content; boosted content may be included.",
      ig_views: "Times this media was played or displayed; repeats included.", ig_media_reach: "Unique accounts that saw this media; estimated.",
      ig_media_interactions: "Likes, saves, comments and shares, net of applicable removals.",
      contentTitle: "Published revision", published: "Published", staleBadge: "Stale data", more: "Older posts", noPosts: "No published posts with analytics found.",
      unknown: "Metric", unavailableValue: "Unavailable", pageError: "Could not load this page of content. Try again.", noHistory: "A trend appears after at least two distinct provider report times.", fbReactions: "Sum of the reaction types reported for this post."
      , day1: "1 day", days7: "7 days", days28: "28 days", days30: "30 days", days365: "365 days", lifetime: "All time", paidCoverage: "Paid and organic", organicCoverage: "Organic"
    },
    es: {
      loading: "Cargando analíticas de la plataforma…", failed: "No se pudieron cargar las analíticas. Revisa tu conexión e inténtalo de nuevo.", unsupported_period: "Esta plataforma no ofrece un informe preciso para este periodo.",
      disconnected: "Conecta esta plataforma para ver sus analíticas.", disabled: "La recopilación de analíticas no está habilitada para este espacio.",
      collecting: "La recopilación está en curso. Vuelve a actualizar pronto.", ready: "Datos reportados por la plataforma", unavailable: "No hay analíticas disponibles por ahora.",
      failedState: "Falló la última solicitud de analíticas.", permission_required: "Esta conexión necesita permiso de analíticas. Revisa los permisos o vuelve a conectar la cuenta.",
      reconnect_required: "Vuelve a conectar esta cuenta para reanudar las analíticas.", stale: "Se muestran los últimos datos disponibles; podrían estar desactualizados.",
      reason_threshold: "La plataforma requiere una audiencia mínima para mostrar esta métrica.", reason_retention: "Este contenido superó el periodo de conservación de analíticas de la plataforma.",
      reason_provider_empty: "La plataforma aún no ha devuelto valores para este contenido.", reason_throttled: "La plataforma está limitando las solicitudes. Inténtalo más tarde.",
      account: "Cuenta", content: "Contenido publicado", noData: "Sin datos", period: "Periodo del informe", coverage: "Cobertura",
      refreshed: "Última actualización correcta", attempt: "Último intento", source: "Fuente de datos", paid: "Puede incluir actividad orgánica y pagada.", organic: "Solo actividad orgánica.",
      mediaViews: "Visualizaciones de contenido", uniqueViewers: "Espectadores únicos", reach: "Alcance", interactions: "Interacciones", reactions: "Reacciones",
      facebook_media: "Veces que se mostró o reprodujo el contenido, incluidas repeticiones.", facebook_unique: "Espectadores distintos; estimado por Meta.",
      post_media: "Veces que se mostró o reprodujo la publicación; puede incluir distribución pagada.", post_unique: "Espectadores distintos de esta publicación; estimado por Meta.",
      ig_reach: "Cuentas únicas alcanzadas; estimado y puede incluir anuncios.", ig_interactions: "Interacciones en el contenido de la cuenta; puede incluir contenido promocionado.",
      ig_views: "Veces que se reprodujo o mostró este contenido; incluye repeticiones.", ig_media_reach: "Cuentas únicas que vieron este contenido; estimado.",
      ig_media_interactions: "Me gusta, guardados, comentarios y compartidos, menos las eliminaciones aplicables.",
      contentTitle: "Revisión publicada", published: "Publicada", staleBadge: "Datos desactualizados", more: "Publicaciones anteriores", noPosts: "No se encontraron publicaciones con analíticas.",
      unknown: "Métrica", unavailableValue: "No disponible", pageError: "No se pudo cargar esta página de contenido. Inténtalo de nuevo.", noHistory: "La tendencia aparece cuando hay al menos dos fechas distintas reportadas por la plataforma.", fbReactions: "Suma de los tipos de reacción reportados para esta publicación."
      , day1: "1 día", days7: "7 días", days28: "28 días", days30: "30 días", days365: "365 días", lifetime: "Todo el tiempo", paidCoverage: "Orgánico y pagado", organicCoverage: "Orgánico"
    }
  };
  const labels = {
    page_media_view: ["mediaViews", "facebook_media"], page_total_media_view_unique: ["uniqueViewers", "facebook_unique"],
    post_media_view: ["mediaViews", "post_media"], post_total_media_view_unique: ["uniqueViewers", "post_unique"],
    post_reactions_by_type_total: ["reactions", "fbReactions"], reach: ["reach", "ig_reach"],
    total_interactions: ["interactions", "ig_interactions"], views: ["mediaViews", "ig_views"]
  };
  const sourceNames = {
    facebook: { account: ["Facebook Page Insights", "Estadísticas de páginas de Facebook"], content: ["Facebook post Insights", "Estadísticas de publicaciones de Facebook"] },
    instagram: { account: ["Instagram Account Insights", "Estadísticas de cuentas de Instagram"], content: ["Instagram Media Insights", "Estadísticas de contenido de Instagram"] }
  };
  const text = (key) => copy[lang()][key] || "";
  const formattedValue = (value) => Number.isInteger(value) && value >= 0 ? new Intl.NumberFormat(locale()).format(value) : text("noData");
  const date = (value) => {
    if (!value) return "";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "" : new Intl.DateTimeFormat(locale(), { dateStyle: "medium", timeStyle: "short" }).format(parsed);
  };
  const element = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const metricTitle = (name) => text(labels[name]?.[0] || "unknown");
  const metricDescription = (name, view) => {
    if (view === "content" && name === "reach") return text("ig_media_reach");
    if (view === "content" && name === "total_interactions") return text("ig_media_interactions");
    return text(labels[name]?.[1] || "noData");
  };

  function renderMetrics(container, names, metrics, view = "account") {
    container.replaceChildren();
    for (const name of names) {
      const item = element("div", "analytics-metric");
      item.append(element("span", "", metricTitle(name)), element("strong", "", formattedValue(metrics?.[name])), element("small", "", metricDescription(name, view)));
      container.append(item);
    }
  }

  function renderChart(host, history, names) {
    host.replaceChildren();
    const points = (history || []).map((entry) => ({ at: entry.at, time: new Date(entry.at).getTime(), metrics: entry.metrics || {} }))
      .filter((entry) => Number.isFinite(entry.time)).sort((a, b) => a.time - b.time);
    const distinct = points.filter((point, index) => !index || point.time !== points[index - 1].time);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 420 110"); svg.setAttribute("role", "img"); svg.setAttribute("preserveAspectRatio", "none");
    const desc = document.createElementNS("http://www.w3.org/2000/svg", "title");
    desc.textContent = distinct.length
      ? names.map((name) => metricTitle(name)).join("; ") + " · " + distinct.map((point) => date(point.at)).join(", ")
      : text("noHistory"); svg.append(desc);
    const grid = document.createElementNS(svg.namespaceURI, "path"); grid.setAttribute("d", "M0 12H420 M0 55H420 M0 98H420"); grid.setAttribute("class", "analytics-grid"); svg.append(grid);
    const labelsRow = element("div", "analytics-history-labels");
    labelsRow.append(element("span", "", distinct.length ? date(distinct[0].at) : "—"), element("span", "", distinct.length ? date(distinct[distinct.length - 1].at) : "—"));
    host.append(svg);
    if (distinct.length < 2) { host.append(labelsRow, element("p", "analytics-empty", text("noHistory"))); return; }
    const colors = ["#8aa4ff", "#e98cc6", "#70d8b5"];
    const sharedMax = Math.max(1, ...distinct.flatMap((point) => names.map((name) => point.metrics[name]).filter((value) => Number.isFinite(value) && value >= 0)));
    names.forEach((name, metricIndex) => {
      const vals = distinct.map((point) => point.metrics[name]).filter((value) => Number.isFinite(value) && value >= 0);
      if (vals.length < 2) return;
      let path = "", segment = 0;
      distinct.forEach((point, index) => {
        const value = point.metrics[name];
        if (!Number.isFinite(value) || value < 0) { segment = 0; return; }
        const x = distinct.length === 1 ? 210 : index * 420 / (distinct.length - 1);
        const y = 98 - (value / sharedMax) * 82;
        path += `${segment ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)} `; segment = 1;
      });
      const line = document.createElementNS(svg.namespaceURI, "path");
      line.setAttribute("d", path.trim()); line.setAttribute("class", "analytics-line"); line.setAttribute("stroke", colors[metricIndex % colors.length]); line.setAttribute("aria-hidden", "true"); svg.append(line);
    });
    host.append(labelsRow);
    const list = element("ul", "analytics-history-text");
    distinct.forEach((point) => {
      const row = element("li", "", `${date(point.at)}: `);
      row.append(document.createTextNode(names.map((name) => `${metricTitle(name)}: ${formattedValue(point.metrics[name])}`).join(" · ")));
      list.append(row);
    });
    host.append(list);
  }

  function statusMessage(result, envelope) {
    const status = result?.status || envelope?.state || "unavailable";
    let message = text(status) || text("unavailable");
    if (status === "ready") message = text("ready");
    if (status === "failed") message = text("failedState");
    if (status === "unavailable" && result?.reason) message = text(`reason_${result.reason}`) || text("unavailable");
    if (result?.reason && ["threshold", "retention", "provider_empty", "throttled"].includes(result.reason)) message = text(`reason_${result.reason}`);
    if (result?.stale) message += ` ${text("stale")}`;
    return message;
  }

  function localizedCoverage(coverage) {
    if (!coverage) return text("unavailableValue");
    const kind = coverage.endsWith("paid_and_organic") ? text("paidCoverage") : coverage.endsWith("organic") ? text("organicCoverage") : "";
    const prefix = coverage.split(";")[0];
    const stateLabel = { reported: lang() === "es" ? "Reportado" : "Reported", delayed_or_unavailable: lang() === "es" ? "Con demora o no disponible" : "Delayed or unavailable", unavailable: text("unavailableValue"), lifetime: text("lifetime") }[prefix] || prefix;
    return [stateLabel, kind].filter(Boolean).join(" · ");
  }

  function renderStatus(result, envelope) {
    const stateName = result?.status || envelope?.state;
    $("[data-analytics-state]").textContent = statusMessage(result, envelope);
    $("[data-analytics-connections]").hidden = !["disconnected", "permission_required", "reconnect_required"].includes(stateName);
  }

  function renderAccount(payload) {
    const result = payload.account || {};
    const names = payload.metric_names || [];
    $("[data-analytics-account]").hidden = false;
    $("[data-analytics-content]").hidden = true;
    $("[data-account-period-controls]").hidden = false;
    $("[data-analytics-destination]").textContent = payload.destination_name || "";
    renderStatus(result, payload);
    renderMetrics($("[data-analytics-metrics]"), names, result.metrics || {});
    const start = date(result.period_start), end = date(result.period_end);
    $("[data-analytics-window]").textContent = start && end ? `${text("period")}: ${start} – ${end}` : `${text("period")}: ${text(({ "1d": "day1", "7d": "days7", "28d": "days28", "30d": "days30", "365d": "days365", lifetime: "lifetime" })[payload.period] || "days7")}`;
    renderChart($("[data-analytics-history]"), result.history, names);
    const summary = names.map((name) => `${metricTitle(name)}: ${formattedValue(result.metrics?.[name])}`).join(". ");
    $("[data-analytics-summary]").textContent = `${summary}. ${text("coverage")}: ${localizedCoverage(result.coverage)}.`;
    const source = sourceNames[payload.platform].account[lang() === "es" ? 1 : 0];
    const coverage = result.coverage?.endsWith("paid_and_organic") ? text("paid") : result.coverage?.endsWith("organic") ? text("organic") : "";
    const refresh = result.collected_at ? `${text("refreshed")}: ${date(result.collected_at)}` : "";
    const attempt = result.last_attempt_at ? `${text("attempt")}: ${date(result.last_attempt_at)}` : "";
    $("[data-analytics-meta]").textContent = [text("source") + ": " + source, text("coverage") + ": " + localizedCoverage(result.coverage), coverage, refresh, attempt].filter(Boolean).join(" · ");
  }

  function safePermalink(value, platform) {
    try {
      const url = new URL(value);
      const domains = platform === "facebook" ? ["facebook.com"] : ["instagram.com"];
      return url.protocol === "https:" && domains.some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`)) ? url.href : null;
    } catch { return null; }
  }

  function renderContent(payload) {
    const host = $("[data-analytics-content-list]");
    host.replaceChildren();
    $("[data-analytics-account]").hidden = true;
    $("[data-analytics-content]").hidden = false;
    $("[data-account-period-controls]").hidden = true;
    $("[data-analytics-destination]").textContent = payload.destination_name || "";
    const posts = Array.isArray(payload.content) ? payload.content : [];
    renderStatus(null, payload);
    if (!posts.length) host.append(element("p", "analytics-empty", text("noPosts")));
    for (const post of posts) {
      const card = element("article", "analytics-post");
      const heading = element("div", "analytics-post-heading");
      const title = post.title || `${text("contentTitle")} ${post.content_revision ?? ""}`.trim();
      const titleNode = element("h3", "", title);
      const href = safePermalink(post.permalink, payload.platform);
      if (href) { const link = element("a", "analytics-post-link", title); link.href = href; link.target = "_blank"; link.rel = "noopener noreferrer"; heading.append(link); }
      else heading.append(titleNode);
      heading.append(element("small", "", `${text("contentTitle")} ${post.content_revision ?? ""} · ${text("published")}: ${date(post.published_at)}`));
      card.append(heading);
      const analytics = post.analytics || {};
      const statusLine = element("p", "analytics-post-status", statusMessage(analytics, payload)); card.append(statusLine);
      renderMetrics(card.appendChild(element("div", "analytics-metrics")), payload.metric_names || [], analytics.metrics || {}, "content");
      const note = [`${text("period")}: ${text("lifetime")}`, analytics.coverage ? `${text("coverage")}: ${localizedCoverage(analytics.coverage)}` : "", analytics.collected_at ? `${text("refreshed")}: ${date(analytics.collected_at)}` : ""].filter(Boolean).join(" · ");
      card.append(element("p", "analytics-meta", [sourceNames[payload.platform].content[lang() === "es" ? 1 : 0], note].filter(Boolean).join(" · ")));
      host.append(card);
    }
    const older = $("[data-analytics-older]");
    older.disabled = !payload.next_before;
    older.textContent = text("more");
    const pagination = $(".analytics-pagination");
    pagination.dataset.nextBefore = payload.next_before || "";
    const newer = $("[data-analytics-newer]");
    newer.hidden = state.stack.length === 0;
    newer.disabled = state.stack.length === 0;
  }

  async function load() {
    if (!window.GMAuth?.request) return;
    const selection = { platform: state.platform, view: state.view, period: state.period, before: state.before };
    const key = `${selection.platform}:${selection.view}:${selection.period}:${selection.before || ""}`;
    const seq = ++state.requestSeq;
    state.loading = true;
    $("[data-analytics-refresh]").disabled = true;
    $("[data-analytics-state]").textContent = text("loading");
    $("[data-analytics-connections]").hidden = true;
    $("[data-analytics-account]").hidden = selection.view !== "account";
    $("[data-analytics-content]").hidden = selection.view !== "content";
    $("[data-account-period-controls]").hidden = selection.view !== "account";
    if (state.renderedKey !== key) {
      $("[data-analytics-older]").disabled = true;
      $("[data-analytics-newer]").disabled = true;
      $(".analytics-pagination").dataset.nextBefore = "";
      $("[data-analytics-metrics]").replaceChildren();
      $("[data-analytics-history]").replaceChildren();
      $("[data-analytics-summary]").textContent = "";
      $("[data-analytics-window]").textContent = "";
      $("[data-analytics-meta]").textContent = "";
      $("[data-analytics-content-list]").replaceChildren();
      $("[data-analytics-destination]").textContent = "";
      if (selection.view === "account") renderChart($("[data-analytics-history]"), [], []);
    }
    try {
      const query = new URLSearchParams({ platform: selection.platform, view: selection.view, period: selection.period });
      if (selection.before) query.set("before", selection.before);
      const response = await window.GMAuth.request(`/workspace/analytics?${query}`);
      if (!response.ok) throw new Error("analytics request failed");
      const payload = await response.json();
      if (seq !== state.requestSeq) return;
      state.payload = payload;
      state.renderedKey = key;
      if (selection.view === "account") renderAccount(payload); else renderContent(payload);
    } catch {
      if (seq !== state.requestSeq) return;
      $("[data-analytics-state]").textContent = text("failed") + (state.renderedKey === key ? ` ${text("stale")}` : "");
      if (state.renderedKey !== key && selection.view === "content") $("[data-analytics-content-list]").replaceChildren(element("p", "analytics-empty", text("pageError")));
    } finally {
      if (seq === state.requestSeq) {
        state.loading = false;
        $("[data-analytics-refresh]").disabled = false;
      }
    }
  }

  panel.querySelectorAll("[data-analytics-platform]").forEach((button) => button.addEventListener("click", () => {
    state.platform = button.dataset.analyticsPlatform; state.before = null; state.stack = [];
    panel.querySelectorAll("[data-analytics-platform]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    load();
  }));
  panel.querySelectorAll("[data-analytics-view]").forEach((button) => button.addEventListener("click", () => {
    state.view = button.dataset.analyticsView; state.before = null; state.stack = [];
    panel.querySelectorAll("[data-analytics-view]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    load();
  }));
  panel.querySelectorAll("[data-analytics-period]").forEach((button) => button.addEventListener("click", () => {
    state.period = button.dataset.analyticsPeriod;
    panel.querySelectorAll("[data-analytics-period]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    load();
  }));
  $("[data-analytics-refresh]").addEventListener("click", load);
  $("[data-analytics-older]").addEventListener("click", () => {
    if (state.loading) return;
    const next = $(".analytics-pagination").dataset.nextBefore;
    if (next) { state.stack.push(state.before); state.before = next; load(); }
  });
  $("[data-analytics-newer]").addEventListener("click", () => {
    if (state.loading) return;
    if (state.stack.length) { state.before = state.stack.pop() || null; load(); }
  });
  document.addEventListener("goodmarketing:language-change", () => {
    panel.querySelectorAll("[data-analytics-platform]").forEach((item) => item.setAttribute("aria-pressed", String(item.dataset.analyticsPlatform === state.platform)));
    const key = `${state.platform}:${state.view}:${state.period}:${state.before || ""}`;
    if (state.payload && state.renderedKey === key) state.view === "account" ? renderAccount(state.payload) : renderContent(state.payload);
  });
  renderChart($("[data-analytics-history]"), [], []);
  document.addEventListener("goodmarketing:account-ready", load);
  if (window.GMAuth?.identity) load();
})();
