const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const dataPath = path.join(__dirname, "../dev/architecture/data.json");
const map = JSON.parse(fs.readFileSync(dataPath, "utf8"));

test("architecture snapshot has seven distinct domains and unique component IDs", () => {
  assert.equal(map.schemaVersion, 1);
  assert.equal(map.groups.length, 7);
  const groupIds = new Set(map.groups.map((group) => group.id));
  assert.equal(groupIds.size, map.groups.length);

  const nodeIds = new Set(map.nodes.map((node) => node.id));
  assert.equal(nodeIds.size, map.nodes.length);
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
