// The geometry belongs to the seven domains. Relationship identity and evidence
// come from the snapshot, including when several journeys share a corridor.
const domains = {
  workspace_ui: [122, 103, "Sign-in · onboarding · delivery"],
  api: [420, 103, "Sessions · workspace · tools"],
  storage: [729, 103, "PostgreSQL · browser storage"],
  workers: [1058, 103, "Publishing process · runtime unknown"],
  factory_infrastructure: [171, 286, "Frontend · API · PostgreSQL"],
  shared_modules: [594, 286, "gm-auth · gm-mcp"],
  external_providers: [1058, 286, "Meta Graph API"],
};

// [source domain, target domain, line, label x, label y, short action]
const routes = [
  ["workspace_ui", "api", "M227 103 H311", 268, 103, "calls"],
  ["api", "storage", "M525 103 H620", 571, 103, "writes"],
  ["workers", "storage", "M953 103 H838", 897, 103, "claims jobs"],
  ["workspace_ui", "storage", "M122 70 V31 H729 V66", 419, 31, "writes local preview"],
  ["factory_infrastructure", "workspace_ui", "M126 253 V140", 126, 201, "declares deployment"],
  ["factory_infrastructure", "api", "M240 253 L393 141", 306, 202, "declares deployment"],
  ["factory_infrastructure", "storage", "M276 270 L335 228 H692 L721 142", 624, 228, "provides database"],
  ["api", "shared_modules", "M455 136 L565 250", 502, 183, "imports"],
  ["shared_modules", "storage", "M657 253 L750 141", 718, 177, "reads membership"],
  ["factory_infrastructure", "shared_modules", "M276 286 H485", 378, 286, "declares gm-auth"],
  ["workers", "external_providers", "M1058 136 V249", 1058, 194, "calls provider"],
];

const svgNS = "http://www.w3.org/2000/svg";
function svgElement(tag, attrs) {
  const el = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  return el;
}

function position(button, x, y) {
  button.style.left = (x / 1200 * 100) + "%";
  button.style.top = (y / 350 * 100) + "%";
}

export function drawTopology(host, map, isDimmed, selectGroup, selectEdge) {
  host.replaceChildren();
  const svg = svgElement("svg", {viewBox: "0 0 1200 350", "aria-hidden": "true", preserveAspectRatio: "none"});
  const defs = svgElement("defs", {});
  const marker = svgElement("marker", {id: "arrowhead", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: "auto"});
  marker.append(svgElement("path", {d: "M0 0 L10 5 L0 10 Z", fill: "#86b8c8"}));
  defs.append(marker);
  svg.append(defs);
  host.append(svg);
  const nodes = new Map(map.nodes.map(node => [node.id, node]));
  for (const [from, to, line, x, y, label] of routes) {
    const links = map.edges.filter(edge => nodes.get(edge.source).group === from && nodes.get(edge.target).group === to);
    if (!links.length) continue;
    const edge = links.find(item => !isDimmed("edge", item.id)) || links[0];
    const dimmed = isDimmed("edge", edge.id);
    const path = svgElement("path", {d: line, class: dimmed ? "wire muted-wire" : "wire", "marker-end": "url(#arrowhead)"});
    svg.append(path);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "wire-label" + (dimmed ? " dimmed" : "");
    button.dataset.edge = edge.id;
    button.textContent = edge.id === "delivery_api_queues_job" ? "queues jobs" : label;
    button.title = nodes.get(edge.source).label + " → " + edge.verb + " → " + nodes.get(edge.target).label;
    button.setAttribute("aria-label", button.title);
    button.onclick = () => selectEdge(edge.id);
    position(button, x, y);
    host.append(button);
  }
  for (const group of map.groups) {
    const [x, y, summary] = domains[group.id];
    const members = map.nodes.filter(node => node.group === group.id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "domain-anchor domain-" + group.id;
    button.classList.toggle("dimmed", members.every(node => isDimmed("node", node.id)));
    const title = document.createElement("strong");
    title.textContent = group.label;
    const hint = document.createElement("span");
    hint.textContent = summary;
    button.append(title, hint);
    button.onclick = () => selectGroup(group.id);
    position(button, x, y);
    host.append(button);
  }
}
