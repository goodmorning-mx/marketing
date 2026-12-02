const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const workspace = path.join(__dirname, '..', 'workspace');
const source = fs.readFileSync(path.join(workspace, 'meta-channels.js'), 'utf8');

test('Channels mounts the real workspace connection controls', () => {
  const html = fs.readFileSync(path.join(workspace, 'channels', 'index.html'), 'utf8');
  assert.match(html, /<script\s+src="\/workspace\/meta-channels\.js(?:\?[^"]*)?"\s+defer/);
  assert.match(html, /id="meta-connection-list"/);
  assert.match(html, /id="meta-connection-feedback"[^>]*role="status"/);
  assert.match(html, /data-inline-signin/);
  assert.match(html, /id="channels-signin-form"/);
  assert.match(html, /id="meta-integration-setup"[^>]*hidden/);
  assert.match(source, /facebook\.png/);
  assert.match(source, /instagram-gradient\.png/);
  assert.match(source, /\/workspace\/channels\/oauth\//);
  assert.match(source, /link\.href = "\/workspace\/connections-guide\/"/);
});

function callback(search, platform, language = 'en') {
  const status = {textContent: ''};
  const attempts = [];
  const replacements = [];
  const stateRemovals = [];
  vm.runInNewContext(source, {
    window: {},
    location: {search, pathname: '/workspace/channels/oauth/'},
    history: {replaceState(_a, _b, next) { replacements.push(next); }},
    sessionStorage: {
      getItem() { return JSON.stringify({platform, state: 'A'.repeat(43)}); },
      removeItem(key) { stateRemovals.push(key); },
    },
    URLSearchParams,
    document: {
      documentElement: {lang: language},
      querySelector(selector) {
        return selector === '#meta-oauth-callback' ? {} : selector === '#meta-oauth-status' ? status : null;
      },
    },
    fetch(...args) { attempts.push(args); throw new Error('Unexpected request'); },
  });
  assert.deepEqual(replacements, ['/workspace/channels/oauth/']);
  assert.deepEqual(stateRemovals, ['gm-meta-connection-attempt']);
  assert.deepEqual(attempts, []);
  return status.textContent;
}

test('canceled Meta consent displays safe retry guidance without contacting the API', () => {
  for (const platform of ['facebook', 'instagram']) {
    const status = callback('?error=access_denied&error_description=provider-only-detail', platform);
    assert.match(status, /canceled|cancelled/i);
    assert.doesNotMatch(status, /provider-only-detail/);
  }
});

test('a mismatched callback state cannot start a token exchange', () => {
  const status = callback('?code=synthetic&state=' + 'B'.repeat(43), 'instagram', 'es');
  assert.match(status, /venció|caducó|inválid/i);
});
