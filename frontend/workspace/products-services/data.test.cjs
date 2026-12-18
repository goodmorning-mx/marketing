const assert = require("node:assert/strict");
const test = require("node:test");
const { qualifies, filterOfferings } = require("./data.js");

const offerings = [
  { id: "p1", kind: "product", name: "Coffee" },
  { id: "s1", kind: "service", name: "Consulting" },
  { id: "legacy", name: "Productivity coaching" },
  { id: "blank", kind: "product", name: "   " },
];

test("only a nonblank name and explicit product or service kind qualify", () => {
  assert.equal(qualifies(offerings[0]), true);
  assert.equal(qualifies(offerings[1]), true);
  assert.equal(qualifies(offerings[2]), false);
  assert.equal(qualifies(offerings[3]), false);
  assert.deepEqual(filterOfferings(offerings).map((item) => item.id), ["p1", "s1", "legacy", "blank"]);
  assert.deepEqual(filterOfferings(offerings, "product", "complete").map((item) => item.id), ["p1"]);
  assert.deepEqual(filterOfferings(offerings, "all", "incomplete").map((item) => item.id), ["legacy", "blank"]);
});
