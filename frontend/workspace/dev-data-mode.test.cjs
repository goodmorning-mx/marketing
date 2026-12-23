const assert = require("node:assert/strict");
const test = require("node:test");
const mode = require("./dev-data-mode.js");

test("demo mode supplies isolated product, service, incomplete and overview fixtures", () => {
  const offerings = mode.payloadFor("demo", "/workspace/offerings").offerings;
  assert.deepEqual(offerings.map(({ kind }) => kind), ["product", "service", undefined, "product"]);
  assert.equal(offerings[2].name, "Legacy incomplete offering");
  assert.equal(offerings.every((item) => !Object.hasOwn(item, "photo")), true);
  assert.equal(mode.payloadFor("demo", "/workspace/campaigns").campaigns[0].name, "Demo campaign plan");
  assert.equal(mode.payloadFor("demo", "/workspace/campaigns").campaigns[0].is_dev_demo, true);
  assert.equal(mode.payloadFor("demo", "/workspace/analytics?platform=instagram&view=account&period=7d").account.metrics.reach, 2480);
  assert.equal(mode.payloadFor("demo", "/workspace/analytics?platform=facebook&view=content").content[0].title, "Demo published post");
});

test("no-data mode returns empty catalog, campaign, account, and content results", () => {
  assert.deepEqual(mode.payloadFor("empty", "/workspace/offerings").offerings, []);
  assert.deepEqual(mode.payloadFor("empty", "/workspace/campaigns").campaigns, []);
  assert.equal(mode.payloadFor("empty", "/workspace/analytics").account, null);
  assert.deepEqual(mode.payloadFor("empty", "/workspace/analytics?view=content").content, []);
  assert.equal(mode.payloadFor("real", "/workspace/offerings"), null);
});

test("data mode UI is limited to development hosts", () => {
  assert.equal(mode.isDevelopmentHost("dev.marketing.goodmorning.mx"), true);
  assert.equal(mode.isDevelopmentHost("localhost"), true);
  assert.equal(mode.isDevelopmentHost("marketing.goodmorning.mx"), false);
});
