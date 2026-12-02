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
  assert.match(html, /id="meta-operator-access-status"[^>]*role="status"[^>]*hidden/);
  assert.match(source, /facebook\.png/);
  assert.match(source, /instagram-gradient\.png/);
  assert.match(source, /\/workspace\/channels\/oauth\//);
  assert.match(source, /link\.href = "\/workspace\/connections-guide\/"/);
  assert.match(html, /name="ig_page_config_id"[^>]*aria-describedby="meta-ig-config-help"/);
  assert.match(html, /Instagram stays not ready while this is blank/);
});

async function operatorAccess(statusCode, detail = {}) {
  const accessStatus = {hidden: true, textContent: ''};
  const setupStatus = {};
  const panel = {
    hidden: true,
    querySelector(selector) {
      const match = selector.match(/data-setup-status="([^"]+)"/);
      return setupStatus[match?.[1]] ||= {textContent: ''};
    },
    scrollIntoView() {},
  };
  const events = {};
  const host = {replaceChildren() {}};
  const response = {
    status: statusCode,
    ok: statusCode >= 200 && statusCode < 300,
    async json() { return this.ok ? {
      client_id_present: true, client_secret_present: true,
      facebook_ready: true, instagram_page_ready: true,
    } : {detail}; },
  };
  vm.runInNewContext(source, {
    window: {GMAuth: {identity: {email: 'TheSkyeWilson@gmail.com'}, async request() { return response; }}},
    location: {search: '', hash: '#meta-integration-setup'},
    document: {
      documentElement: {lang: 'en'},
      querySelector(selector) {
        return {
          '#meta-oauth-callback': null,
          '#meta-connection-list': host,
          '#meta-integration-setup': panel,
          '#meta-operator-access-status': accessStatus,
          '#meta-operator-form': null,
          '#meta-connection-feedback': null,
          '#channels-signin-form': null,
        }[selector] ?? null;
      },
      addEventListener(name, callback) { (events[name] ||= []).push(callback); },
    },
    URLSearchParams,
  });
  await events['goodmarketing:account-ready'][0]();
  return {accessStatus, panel, setupStatus};
}

test('operator access denial identifies the signed-in account without exposing settings', async () => {
  const {accessStatus, panel} = await operatorAccess(403, {code: 'operator_not_designated'});
  assert.equal(accessStatus.hidden, false);
  assert.match(accessStatus.textContent, /TheSkyeWilson@gmail\.com/);
  assert.match(accessStatus.textContent, /not designated/i);
  assert.equal(panel.hidden, true);
});

test('eligible operator sees individual readiness indicators and secure setup panel', async () => {
  const {accessStatus, panel, setupStatus} = await operatorAccess(200);
  assert.equal(accessStatus.hidden, true);
  assert.equal(panel.hidden, false);
  assert.equal(setupStatus['client-id'].textContent, 'Ready');
  assert.equal(setupStatus.secret.textContent, 'Ready');
  assert.equal(setupStatus.facebook.textContent, 'Ready');
  assert.equal(setupStatus.instagram.textContent, 'Ready');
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
