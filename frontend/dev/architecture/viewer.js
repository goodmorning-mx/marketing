import { drawTopology } from "./topology.js";

const elements = {
  snapshot: document.querySelector("#snapshot"),
  error: document.querySelector("#load-error"),
  journeys: document.querySelector("#journeys"),
  journeyDetail: document.querySelector("#journey-detail"),
  clearFocus: document.querySelector("#clear-focus"),
  topology: document.querySelector("#topology"),
  directory: document.querySelector("#domain-directory"),
  domains: document.querySelector("#domains"),
  selection: document.querySelector("#selection-detail"),
  connections: document.querySelector("#connections"),
  notes: document.querySelector("#notes"),
  reuseToggle: document.querySelector("#reuse-toggle"),
  legend: document.querySelector("#evidence-legend"),
  architectureView: document.querySelector("#architecture-view"),
  biblesView: document.querySelector("#bibles-view"),
  journeySearch: document.querySelector("#journey-search"),
  statusFilter: document.querySelector("#status-filter"),
  workRecords: document.querySelector("#work-records"),
  journeyLoadState: document.querySelector("#journey-load-state"),
  gapTriage: document.querySelector("#gap-triage"),
  bibleLoadState: document.querySelector("#bible-load-state"),
  bibleMatrix: document.querySelector("#bible-matrix"),
  bibleDetails: document.querySelector("#bible-details"),
};

let map;
let activeJourney = null;
let selected = null;
let reuseHighlight = false;
let frontendRevisionRequest;
let inspectionOpen = false;
let returnLocator = null;
let selectionBase = null;
let workJourneys = [];

const make = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const getNode = (id) => map.nodes.find((node) => node.id === id);
const getEdge = (id) => map.edges.find((edge) => edge.id === id);
const getGroup = (id) => map.groups.find((group) => group.id === id);

const bibleRankNames = { 5: "Essential", 4: "High impact", 3: "Useful", 2: "Specialist", 1: "Optional" };
const impactOrder = { High: 0, Medium: 1, Low: 2 };
const difficultyOrder = { Quick: 0, Moderate: 1, Difficult: 2 };
const inventoryRevision = "26630a2f8f74082e9b6dccd54be2e97420ba5698";
let bibleInventory = [];
let activeBible = null;

function sourceLink(path, label, revision) {
  const link = make("a", "source-link", label || path);
  const cleanPath = String(path || "").replace(/^\/+/, "");
  if (/^goodmorning-mx\/[\w.-]+\//.test(cleanPath)) {
    const [owner, repo, ...parts] = cleanPath.split("/");
    link.href = `https://github.com/${owner}/${repo}/blob/${revision}/${parts.join("/")}`;
  } else {
    link.href = `https://github.com/${map.snapshot.marketing.repository}/blob/${inventoryRevision}/${cleanPath}`;
  }
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function renderWorkRecords(records) {
  elements.workRecords.replaceChildren();
  const query = elements.journeySearch.value.trim().toLocaleLowerCase();
  const status = elements.statusFilter.value;
  const visible = records.filter((item) => (!status || item.status === status) &&
    (!query || [item.name, item.area, item.owner, ...(item.steps || [])].join(" ").toLocaleLowerCase().includes(query)));
  renderGapTriage(visible);
  if (!visible.length) {
    elements.workRecords.append(make("p", "muted-copy", records.length ? "No journeys match these filters." : "The loaded inventory contains no journeys."));
    return;
  }
  for (const journey of visible) {
    const card = make("details", "work-record");
    const summary = make("summary", "work-summary");
    summary.append(make("strong", "", journey.name), make("span", "work-meta", [journey.area, journey.owner].filter(Boolean).join(" · ")), make("span", `work-status status-${journey.status.toLowerCase().replaceAll(" ", "-")}`, journey.status));
    card.append(summary);
    if (journey.steps?.length) {
      const steps = make("ol", "work-steps");
      for (const step of journey.steps) steps.append(make("li", "", step));
      card.append(steps);
    }
    if (journey.evidence?.length) {
      const evidence = make("div", "work-evidence");
      evidence.append(make("h3", "detail-subhead", "Evidence"));
      for (const path of journey.evidence) evidence.append(sourceLink(path, path, map.snapshot.marketing.revision));
      card.append(evidence);
    }
    const gaps = [...(journey.gaps || [])].sort((a, b) =>
      (impactOrder[a.impact] ?? 99) - (impactOrder[b.impact] ?? 99) ||
      (difficultyOrder[a.difficulty] ?? 99) - (difficultyOrder[b.difficulty] ?? 99));
    if (gaps.length) {
      const section = make("section", "work-gaps");
      section.append(make("h3", "detail-subhead", "Open gaps · highest impact, easiest first"));
      for (const gap of gaps) {
        const item = make("article", "work-gap");
        const heading = make("div", "gap-heading");
        heading.append(make("strong", "", gap.gap), make("span", "gap-rank", `${gap.impact || "Unranked"} impact · ${gap.difficulty || "Unranked"}`));
        item.append(heading);
        for (const [label, value] of [["Why", gap.why], ["Fix", gap.fix]]) {
          if (!value) continue;
          const line = make("p", "gap-copy");
          line.append(make("strong", "", `${label}: `), document.createTextNode(value));
          item.append(line);
        }
        section.append(item);
      }
      card.append(section);
    }
    elements.workRecords.append(card);
  }
}

function renderGapTriage(journeys) {
  elements.gapTriage.replaceChildren();
  const ranked = journeys.flatMap((journey) => (journey.gaps || []).map((gap) => ({ ...gap, journey: journey.name })))
    .sort((a, b) => (impactOrder[a.impact] ?? 99) - (impactOrder[b.impact] ?? 99) ||
      (difficultyOrder[a.difficulty] ?? 99) - (difficultyOrder[b.difficulty] ?? 99) || a.journey.localeCompare(b.journey));
  elements.gapTriage.append(make("h3", "detail-subhead", "Matching gaps · highest impact, easiest first"));
  if (!ranked.length) {
    elements.gapTriage.append(make("p", "muted-copy", journeys.length ? "No gaps are recorded in this inventory." : "No matching journey gaps."));
    return;
  }
  for (const gap of ranked) {
    const item = make("article", "triage-gap");
    item.append(make("span", "triage-journey", gap.journey));
    const heading = make("div", "gap-heading");
    heading.append(make("strong", "", gap.gap), make("span", "gap-rank", `${gap.impact || "Unranked"} impact · ${gap.difficulty || "Unranked"}`));
    item.append(heading);
    for (const [label, value] of [["Why", gap.why], ["Fix", gap.fix]]) {
      if (!value) continue;
      const line = make("p", "gap-copy");
      line.append(make("strong", "", `${label}: `), document.createTextNode(value));
      item.append(line);
    }
    elements.gapTriage.append(item);
  }
}

function renderBibleDetails(bible) {
  elements.bibleDetails.replaceChildren();
  if (!bible) return;
  const details = make("section", "bible-detail-panel");
  const head = make("div", "bible-detail-head");
  head.append(make("h3", "", `${bible.name} Bible · field details`));
  const close = make("button", "quiet-button", "Close details");
  close.type = "button";
  close.addEventListener("click", () => {
    activeBible = null;
    renderBibleDetails(null);
    renderBibleRows();
  });
  head.append(close);
  details.append(head, make("p", "muted-copy", bible.source ? `Source inventory: ${bible.source}` : "Source inventory not recorded."));
  const searchLabel = make("label", "field-search-label", "Find a field or section");
  const search = make("input", "field-search");
  search.type = "search";
  search.autocomplete = "off";
  search.placeholder = "Field, section, status, where, or use";
  searchLabel.append(search);
  details.append(searchLabel);
  const list = make("div", "field-list");
  const more = make("button", "quiet-button", "Show more fields");
  more.type = "button";
  let limit = 50;
  const drawFields = () => {
    list.replaceChildren();
    const query = search.value.trim().toLocaleLowerCase();
    const matches = (bible.fields || []).filter((field) =>
      !query || [field.name, field.section, field.use, field.status, field.where, field.evidence].join(" ").toLocaleLowerCase().includes(query));
    if (!matches.length) list.append(make("p", "muted-copy", "No fields match this search."));
    for (const field of matches.slice(0, limit)) {
      const item = make("article", "field-row");
      const title = make("div", "field-title");
      title.append(make("strong", "", field.name), make("span", "", `Rank ${field.rank} · ${bibleRankNames[field.rank] || "Unranked"}`));
      item.append(title, make("p", "field-section", field.section || "Section not recorded"));
      const facts = make("dl", "field-facts");
      for (const [label, value] of [["Use", field.use], ["Status", field.status], ["Where", field.where]]) {
        facts.append(make("dt", "", label), make("dd", "", value || "Not recorded"));
      }
      item.append(facts);
      if (field.evidence) item.append(sourceLink(field.evidence, `Evidence · ${field.evidence}`, inventoryRevision));
      list.append(item);
    }
    more.hidden = matches.length <= limit;
    if (matches.length > limit) more.textContent = `Show ${Math.min(50, matches.length - limit)} more of ${matches.length} fields`;
  };
  search.addEventListener("input", () => { limit = 50; drawFields(); });
  more.addEventListener("click", () => { limit += 50; drawFields(); });
  details.append(list, more);
  elements.bibleDetails.append(details);
  drawFields();
}

function renderBibleRows() {
  elements.bibleMatrix.replaceChildren();
  const head = make("div", "bible-row bible-head");
  head.append(make("strong", "", "Bible"));
  for (let rank = 5; rank >= 1; rank -= 1) head.append(make("span", "", `${rank} · ${bibleRankNames[rank]}`));
  head.append(make("span", "", "Details"));
  elements.bibleMatrix.append(head);
  for (const bible of bibleInventory) {
    const row = make("div", "bible-row");
    row.append(make("strong", "", bible.name));
    for (let rank = 5; rank >= 1; rank -= 1) {
      const fields = (bible.fields || []).filter((field) => field.rank === rank);
      const confirmed = fields.filter((field) => field.status === "Confirmed").length;
      row.append(make("span", "bible-count", fields.length ? `${confirmed} / ${fields.length}` : "—"));
    }
    const detailCell = make("span", "bible-open-cell");
    const isOpen = activeBible?.name === bible.name;
    const button = make("button", "bible-open", isOpen ? "Hide details" : "Show details");
    button.type = "button";
    button.setAttribute("aria-expanded", String(isOpen));
    button.addEventListener("click", () => {
      activeBible = isOpen ? null : bible;
      renderBibleRows();
      renderBibleDetails(activeBible);
    });
    detailCell.append(button);
    row.append(detailCell);
    elements.bibleMatrix.append(row);
  }
}

function renderBibles() {
  renderBibleRows();
  renderBibleDetails(activeBible);
}

async function loadCompanionInventories() {
  const load = async (url) => {
    const response = await fetch(url, { credentials: "omit", cache: "no-cache" });
    if (!response.ok) throw new Error(`${url} returned ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error(`${url} did not contain an array`);
    return data;
  };
  const [journeyResult, bibleResult] = await Promise.allSettled([load("./journeys.json"), load("./bibles.json")]);
  if (journeyResult.status === "fulfilled") {
    workJourneys = journeyResult.value;
    elements.journeyLoadState.textContent = workJourneys.length ? `${workJourneys.length} journeys loaded.` : "Journey inventory loaded; it contains no records.";
  } else {
    workJourneys = [];
    elements.journeyLoadState.textContent = "Journey inventory failed to load. Reload the page or inspect the source file request.";
  }
  renderWorkRecords(workJourneys);
  if (bibleResult.status === "fulfilled") {
    bibleInventory = bibleResult.value;
    elements.bibleLoadState.textContent = bibleInventory.length ? `${bibleInventory.length} Bibles loaded.` : "Bible inventory loaded; it contains no records.";
    renderBibles();
  } else {
    bibleInventory = [];
    elements.bibleLoadState.textContent = "Bible inventory failed to load. Reload the page or inspect the source file request.";
    elements.bibleMatrix.replaceChildren();
    elements.bibleDetails.replaceChildren();
  }
}

function controlLocator(element) {
  if (!element?.matches?.("button")) return null;
  if (element.dataset.mapControl) return { mapControl: element.dataset.mapControl };
  for (const key of ["component", "edge", "journey", "group"]) {
    if (element.dataset[key]) return { key, id: element.dataset[key], className: element.className };
  }
  if (element === elements.reuseToggle) return { key: "reuse-toggle" };
  return null;
}

function locateControl(locator) {
  if (!locator) return null;
  if (locator.mapControl) {
    let target = document.querySelector(`[data-map-control="${CSS.escape(locator.mapControl)}"]`);
    if (locator.mapControl.startsWith("directory-node:")) {
      elements.directory.open = true;
      target = document.querySelector(`[data-map-control="${CSS.escape(locator.mapControl)}"]`);
    }
    if (locator.mapControl.startsWith("all-edge:")) {
      document.querySelector("#all-connections").open = true;
      target = document.querySelector(`[data-map-control="${CSS.escape(locator.mapControl)}"]`);
    }
    if ((!target || !target.getClientRects().length) && locator.mapControl.startsWith("topology-domain:")) {
      const groupId = locator.mapControl.slice("topology-domain:".length);
      target = document.querySelector(`[data-map-control="domain-directory:${CSS.escape(groupId)}"]`);
    }
    if ((!target || !target.getClientRects().length) && locator.mapControl.startsWith("topology-edge:")) {
      const edgeId = locator.mapControl.slice("topology-edge:".length);
      document.querySelector("#all-connections").open = true;
      target = document.querySelector(`[data-map-control="all-edge:${CSS.escape(edgeId)}"]`);
    }
    return target?.getClientRects().length ? target : null;
  }
  if (locator.key === "reuse-toggle") return elements.reuseToggle;
  let matches = [...document.querySelectorAll(`[data-${locator.key}="${CSS.escape(locator.id)}"]`)];
  let target = matches.find((element) => element.className === locator.className && element.getClientRects().length) ||
    matches.find((element) => element.getClientRects().length);
  if (!target && locator.key === "component") {
    elements.directory.open = true;
    matches = [...document.querySelectorAll(`[data-component="${CSS.escape(locator.id)}"]`)];
    target = matches.find((element) => element.getClientRects().length);
  }
  return target || null;
}

function beginInspection() {
  if (inspectionOpen) return false;
  returnLocator = controlLocator(document.activeElement);
  selectionBase = { journey: activeJourney, reuse: reuseHighlight };
  inspectionOpen = true;
  return true;
}

function fragmentForState() {
  const params = new URLSearchParams();
  if (selected?.type === "node") {
    const node = getNode(selected.id);
    if (node?.shareId && !activeJourney) params.set("module", node.shareId);
    else params.set("component", node.id);
  } else if (selected?.type === "edge") params.set("connection", selected.id);
  else if (selected?.type === "group") params.set("domain", selected.id);
  if (selected && activeJourney) params.set("journey", activeJourney);
  else if (selected && reuseHighlight && !params.has("module")) params.set("view", "reuse");
  else if (!selected && activeJourney) params.set("journey", activeJourney);
  else if (!selected && reuseHighlight) params.set("view", "reuse");
  return params.toString();
}

function updateFragment(push = true) {
  const hash = fragmentForState();
  const url = `${location.pathname}${location.search}${hash ? `#${hash}` : ""}`;
  const current = `${location.pathname}${location.search}${location.hash}`;
  if (url === current) return;
  if (push) history.pushState(history.state, "", url);
  else history.replaceState(history.state, "", url);
}

function returnToMap() {
  selected = null;
  inspectionOpen = false;
  if (selectionBase) {
    activeJourney = selectionBase.journey;
    reuseHighlight = selectionBase.reuse;
  }
  selectionBase = null;
  updateFragment(false);
  renderAll();
  const target = locateControl(returnLocator) || (reuseHighlight ? elements.reuseToggle : null);
  returnLocator = null;
  target?.scrollIntoView({ block: "center" });
  target?.focus({ preventScroll: true });
}

function restoreFragment() {
  const raw = location.hash.slice(1);
  activeJourney = null;
  selected = null;
  reuseHighlight = false;
  inspectionOpen = false;
  selectionBase = null;
  returnLocator = null;
  if (!raw) return;
  const params = new URLSearchParams(raw);
  const keys = [...params.keys()];
  let valid = keys.length > 0 && new Set(keys).size === keys.length &&
    keys.every((key) => ["module", "component", "journey", "connection", "domain", "view"].includes(key));
  if (params.has("module")) {
    const node = map.nodes.find((item) => item.shareId === params.get("module"));
    valid = valid && keys.length === 1 && Boolean(node);
    if (valid) {
      reuseHighlight = true;
      selected = { type: "node", id: node.id };
      selectionBase = { journey: null, reuse: true };
      returnLocator = { key: "reuse-toggle" };
      inspectionOpen = true;
    }
  } else if (params.has("component")) {
    const node = getNode(params.get("component"));
    const journey = params.has("journey") && map.journeys.find((item) => item.id === params.get("journey"));
    valid = valid && Boolean(node) && keys.every((key) => ["component", "journey", "view"].includes(key)) &&
      !(params.has("journey") && params.has("view")) && (!params.has("journey") || Boolean(journey)) &&
      (!params.has("view") || params.get("view") === "reuse");
    if (valid) {
      activeJourney = journey?.id || null;
      reuseHighlight = params.get("view") === "reuse";
      selected = { type: "node", id: node.id };
      selectionBase = { journey: activeJourney, reuse: reuseHighlight };
      returnLocator = { mapControl: `directory-node:${node.id}` };
      inspectionOpen = true;
    }
  } else if (params.has("connection")) {
    const edge = getEdge(params.get("connection"));
    const journey = params.has("journey") && map.journeys.find((item) => item.id === params.get("journey"));
    valid = valid && Boolean(edge) && keys.every((key) => ["connection", "journey", "view"].includes(key)) &&
      !(params.has("journey") && params.has("view")) && (!params.has("journey") || Boolean(journey)) &&
      (!params.has("view") || params.get("view") === "reuse");
    if (valid) {
      activeJourney = journey?.id || null;
      reuseHighlight = params.get("view") === "reuse";
      selected = { type: "edge", id: edge.id };
      selectionBase = { journey: activeJourney, reuse: reuseHighlight };
      returnLocator = { mapControl: `all-edge:${edge.id}` };
      inspectionOpen = true;
    }
  } else if (params.has("domain")) {
    const group = getGroup(params.get("domain"));
    const journey = params.has("journey") && map.journeys.find((item) => item.id === params.get("journey"));
    valid = valid && Boolean(group) && keys.every((key) => ["domain", "journey", "view"].includes(key)) &&
      !(params.has("journey") && params.has("view")) && (!params.has("journey") || Boolean(journey)) &&
      (!params.has("view") || params.get("view") === "reuse");
    if (valid) {
      activeJourney = journey?.id || null;
      reuseHighlight = params.get("view") === "reuse";
      selected = { type: "group", id: group.id };
      selectionBase = { journey: activeJourney, reuse: reuseHighlight };
      returnLocator = { mapControl: `topology-domain:${group.id}` };
      inspectionOpen = true;
    }
  } else if (params.has("journey")) {
    const journey = map.journeys.find((item) => item.id === params.get("journey"));
    valid = valid && keys.length === 1 && Boolean(journey);
    if (valid) activeJourney = journey.id;
  } else if (params.get("view") === "reuse" && keys.length === 1) {
    reuseHighlight = true;
  } else if (params.get("view") !== "overview" || keys.length !== 1) valid = false;
  if (!valid) {
    activeJourney = null;
    selected = null;
    reuseHighlight = false;
    selectionBase = null;
    inspectionOpen = false;
    history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  }
}

function setSnapshot() {
  elements.snapshot.replaceChildren();
  for (const [label, revision] of [
    ["Marketing", map.snapshot.marketing],
    ["Factory", map.snapshot.factory],
  ]) {
    const item = make("div", "snapshot-item");
    const name = make("span", "snapshot-name", label);
    const link = make("a", "revision-link", revision.revision.slice(0, 12));
    link.href = `https://github.com/${revision.repository}/commit/${revision.revision}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.title = `Open ${label} source snapshot ${revision.revision}`;
    item.append(name, link);
    elements.snapshot.append(item);
  }
}

function isDimmed(type, id) {
  if (!activeJourney && !reuseHighlight) return false;
  const journey = map.journeys.find((item) => item.id === activeJourney);
  let inJourney = false;
  if (type === "group") inJourney = Boolean(journey?.nodeIds.some((nodeId) => getNode(nodeId)?.group === id));
  else inJourney = Boolean(journey?.[type === "node" ? "nodeIds" : "edgeIds"].includes(id));
  if (reuseHighlight) {
    const focus = reuseFocus();
    const inReuse = type === "group"
      ? map.nodes.some((node) => node.group === id && focus.nodes.has(node.id))
      : focus[type === "node" ? "nodes" : "edges"].has(id);
    return !inJourney && !inReuse;
  }
  return !inJourney;
}

function reuseFocus() {
  const roots = new Set(map.nodes.filter((node) => {
    if (node.reuse?.mode === "catalog-only") return false;
    if (node.reuse?.marketingDirectPin) return true;
    return node.group === "factory_infrastructure" && map.edges.some((edge) =>
      edge.source === node.id && getNode(edge.target)?.group !== "factory_infrastructure");
  }).map((node) => node.id));
  const nodes = new Set(roots);
  const edges = new Set();
  for (const edge of map.edges) {
    if (roots.has(edge.source) || roots.has(edge.target)) {
      edges.add(edge.id);
      nodes.add(edge.source);
      nodes.add(edge.target);
    }
  }
  return { nodes, edges };
}

function usageBadge(node) {
  if (node.reuse?.mode === "catalog-only") return ["Catalog only", "badge-catalog"];
  if (node.reuse?.marketingDirectPin) return ["Shared · direct use", "badge-shared"];
  if (node.group === "factory_infrastructure") {
    const consumers = map.edges.filter((edge) => edge.source === node.id && getNode(edge.target)?.group !== "factory_infrastructure");
    if (consumers.length) return ["Factory · Marketing use", "badge-factory"];
  }
  return null;
}

function nodeButton(node, extraClass = "") {
  const button = make("button", `component-button ${extraClass}`.trim());
  button.type = "button";
  button.dataset.component = node.id;
  button.dataset.mapControl = extraClass === "directory-inline"
    ? `domain-node:${node.group}:${node.id}`
    : `directory-node:${node.id}`;
  button.setAttribute("aria-label", `${node.label}. ${node.purpose}`);
  button.setAttribute("aria-pressed", String(selected?.type === "node" && selected.id === node.id));
  button.classList.toggle("is-dimmed", isDimmed("node", node.id));
  const top = make("span", "component-topline");
  top.append(make("span", "component-label", node.label));
  const badge = usageBadge(node);
  if (badge) top.append(make("span", `reuse-badge ${badge[1]}`, badge[0]));
  const bottom = make("span", "component-meta");
  bottom.append(make("span", "status-dot", ""), make("span", "status-label", statusLabel(node.evidenceStatus)));
  button.append(top, bottom);
  button.addEventListener("click", () => selectNode(node.id));
  return button;
}

function statusLabel(status) {
  const labels = {
    "source-confirmed": "Marketing source",
    "implementation-confirmed": "Shared source",
    "declared-config": "Declared config",
    "catalog-confirmed": "Catalog entry",
    "external-boundary": "External boundary",
    "not-established": "Not established",
  };
  return labels[status] || status;
}

function renderDomains() {
  elements.domains.replaceChildren();
  for (const group of map.groups) {
    const nodes = map.nodes.filter((node) => node.group === group.id);
    const section = make("section", "domain-card");
    section.setAttribute("aria-labelledby", `domain-${group.id}`);
    const head = make("div", "domain-head");
    const title = make("h3", "domain-title", group.label);
    title.id = `domain-${group.id}`;
    head.append(title);
    const inspect = make("button", "domain-inspect", group.id === "factory_infrastructure" ? "Inspect Factory" : "Inspect domain");
    inspect.type = "button";
    inspect.dataset.group = group.id;
    inspect.dataset.mapControl = `domain-directory:${group.id}`;
    inspect.setAttribute("aria-label", `Inspect ${group.label} domain`);
    inspect.addEventListener("click", () => selectGroup(group.id));
    head.append(inspect);
    section.append(head);
    const list = make("div", "component-list");
    for (const node of nodes) list.append(nodeButton(node));
    section.append(list);
    elements.domains.append(section);
  }
}

function renderJourneyCards() {
  elements.journeys.replaceChildren();
  for (const journey of map.journeys) {
    const button = make("button", "journey-card");
    button.type = "button";
    button.dataset.journey = journey.id;
    button.dataset.mapControl = `journey:${journey.id}`;
    button.setAttribute("aria-pressed", String(activeJourney === journey.id));
    button.setAttribute("aria-label", journey.label);
    const label = make("span", "journey-label", journey.label);
    button.append(label);
    button.addEventListener("click", () => {
      activeJourney = activeJourney === journey.id ? null : journey.id;
      selected = null;
      reuseHighlight = false;
      inspectionOpen = false;
      returnLocator = null;
      selectionBase = null;
      updateFragment();
      renderAll();
      document.querySelector(`[data-journey="${CSS.escape(journey.id)}"]`)?.focus({ preventScroll: true });
    });
    elements.journeys.append(button);
  }
  elements.clearFocus.hidden = !activeJourney && !reuseHighlight;
  elements.reuseToggle.setAttribute("aria-pressed", String(reuseHighlight));
  elements.reuseToggle.classList.toggle("is-active", reuseHighlight);
}

function pathComponent(id, controlKey) {
  const node = getNode(id);
  const button = make("button", "path-component", node.label);
  button.type = "button";
  button.dataset.component = node.id;
  button.dataset.mapControl = controlKey;
  button.addEventListener("click", () => selectNode(node.id));
  return button;
}

function renderJourneyDetail() {
  elements.journeyDetail.replaceChildren();
  const journey = map.journeys.find((item) => item.id === activeJourney);
  if (!journey) {
    if (reuseHighlight) elements.journeyDetail.append(make("p", "journey-prompt", "Marketing imports gm-auth and gm-mcp. Factory declares gm-auth for Marketing and configures the frontend, API and database."));
    return;
  }
  if (journey.id === "save_authenticated_offering") {
    const compare = make("div", "offering-paths");
    const signedIn = make("section", "offering-path");
    signedIn.append(make("h3", "", "Signed-in action"));
    signedIn.append(make("p", "offering-route", "Signed in → Workspace API → PostgreSQL onboarding draft"));
    const saveEdges = journey.edgeIds.filter((id) => id !== "workspace_opens_offerings");
    for (const edgeId of saveEdges) {
      const edge = getEdge(edgeId);
      const evidence = make("button", "offering-evidence", edge.verb);
      evidence.type = "button";
      evidence.dataset.edge = edge.id;
      evidence.dataset.mapControl = `offering-edge:${edge.id}`;
      evidence.setAttribute("aria-label", `${getNode(edge.source).label} ${edge.verb} ${getNode(edge.target).label}. Inspect connection.`);
      evidence.addEventListener("click", () => selectEdge(edge.id));
      signedIn.append(evidence);
    }
    const signedOut = make("section", "offering-path");
    signedOut.append(make("h3", "", "Signed-out action"));
    signedOut.append(make("p", "offering-route", "Signed out → Browser local storage"));
    const previewEdge = getEdge("preview_saves_locally");
    const preview = make("button", "offering-evidence", previewEdge.verb);
    preview.type = "button";
    preview.dataset.edge = previewEdge.id;
    preview.dataset.mapControl = `offering-edge:${previewEdge.id}`;
    preview.setAttribute("aria-label", `${getNode(previewEdge.source).label} ${previewEdge.verb} ${getNode(previewEdge.target).label}. Inspect connection.`);
    preview.addEventListener("click", () => selectEdge(previewEdge.id));
    signedOut.append(preview);
    compare.append(signedIn, signedOut);
    elements.journeyDetail.append(compare);
    return;
  }
  const section = make("div", "ordered-path");
  const head = make("div", "ordered-path-head");
  head.append(make("h3", "", journey.label), make("span", "path-direction", "START  →  FINISH"));
  section.append(head);
  const list = make("ol", "path-steps");
  journey.edgeIds.forEach((edgeId, index) => {
    const edge = getEdge(edgeId);
    const item = make("li", "path-step");
    item.append(make("span", "step-number", String(index + 1).padStart(2, "0")));
    const route = make("div", "step-route");
    route.append(pathComponent(edge.source, `journey-path:${journey.id}:${edge.id}:source`));
    const connection = make("button", "path-verb", edge.verb);
    connection.type = "button";
    connection.dataset.edge = edge.id;
    connection.dataset.mapControl = `journey-edge:${journey.id}:${edge.id}`;
    connection.setAttribute("aria-label", `${getNode(edge.source).label} ${edge.verb} ${getNode(edge.target).label}. Inspect connection.`);
    connection.addEventListener("click", () => selectEdge(edge.id));
    route.append(connection, pathComponent(edge.target, `journey-path:${journey.id}:${edge.id}:target`));
    item.append(route);
    list.append(item);
  });
  section.append(list);
  if (journey.id === "schedule_approved_post") section.append(make("p", "boundary-note", "Runtime unknown · The worker and provider calls are implemented. This snapshot has no evidence of a running DEV worker or a completed provider delivery."));
  elements.journeyDetail.append(section);
}

function edgeButton(edge, extraClass = "", controlKey = `edge:${edge.id}`) {
  const button = make("button", `connection-card ${extraClass}`.trim());
  button.type = "button";
  button.dataset.edge = edge.id;
  button.dataset.mapControl = controlKey;
  button.setAttribute("aria-pressed", String(selected?.type === "edge" && selected.id === edge.id));
  button.classList.toggle("is-dimmed", isDimmed("edge", edge.id));
  const route = make("span", "connection-route");
  route.append(make("span", "connection-end", getNode(edge.source).label));
  route.append(make("span", "connection-arrow", "→"));
  route.append(make("span", "connection-end", getNode(edge.target).label));
  button.append(route, make("span", "connection-verb", edge.verb));
  button.addEventListener("click", () => selectEdge(edge.id));
  return button;
}

function renderConnections() {
  elements.connections.replaceChildren();
  for (const edge of map.edges) elements.connections.append(edgeButton(edge, "", `all-edge:${edge.id}`));
}

function renderNotes() {
  elements.notes.replaceChildren();
  for (const note of map.notes || []) {
    const article = make("article", "evidence-note");
    article.append(make("span", "note-status", statusLabel(note.status)), make("p", "", note.text));
    const links = make("div", "note-links");
    for (const id of note.sourceIds || []) {
      const node = getNode(id);
      if (!node) continue;
      const button = make("button", "inline-select", node.label);
      button.type = "button";
      button.dataset.component = node.id;
      button.dataset.mapControl = `evidence-note:${note.id}:${node.id}`;
      button.addEventListener("click", () => selectNode(node.id));
      links.append(button);
    }
    article.append(links);
    elements.notes.append(article);
  }
}

function renderSourceLinks(sources = []) {
  const section = make("section", "evidence-block");
  section.append(make("h3", "detail-subhead", "Pinned evidence"));
  const list = make("ul", "source-list");
  for (const source of sources) {
    const item = make("li", "");
    const link = make("a", "source-link", source.label);
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    item.append(link);
    list.append(item);
  }
  section.append(list);
  return section;
}

function neighborList(title, edges, direction) {
  const section = make("section", "neighbor-block");
  section.append(make("h3", "detail-subhead", title));
  if (!edges.length) {
    section.append(make("p", "muted-copy", "No relationship is listed in this snapshot."));
    return section;
  }
  const list = make("div", "neighbor-list");
  for (const edge of edges) {
    const otherId = direction === "upstream" ? edge.source : edge.target;
    const other = getNode(otherId);
    const button = make("button", "neighbor-button");
    button.type = "button";
    const relationship = edge.verb;
    button.append(make("span", "neighbor-name", other.label), make("span", "neighbor-verb", relationship));
    button.addEventListener("click", () => selectEdge(edge.id));
    list.append(button);
  }
  section.append(list);
  return section;
}

function addFrontendRevision(detail) {
  const status = make("p", "runtime-revision", "Checking optional frontend revision…");
  status.setAttribute("role", "status");
  detail.append(status);
  if (!frontendRevisionRequest) {
    frontendRevisionRequest = fetch("./revision.json", { credentials: "omit", cache: "no-store" })
      .then((response) => response.ok ? response.json() : {})
      .catch(() => ({}));
  }
  frontendRevisionRequest.then((payload) => {
    if (!status.isConnected) return;
    const commit = typeof payload?.frontendCommit === "string" && /^[0-9a-f]{40}$/i.test(payload.frontendCommit)
      ? payload.frontendCommit.toLowerCase()
      : "";
    status.replaceChildren(make("span", "runtime-label", "Serving revision"));
    if (!commit) {
      status.replaceChildren(make("strong", "unknown-revision", "Serving revision unknown"));
      return;
    }
    const link = make("a", "runtime-commit", commit);
    link.href = `https://github.com/${map.snapshot.marketing.repository}/commit/${commit}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    status.append(link);
  });
}

function backToMapButton() {
  const button = make("button", "inspector-back", "Back to map");
  button.type = "button";
  button.addEventListener("click", returnToMap);
  return button;
}

function detailHeader(title, group, status, owner) {
  const header = make("div", "detail-header");
  const left = make("div", "");
  left.append(make("p", "eyebrow", group), make("h2", "", title));
  const right = make("div", "detail-tags");
  right.append(make("span", "evidence-badge", statusLabel(status)));
  if (status) header.append(left, right, backToMapButton());
  else header.append(left, backToMapButton());
  const ownerLine = make("p", "detail-owner");
  ownerLine.append(make("span", "detail-caption", "Owner"), document.createTextNode(owner));
  return [header, ownerLine];
}

function renderNodeDetail(node) {
  elements.selection.replaceChildren();
  const group = getGroup(node.group)?.label || node.group;
  const [header, owner] = detailHeader(node.label, group, node.evidenceStatus, node.owner);
  const layout = make("div", "detail-layout");
  const main = make("div", "detail-main");
  main.append(make("p", "detail-purpose", node.purpose));
  if (node.reuse) {
    const reuse = make("div", `reuse-callout ${node.reuse.mode === "catalog-only" ? "catalog-callout" : ""}`);
    if (node.reuse.mode === "catalog-only") {
      reuse.append(make("strong", "", "Catalog only"), make("span", "", "No active Marketing consumer is established in this snapshot."));
    } else if (node.reuse.marketingDirectPin) {
      reuse.append(make("strong", "", "Shared module used by Marketing"), make("span", "", `Marketing pins ${node.reuse.marketingDirectPin.slice(0, 12)}${node.reuse.factoryManifestDeclared === false ? "; Factory manifest declaration is absent." : "."}`));
    }
    main.append(reuse);
  }
  const incoming = map.edges.filter((edge) => edge.target === node.id);
  const outgoing = map.edges.filter((edge) => edge.source === node.id);
  const neighbors = make("div", "neighbor-columns");
  neighbors.append(neighborList("Upstream", incoming, "upstream"), neighborList("Downstream", outgoing, "downstream"));
  main.append(neighbors);
  layout.append(main, renderSourceLinks(node.sources));
  elements.selection.append(header, owner, layout);
}

function renderEdgeDetail(edge) {
  elements.selection.replaceChildren();
  const source = getNode(edge.source);
  const target = getNode(edge.target);
  const header = make("div", "detail-header");
  const left = make("div", "");
  left.append(make("p", "eyebrow", "DIRECTED CONNECTION"), make("h2", "", `${source.label} → ${target.label}`));
  header.append(left, make("span", "evidence-badge", statusLabel(edge.evidenceStatus)), backToMapButton());
  const owner = make("p", "detail-owner");
  owner.append(make("span", "detail-caption", "Owner"), document.createTextNode(edge.owner));
  const layout = make("div", "detail-layout");
  const main = make("div", "detail-main");
  const direction = make("p", "edge-direction");
  direction.append(make("strong", "", source.label), document.createTextNode(` ${edge.verb} `), make("strong", "", target.label));
  main.append(direction, make("p", "detail-purpose", edge.purpose));
  const endpoints = make("div", "endpoint-pair");
  const from = make("button", "endpoint-button", source.label);
  from.type = "button";
  from.addEventListener("click", () => selectNode(source.id));
  const to = make("button", "endpoint-button", target.label);
  to.type = "button";
  to.addEventListener("click", () => selectNode(target.id));
  endpoints.append(from, make("span", "endpoint-arrow", "→"), to);
  main.append(endpoints);
  layout.append(main, renderSourceLinks(edge.sources));
  elements.selection.append(header, owner, layout);
}

function selectNode(id) {
  const firstSelection = beginInspection();
  selected = { type: "node", id };
  updateFragment(firstSelection);
  renderAll();
  focusInspector();
}

function selectEdge(id) {
  const firstSelection = beginInspection();
  selected = { type: "edge", id };
  updateFragment(firstSelection);
  renderAll();
  focusInspector();
}

function renderSelection() {
  if (selected?.type === "group") renderGroupDetail(getGroup(selected.id));
  else if (selected?.type === "node") renderNodeDetail(getNode(selected.id));
  else if (selected?.type === "edge") renderEdgeDetail(getEdge(selected.id));
  else {
    elements.selection.replaceChildren();
    const empty = make("div", "empty-detail");
    empty.append(make("span", "detail-mark", "↗"));
    const copy = make("div", "");
    copy.append(make("h2", "", "Inspect the map"), make("p", "", "Select a component or connection to see its purpose, owner, neighbors, and pinned source links."));
    empty.append(copy);
    elements.selection.append(empty);
  }
}

function selectGroup(id) {
  const firstSelection = beginInspection();
  selected = { type: "group", id };
  updateFragment(firstSelection);
  renderAll();
  focusInspector();
}

function renderGroupDetail(group) {
  elements.selection.replaceChildren();
  const contained = map.nodes.filter((node) => node.group === group.id);
  const [header, owner] = detailHeader(group.label, "DOMAIN", null, group.owner);
  const layout = make("div", "detail-layout");
  const main = make("div", "detail-main");
  main.append(make("p", "detail-purpose", `This domain contains ${contained.length} components. Select a component to inspect its purpose and pinned evidence.`));
  const componentList = make("div", "group-component-list");
  for (const node of contained) componentList.append(nodeButton(node, "directory-inline"));
  main.append(componentList);
  const connected = map.edges.filter((edge) =>
    getNode(edge.source).group === group.id || getNode(edge.target).group === group.id);
  const evidence = make("section", "evidence-block");
  if (group.id === "factory_infrastructure") {
    const observations = make("section", "factory-observations");
    observations.append(make("h3", "detail-subhead", "Serving revisions and declared configuration"));
    const cards = make("div", "factory-revision-cards");
    for (const [id, label] of [["factory_frontend", "Frontend"], ["factory_api", "API"]]) {
      const node = getNode(id);
      const card = make("article", "factory-revision-card");
      card.append(make("h4", "", label));
      if (id === "factory_frontend") addFrontendRevision(card);
      else card.append(make("p", "runtime-revision", "Serving revision unknown"));
      const config = make("a", "source-link", node.sources[0].label);
      config.href = node.sources[0].url;
      config.target = "_blank";
      config.rel = "noopener noreferrer";
      card.append(make("p", "factory-config-label", "Factory declared configuration"), config);
      cards.append(card);
    }
    observations.append(cards);
    main.append(observations);
  }
  evidence.append(make("h3", "detail-subhead", "Connected paths"));
  const list = make("div", "neighbor-list");
  for (const edge of connected) list.append(edgeButton(edge, "neighbor-connection", `domain-edge:${group.id}:${edge.id}`));
  evidence.append(list);
  layout.append(main, evidence);
  elements.selection.append(header, owner, layout);
}

function focusInspector() {
  const heading = elements.selection.querySelector("h2");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.scrollIntoView({ block: "center" });
  heading.focus({ preventScroll: true });
}

function renderLegend() {
  elements.legend.replaceChildren(make("span", "legend-title", "Evidence"));
  for (const status of ["source-confirmed", "implementation-confirmed", "declared-config", "not-established"]) {
    elements.legend.append(make("span", "legend-item", statusLabel(status)));
  }
  elements.legend.append(make("span", "legend-item catalog-legend", "Catalog only"));
}

function renderAll() {
  renderJourneyCards();
  renderJourneyDetail();
  drawTopology(elements.topology, map, isDimmed, selectGroup, selectEdge, activeJourney, selected);
  renderDomains();
  renderConnections();
  renderNotes();
  renderSelection();
  renderLegend();
}

async function start() {
  try {
    const response = await fetch("./data.json", { credentials: "omit", cache: "no-cache" });
    if (!response.ok) throw new Error(`Architecture data request returned ${response.status}.`);
    map = await response.json();
    setSnapshot();
    document.querySelectorAll(".view-tabs [data-view]").forEach((button) => button.addEventListener("click", () => {
      const showBibles = button.dataset.view === "bibles-view";
      elements.architectureView.hidden = showBibles;
      elements.biblesView.hidden = !showBibles;
      document.querySelectorAll(".view-tabs [data-view]").forEach((tab) => tab.setAttribute("aria-pressed", String(tab === button)));
    }));
    elements.journeySearch.addEventListener("input", () => {
      renderWorkRecords(workJourneys);
    });
    elements.statusFilter.addEventListener("change", () => {
      renderWorkRecords(workJourneys);
    });
    loadCompanionInventories();
    elements.clearFocus.addEventListener("click", () => {
      activeJourney = null;
      selected = null;
      reuseHighlight = false;
      inspectionOpen = false;
      returnLocator = null;
      selectionBase = null;
      updateFragment();
      renderAll();
      elements.reuseToggle.focus({ preventScroll: true });
    });
    elements.reuseToggle.addEventListener("click", () => {
      reuseHighlight = !reuseHighlight;
      activeJourney = null;
      selected = null;
      inspectionOpen = false;
      returnLocator = null;
      selectionBase = null;
      updateFragment();
      renderAll();
      elements.reuseToggle.focus({ preventScroll: true });
    });
    const narrow = window.matchMedia("(max-width: 850px)");
    elements.directory.open = narrow.matches;
    narrow.addEventListener("change", () => { elements.directory.open = narrow.matches; });
    restoreFragment();
    renderAll();
    if (selected) focusInspector();
    window.addEventListener("popstate", () => {
      restoreFragment();
      renderAll();
      if (selected) focusInspector();
    });
    elements.error.hidden = true;
  } catch {
    elements.error.textContent = "The architecture snapshot could not be loaded. Refresh this page or check the checked-in data file.";
    elements.error.hidden = false;
  }
}

start();
