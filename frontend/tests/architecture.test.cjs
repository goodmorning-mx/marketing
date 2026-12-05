const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const dataPath = path.join(__dirname, "../dev/architecture/data.json");
const map = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const viewerSource = fs.readFileSync(path.join(__dirname, "../dev/architecture/viewer.js"), "utf8");

test("architecture snapshot has seven distinct domains and unique component IDs", () => {
  assert.equal(map.schemaVersion, 1);
  assert.equal(map.groups.length, 7);
  const groupIds = new Set(map.groups.map((group) => group.id));
  assert.equal(groupIds.size, map.groups.length);

  const nodeIds = new Set(map.nodes.map((node) => node.id));
  assert.equal(nodeIds.size, map.nodes.length);
  const shareIds = map.nodes.map((node) => node.shareId).filter(Boolean);
  assert.equal(new Set(shareIds).size, shareIds.length, "component share IDs are unique");
  for (const node of map.nodes) {
    assert.ok(groupIds.has(node.group), `${node.id} references an unknown group`);
    assert.ok(node.purpose && node.owner && node.evidenceStatus, `${node.id} lacks description or evidence status`);
  }
});

test("connections and ordered journeys only reference existing IDs", () => {
  const nodeIds = new Set(map.nodes.map((node) => node.id));
  const edgeIds = new Set(map.edges.map((edge) => edge.id));
  const journeyIds = new Set(map.journeys.map((journey) => journey.id));
  assert.equal(edgeIds.size, map.edges.length);
  assert.equal(journeyIds.size, map.journeys.length);

  for (const edge of map.edges) {
    assert.ok(nodeIds.has(edge.source), `${edge.id} has an unknown source`);
    assert.ok(nodeIds.has(edge.target), `${edge.id} has an unknown target`);
    assert.ok(edge.verb && edge.purpose && edge.owner && edge.evidenceStatus, `${edge.id} lacks relationship detail`);
  }
  for (const journey of map.journeys) {
    assert.ok(journey.nodeIds.length > 0, `${journey.id} has no components`);
    assert.ok(journey.edgeIds.length > 0, `${journey.id} has no connections`);
    for (const id of journey.nodeIds) assert.ok(nodeIds.has(id), `${journey.id} references unknown component ${id}`);
    for (const id of journey.edgeIds) assert.ok(edgeIds.has(id), `${journey.id} references unknown connection ${id}`);
  }
  for (const note of map.notes || []) {
    for (const id of note.sourceIds || []) assert.ok(nodeIds.has(id), `${note.id} references unknown component ${id}`);
  }
});

test("evidence links stay pinned to the declared repository snapshots", () => {
  const revisions = new Map([
    [map.snapshot.marketing.repository, map.snapshot.marketing.revision],
    [map.snapshot.factory.repository, map.snapshot.factory.revision],
    ...Object.entries(map.snapshot.sharedModules).map(([name, revision]) => [`goodmorning-mx/${name}`, revision]),
  ]);
  const objects = [...map.nodes, ...map.edges];
  for (const object of objects) {
    assert.ok(object.sources?.length, `${object.id} has no evidence links`);
    for (const source of object.sources) {
      const match = source.url.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([0-9a-f]{40})\/([^#]+)#L(\d+)(?:-L(\d+))?$/i);
      assert.ok(match, `${object.id} has a non-line-pinned source URL`);
      const [, repository, revision, filePath, first, last = first] = match;
      assert.equal(revisions.get(repository), revision, `${object.id} source is outside its declared repository revision`);
      assert.ok(filePath && !filePath.split("/").includes(".."), `${object.id} source path is invalid`);
      assert.ok(Number(first) > 0 && Number(last) >= Number(first), `${object.id} has an invalid line range`);
    }
  }
});

test("unobserved runtime revisions stay explicitly unknown", () => {
  const worker = map.nodes.find((node) => node.id === "delivery_worker");
  assert.ok(worker, "delivery worker is represented");
  assert.equal(worker.servingRevision, "unknown");
  for (const id of ["factory_frontend", "factory_api", "factory_postgres"]) {
    assert.equal(map.nodes.find((node) => node.id === id)?.servingRevision, "unknown", `${id} must not inherit another resource's revision`);
  }
});

test("offering paths show separate signed-in and signed-out storage actions", () => {
  const save = map.journeys.find((journey) => journey.id === "save_authenticated_offering");
  const preview = map.journeys.find((journey) => journey.id === "preview_only");
  const saveEdges = save.edgeIds.map((id) => map.edges.find((edge) => edge.id === id));
  const previewEdge = map.edges.find((edge) => edge.id === "preview_saves_locally");
  assert.deepEqual(saveEdges.map((edge) => edge.id), ["workspace_opens_offerings", "onboarding_save_request", "onboarding_owner_gate"]);
  assert.equal(saveEdges.at(-1).target, "postgres_data");
  assert.equal(previewEdge.target, "browser_preview_storage");
  assert.ok(preview.edgeIds.includes(previewEdge.id), "standalone preview journey remains available");
  assert.ok(!save.edgeIds.includes(previewEdge.id), "the two save actions remain separate");
});

test("shared-module arrows carry module-specific call and import evidence", () => {
  const login = map.edges.find((edge) => edge.id === "customer_session_uses_gm_auth");
  const registry = map.edges.find((edge) => edge.id === "tools_api_uses_gm_mcp");
  assert.match(login.verb, /login service/i);
  assert.ok(login.sources.some((source) => source.label === "Marketing customer_login service call"));
  assert.match(registry.verb, /imports/i);
  assert.ok(registry.sources.some((source) => source.label === "Marketing imports and constructs the registry"));
  assert.equal(registry.target, "gm_mcp_module");
  assert.equal(map.nodes.find((node) => node.id === "gm_mcp_module").shareId, "gm-mcp");
});

test("connection fragments restore before optional journey filters", () => {
  const connectionBranch = viewerSource.indexOf('} else if (params.has("connection"))');
  const journeyBranch = viewerSource.indexOf('} else if (params.has("journey"))');
  assert.ok(connectionBranch >= 0 && journeyBranch > connectionBranch,
    "a connection plus journey fragment must restore the selected connection and its journey");
});

test("repeatable map controls have occurrence-specific focus return keys", () => {
  assert.ok(viewerSource.includes("journey-path:${journey.id}:${edge.id}:source"));
  assert.ok(viewerSource.includes("journey-path:${journey.id}:${edge.id}:target"));
  assert.ok(viewerSource.includes("evidence-note:${note.id}:${node.id}"));
  assert.ok(viewerSource.includes('params.has("domain")'), "domain inspector selections get a history fragment");
  assert.ok(viewerSource.includes('returnLocator = { mapControl: `topology-domain:${group.id}` }'),
    "domain fragments return focus to the visible diagram control, with a narrow-list fallback");
});

function loadBaseline(filename) {
  return JSON.parse(fs.readFileSync(path.join(path.dirname(dataPath), filename), "utf8"));
}

function checkEvidence(file) {
  assert.ok(file && !path.isAbsolute(file) && !file.split("/").includes(".."), file);
  const relative = file.split("#")[0];
  assert.ok(fs.existsSync(path.join(__dirname, "../..", relative)), file);
}

test("journey findings retain actionable steps, ranked gaps and repository evidence", () => {
  const journeys = loadBaseline("journeys.json");
  assert.ok(journeys.length);
  assert.equal(new Set(journeys.map(journey => journey.name)).size, journeys.length);
  for (const journey of journeys) {
    assert.ok(journey.name && journey.area && journey.evidence.length, journey.name);
    assert.ok(["Done", "In development", "Planned", "Deferred"].includes(journey.status), journey.name);
    if (journey.status === "In development") assert.ok(journey.owner && journey.steps.length, journey.name);
    journey.evidence.forEach(checkEvidence);
    for (const finding of journey.gaps) {
      assert.ok(finding.gap && finding.why && finding.fix, journey.name);
      assert.ok(["High", "Medium", "Low"].includes(finding.impact), journey.name);
      assert.ok(["Quick", "Moderate", "Difficult"].includes(finding.difficulty), journey.name);
    }
  }
});

test("collection overview covers ten Bibles and confirmed fields have traceable collection evidence", () => {
  const bibles = loadBaseline("bibles.json");
  const names = ["Company", "Brand", "Character", "Product", "Service", "Location", "Audience", "Marketing", "Campaign", "Content"];
  assert.deepEqual(bibles.map(bible => bible.name).sort(), names.sort());
  for (const bible of bibles) {
    assert.ok(bible.source, bible.name);
    for (const field of bible.fields) {
      assert.ok(field.name && field.section && field.use, bible.name);
      assert.ok(Number.isInteger(field.rank) && field.rank >= 1 && field.rank <= 5, field.name);
      assert.ok(["Confirmed", "Partial", "Unverified", "No known path"].includes(field.status), field.name);
      if (field.status === "Confirmed" || field.status === "Partial") {
        assert.ok(field.where, field.name);
        checkEvidence(field.evidence);
      }
    }
  }
});
