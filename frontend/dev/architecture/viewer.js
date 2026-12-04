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
};

let map;
let activeJourney = null;
let selected = null;
let reuseHighlight = false;
let frontendRevisionRequest;

const make = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const getNode = (id) => map.nodes.find((node) => node.id === id);
const getEdge = (id) => map.edges.find((edge) => edge.id === id);
const getGroup = (id) => map.groups.find((group) => group.id === id);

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
    button.setAttribute("aria-pressed", String(activeJourney === journey.id));
    button.setAttribute("aria-label", journey.label);
    const label = make("span", "journey-label", journey.label);
    button.append(label);
    button.addEventListener("click", () => {
      activeJourney = activeJourney === journey.id ? null : journey.id;
      selected = null;
      reuseHighlight = false;
      renderAll();
      document.querySelector(`[data-journey="${CSS.escape(journey.id)}"]`)?.focus({ preventScroll: true });
    });
    elements.journeys.append(button);
  }
  elements.clearFocus.hidden = !activeJourney && !reuseHighlight;
  elements.reuseToggle.setAttribute("aria-pressed", String(reuseHighlight));
  elements.reuseToggle.classList.toggle("is-active", reuseHighlight);
}

function pathComponent(id) {
  const node = getNode(id);
  const button = make("button", "path-component", node.label);
  button.type = "button";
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
    route.append(pathComponent(edge.source));
    const connection = make("button", "path-verb", edge.verb);
    connection.type = "button";
    connection.dataset.edge = edge.id;
    connection.setAttribute("aria-label", `${getNode(edge.source).label} ${edge.verb} ${getNode(edge.target).label}. Inspect connection.`);
    connection.addEventListener("click", () => selectEdge(edge.id));
    route.append(connection, pathComponent(edge.target));
    item.append(route);
    list.append(item);
  });
  section.append(list);
  if (journey.id === "schedule_approved_post") section.append(make("p", "boundary-note", "Runtime unknown · The worker and provider calls are implemented. This snapshot has no evidence of a running DEV worker or a completed provider delivery."));
  elements.journeyDetail.append(section);
}

function edgeButton(edge, extraClass = "") {
  const button = make("button", `connection-card ${extraClass}`.trim());
  button.type = "button";
  button.dataset.edge = edge.id;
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
  for (const edge of map.edges) elements.connections.append(edgeButton(edge));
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
      status.append(make("strong", "unknown-revision", "Serving revision unknown"));
      return;
    }
    const link = make("a", "runtime-commit", commit);
    link.href = `https://github.com/${map.snapshot.marketing.repository}/commit/${commit}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    status.append(link);
  });
}

function detailHeader(title, group, status, owner) {
  const header = make("div", "detail-header");
  const left = make("div", "");
  left.append(make("p", "eyebrow", group), make("h2", "", title));
  const right = make("div", "detail-tags");
  right.append(make("span", "evidence-badge", statusLabel(status)));
  if (status) header.append(left, right);
  else header.append(left);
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
  if (node.id === "factory_frontend") addFrontendRevision(main);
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
  header.append(left, make("span", "evidence-badge", statusLabel(edge.evidenceStatus)));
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
  selected = { type: "node", id };
  renderAll();
  focusInspector();
}

function selectEdge(id) {
  selected = { type: "edge", id };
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
  selected = { type: "group", id };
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
  evidence.append(make("h3", "detail-subhead", "Connected paths"));
  const list = make("div", "neighbor-list");
  for (const edge of connected) list.append(edgeButton(edge, "neighbor-connection"));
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
  drawTopology(elements.topology, map, isDimmed, selectGroup, selectEdge);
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
    renderAll();
    elements.clearFocus.addEventListener("click", () => {
      activeJourney = null;
      selected = null;
      reuseHighlight = false;
      renderAll();
      elements.reuseToggle.focus({ preventScroll: true });
    });
    elements.reuseToggle.addEventListener("click", () => {
      reuseHighlight = !reuseHighlight;
      activeJourney = null;
      selected = null;
      renderAll();
      elements.reuseToggle.focus({ preventScroll: true });
    });
    const narrow = window.matchMedia("(max-width: 850px)");
    elements.directory.open = narrow.matches;
    narrow.addEventListener("change", () => { elements.directory.open = narrow.matches; });
    elements.error.hidden = true;
  } catch {
    elements.error.textContent = "The architecture snapshot could not be loaded. Refresh this page or check the checked-in data file.";
    elements.error.hidden = false;
  }
}

start();
