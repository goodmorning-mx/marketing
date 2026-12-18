(() => {
  const root = document.querySelector("[data-offerings-page]");
  if (!root) return;
  const state = { offerings: [], view: "browse", type: "all", completeness: "all", status: "loading" };
  const list = root.querySelector("[data-results]");
  const status = root.querySelector("[data-result-status]");
  const copy = {
    en: { loading: "Loading your products and services…", failed: "Products and services could not be loaded.", retry: "Try again", empty: "No products or services saved yet.", none: "No offerings match these filters.", product: "Product", service: "Service", incomplete: "Incomplete", draft: "Bible draft", id: "Offering ID", all: "All", products: "Products", services: "Services", name: "Name", type: "Type", completeness: "Draft completeness", complete: "Complete", any: "Any", browse: "Browse", filter: "Filter", details: "Draft qualification only; this does not mean verified or approved.", count: (n) => `${n} ${n === 1 ? "offering" : "offerings"}` },
    es: { loading: "Cargando tus productos y servicios…", failed: "No se pudieron cargar los productos y servicios.", retry: "Intentar de nuevo", empty: "Aún no hay productos ni servicios guardados.", none: "Ninguna oferta coincide con estos filtros.", product: "Producto", service: "Servicio", incomplete: "Incompleto", draft: "Borrador de Biblia", id: "ID de oferta", all: "Todos", products: "Productos", services: "Servicios", name: "Nombre", type: "Tipo", completeness: "Estado del borrador", complete: "Completo", any: "Cualquiera", browse: "Explorar", filter: "Filtrar", details: "Solo indica que califica como borrador; no significa que esté verificado ni aprobado.", count: (n) => `${n} ${n === 1 ? "oferta" : "ofertas"}` }
  };
  const lang = () => document.documentElement.lang === "es" ? "es" : "en";
  const t = (key) => copy[lang()][key];
  const shown = () => window.GMOfferings.filterOfferings(state.offerings, state.type, state.completeness);

  function render() {
    root.querySelectorAll("[data-view]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.view === state.view)));
    root.querySelectorAll("[data-type]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.type === state.type)));
    root.querySelectorAll("[data-completeness]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.completeness === state.completeness)));
    root.querySelector("[data-browse]").hidden = state.view !== "browse";
    root.querySelector("[data-filter]").hidden = state.view !== "filter";
    list.replaceChildren();
    if (state.status === "loading") { status.textContent = t("loading"); status.dataset.state = "loading"; return; }
    if (state.status === "error") {
      status.dataset.state = "error";
      const message = document.createElement("span"); message.textContent = t("failed");
      const retry = document.createElement("button"); retry.type = "button"; retry.textContent = t("retry"); retry.addEventListener("click", load);
      status.replaceChildren(message, retry); return;
    }
    const matches = shown();
    status.dataset.state = state.offerings.length ? (matches.length ? "results" : "no-matches") : "empty";
    status.textContent = state.offerings.length ? (matches.length ? t("count")(matches.length) : t("none")) : t("empty");
    for (const item of matches) list.append(state.view === "browse" ? card(item) : row(item));
  }

  function badge(item) {
    const tag = document.createElement("span");
    tag.className = `offering-status${window.GMOfferings.qualifies(item) ? "" : " incomplete"}`;
    tag.textContent = window.GMOfferings.qualifies(item) ? `${t(item.kind)} ${t("draft")}` : t("incomplete");
    return tag;
  }
  function identity(item) {
    const wrapper = document.createElement("div"); wrapper.className = "offering-identity";
    const title = document.createElement("h3"); title.textContent = item.name?.trim() || t("incomplete");
    const id = document.createElement("code"); id.textContent = `${t("id")}: ${item.id}`;
    wrapper.append(title, id); return wrapper;
  }
  function card(item) {
    const article = document.createElement("article"); article.className = "offering-card";
    const head = document.createElement("div"); head.className = "offering-card-head"; head.append(badge(item));
    article.append(head, identity(item)); return article;
  }
  function row(item) {
    const article = document.createElement("article"); article.className = "offering-row";
    article.append(identity(item), badge(item)); return article;
  }
  async function load() {
    state.status = "loading"; render();
    try {
      const response = await window.GMAuth.request("/workspace/offerings");
      if (!response.ok) throw new Error("Offering list request failed");
      const result = await response.json();
      if (!Array.isArray(result.offerings)) throw new Error("Offering list response is invalid");
      state.offerings = result.offerings; state.status = "ready";
    } catch { state.status = "error"; }
    render();
  }
  root.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => { state.view = button.dataset.view; render(); }));
  root.querySelectorAll("[data-type]").forEach((button) => button.addEventListener("click", () => { state.type = button.dataset.type; render(); }));
  root.querySelectorAll("[data-completeness]").forEach((button) => button.addEventListener("click", () => { state.completeness = button.dataset.completeness; render(); }));
  document.addEventListener("goodmarketing:language-change", render);
  document.addEventListener("goodmarketing:account-ready", load, { once: true });
  if (window.GMAuth?.identity) load();
})();
