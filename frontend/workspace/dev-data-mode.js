(() => {
  const KEY = "goodmarketing:dev-data-mode";
  const validModes = new Set(["real", "demo", "empty"]);

  function isDevelopmentHost(hostname) {
    return hostname === "dev.marketing.goodmorning.mx" || ["localhost", "127.0.0.1"].includes(hostname);
  }

  function offerings() {
    return [
      { id: "00000000-0000-4000-8000-000000000001", kind: "product", name: "Demo product" },
      { id: "00000000-0000-4000-8000-000000000002", kind: "service", name: "Demo service" },
      { id: "00000000-0000-4000-8000-000000000003", name: "Legacy incomplete offering" },
      { id: "00000000-0000-4000-8000-000000000004", kind: "product", name: "   " }
    ];
  }
  function campaigns() {
    return [{ id: 999999999, name: "Demo campaign plan", status: "draft", objective: "Illustrative workspace content", archived_at: null, start_date: null, end_date: null, duration_days: null, posting_frequency: null, platforms: [], is_dev_demo: true }];
  }
  function analytics(path, empty) {
    const url = new URL(path, "http://localhost");
    const platform = url.searchParams.get("platform") || "facebook";
    const view = url.searchParams.get("view") || "account";
    const period = view === "account" ? (url.searchParams.get("period") || "7d") : "lifetime";
    const metricNames = {
      facebook: { account: ["page_media_view", "page_total_media_view_unique"], content: ["post_media_view", "post_total_media_view_unique", "post_reactions_by_type_total"] },
      instagram: { account: ["reach", "total_interactions"], content: ["views", "reach", "total_interactions"] }
    }[platform] || { account: [], content: [] };
    const envelope = { platform, view, period, destination_name: empty ? null : `Demo ${platform === "instagram" ? "Instagram" : "Facebook"} account`, metric_names: metricNames[view] || [] };
    if (view === "account") {
      const metrics = empty ? {} : Object.fromEntries(envelope.metric_names.map((name, index) => [name, [2480, 730][index] || 24]));
      const account = empty ? null : { status: "ready", reason: "", stale: false, metrics, history: [
        { at: "2026-11-24T12:00:00Z", metrics: Object.fromEntries(envelope.metric_names.map((name, index) => [name, [1960, 590][index] || 18])) },
        { at: "2026-12-01T12:00:00Z", metrics }
      ], collected_at: "2026-12-01T12:00:00Z", period_start: "2026-11-24T00:00:00Z", period_end: "2026-12-01T00:00:00Z", coverage: "reported;organic", last_attempt_at: "2026-12-01T12:00:00Z" };
      return { ...envelope, state: empty ? "unavailable" : "ready", account, content: [], next_before: null };
    }
    const content = empty ? [] : [{ id: 999999999, remote_post_id: "demo-post-1", title: "Demo published post", published_at: "2026-11-29T12:00:00Z", permalink: null, content_revision: 1, analytics: { status: "ready", reason: "", stale: false, metrics: Object.fromEntries(envelope.metric_names.map((name, index) => [name, [1280, 460, 86][index] || 32])), coverage: "reported;organic", collected_at: "2026-12-01T12:00:00Z" } }];
    return { ...envelope, state: empty ? "unavailable" : "ready", account: null, content, next_before: null };
  }
  function payloadFor(modeValue, path) {
    if (modeValue === "real") return null;
    const normalized = new URL(path, "http://localhost").pathname;
    const empty = modeValue === "empty";
    if (normalized === "/workspace/offerings") return { offerings: empty ? [] : offerings() };
    if (normalized === "/workspace/campaigns") return { campaigns: empty ? [] : campaigns() };
    if (normalized === "/workspace/analytics") return analytics(path, empty);
    return null;
  }
  function response(payload) {
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => payload };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { offerings, campaigns, analytics, payloadFor, response, validModes, isDevelopmentHost };
    return;
  }
  const devHost = isDevelopmentHost(location.hostname);
  if (!devHost) return;
  const controls = [...document.querySelectorAll("[data-dev-data-mode-control]")];
  let mode = "real";
  try { const saved = localStorage.getItem(KEY); if (validModes.has(saved)) mode = saved; } catch { /* Use real data. */ }
  controls.forEach((control) => {
    control.hidden = false;
    const select = control.querySelector("select");
    if (!select) return;
    select.value = mode;
    select.addEventListener("change", () => {
      const next = validModes.has(select.value) ? select.value : "real";
      try { localStorage.setItem(KEY, next); } catch { /* The current page still applies the selected mode. */ }
      location.reload();
    });
  });
  document.addEventListener("goodmarketing:account-ready", () => {
    const auth = window.GMAuth;
    if (!auth?.request || auth.__devDataModeWrapped) return;
    const original = auth.request.bind(auth);
    auth.request = (path, options = {}) => {
      const method = (options.method || "GET").toUpperCase();
      if (method === "GET") {
        const payload = payloadFor(mode, path);
        if (payload) return Promise.resolve(response(payload));
      }
      return original(path, options);
    };
    auth.__devDataModeWrapped = true;
  }, { once: true });
})();
