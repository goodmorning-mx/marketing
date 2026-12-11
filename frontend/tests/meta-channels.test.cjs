const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const workspace = path.join(__dirname, '..', 'workspace');
const source = fs.readFileSync(path.join(workspace, 'meta-channels.js'), 'utf8');
const admin = path.join(__dirname, '..', 'admin', 'meta-setup');
const setupSource = fs.readFileSync(path.join(admin, 'setup.js'), 'utf8');

test('Channels mounts the real workspace connection controls', () => {
  const html = fs.readFileSync(path.join(workspace, 'channels', 'index.html'), 'utf8');
  assert.match(html, /<script\s+src="\/workspace\/meta-channels\.js(?:\?[^"]*)?"\s+defer/);
  assert.match(html, /id="meta-connection-list"/);
  assert.match(html, /id="meta-connection-feedback"[^>]*role="status"/);
  assert.match(html, /data-inline-signin/);
  assert.match(html, /id="channels-signin-form"/);
  assert.doesNotMatch(html, /meta-integration-setup|meta-operator|Meta app secret|Save DEV settings|\/admin\/meta-setup\//);
  assert.doesNotMatch(source, /\/admin\/meta-integration|meta-operator/);
  assert.match(source, /facebook\.png/);
  assert.match(source, /instagram-gradient\.png/);
  assert.match(source, /link\.href = "\/workspace\/connections-guide\/"/);
});

async function renderChannels(responses = [], pathname = '/workspace/channels/') {
  const calls = [];
  const events = {};
  const element = (tagName) => ({
    tagName,
    children: [],
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
    addEventListener(name, callback) { this[name] = callback; },
  });
  const host = element('div');
  const feedback = element('div');
  const navigations = [];
  const storage = new Map();
  vm.runInNewContext(source, {
    window: {GMAuth: {
      identity: {email: 'dev-operator@example.test', roles: ['owner'], permissions: ['marketing:write']},
      async request(route, options = {}) {
        calls.push([route, options.method || 'GET']);
        if (options.method === 'POST') return responses.shift();
        return {ok: true, async json() {
          return {connections: [], configured: {facebook: true, instagram: true}, instagram_methods: {facebook_page: true}};
        }};
      },
    }},
    URL,
    sessionStorage: {setItem: (key, value) => storage.set(key, value)},
    location: {pathname, assign: url => navigations.push(url)},
    document: {
      documentElement: {lang: 'en'},
      querySelector(selector) {
        return {'#meta-connection-list': host, '#meta-connection-feedback': feedback}[selector] || null;
      },
      createElement: element,
      addEventListener(name, callback) { (events[name] ||= []).push(callback); },
    },
  });
  if (pathname === '/workspace/onboarding/') await new Promise(setImmediate);
  else await Promise.all(events['goodmarketing:account-ready'].map((ready) => ready()));
  const facebook = host.children[0].children[2].children[0];
  const instagram = host.children[1].children[2].children[1];
  return {facebook, instagram, calls, feedback, storage, navigations};
}

test('Channels loads customer connections only even for a designated operator with owner access', async () => {
  const {facebook, instagram, calls} = await renderChannels();
  assert.deepEqual(calls, [['/workspace/meta/connections', 'GET']]);
  assert.equal(facebook.textContent, 'Connect Facebook');
  assert.equal(instagram.textContent, 'Connect Instagram · Linked Facebook Page');
  assert.equal(facebook.disabled, undefined);
  assert.equal(instagram.disabled, undefined);
});

const linkedStart = ['/workspace/meta/connections/instagram/start?method=facebook_page', 'POST'];
const refresh = ['/auth/session/refresh', 'POST'];
const expired = {status: 401, ok: false, json: async () => ({})};

test('an idle Instagram Connect refreshes the session and starts the same linked Page login', async () => {
  const url = 'https://www.facebook.com/dialog/oauth';
  const state = 'A'.repeat(43);
  const {instagram, calls, storage, navigations} = await renderChannels([
    expired, {ok: true}, {ok: true, json: async () => ({authorization_url: url, state})},
  ]);
  await instagram.click();
  assert.deepEqual(calls.slice(1), [linkedStart, refresh, linkedStart]);
  assert.deepEqual(navigations, [url]);
  assert.deepEqual(JSON.parse(storage.get('gm-meta-connection-attempt')), {platform: 'instagram', method: 'facebook_page', state});
});

test('inline onboarding uses the same provider flow and remembers the return screen', async () => {
  const url = 'https://www.facebook.com/dialog/oauth';
  const state = 'A'.repeat(43);
  const {facebook, calls, storage, navigations} = await renderChannels([
    {ok: true, json: async () => ({authorization_url: url, state})},
  ], '/workspace/onboarding/');
  await facebook.click();
  assert.deepEqual(calls, [
    ['/workspace/meta/connections', 'GET'],
    ['/workspace/meta/connections/facebook/start', 'POST'],
  ]);
  assert.deepEqual(navigations, [url]);
  assert.deepEqual(JSON.parse(storage.get('gm-meta-connection-attempt')), {
    platform: 'facebook', state, returnToOnboarding: true,
  });
});

test('selecting the authorized Facebook Page returns to the originating inline setup', async () => {
  const state = 'A'.repeat(43);
  const navigations = [];
  const calls = [];
  const back = {dataset: {}};
  const choices = {replaceChildren(...items) { this.items = items; }};
  const rows = {'#meta-oauth-callback': {querySelector: () => back}, '#meta-oauth-status': {}, '#meta-oauth-pages': choices};
  vm.runInNewContext(source, {
    window: {},
    location: {
      host: 'dev.marketing.goodmorning.mx', pathname: '/workspace/channels/oauth/',
      search: '?code=fixture&state=' + state, replace: path => navigations.push(path),
    },
    history: {replaceState() {}},
    sessionStorage: {
      getItem: () => JSON.stringify({platform: 'facebook', state, returnToOnboarding: true}),
      removeItem() {},
    },
    URLSearchParams,
    document: {
      documentElement: {lang: 'en'},
      querySelector: selector => rows[selector],
      createElement: () => ({addEventListener(_event, handler) { this.click = handler; }}),
    },
    async fetch(url) {
      calls.push(new URL(url).pathname);
      return {ok: true, json: async () => ({pages: [{id: 'fixture-page', name: 'Fixture Page'}]})};
    },
  });
  await new Promise(setImmediate);
  assert.equal(back.href, '/workspace/onboarding/');
  assert.equal(choices.items[0].textContent, 'Fixture Page');
  await choices.items[0].click();
  assert.deepEqual(calls, ['/workspace/meta/connections/oauth', '/workspace/meta/connections/facebook/pages']);
  assert.deepEqual(navigations, ['/workspace/onboarding/']);
});

test('an expired Instagram session returns the button to retry without starting authorization', async () => {
  for (const responses of [[expired, expired], [expired, {ok: true}, expired]]) {
    const expected = responses.length === 2 ? [linkedStart, refresh] : [linkedStart, refresh, linkedStart];
    const {instagram, calls, storage, navigations, feedback} = await renderChannels(responses);
    await instagram.click();
    assert.deepEqual(calls.slice(1), expected);
    assert.deepEqual(navigations, []);
    assert.equal(storage.size, 0);
    assert.equal(instagram.disabled, false);
    assert.match(feedback.textContent, /session expired/i);
  }
});

test('the existing dedicated admin route hosts the operator form directly', () => {
  const html = fs.readFileSync(path.join(admin, 'index.html'), 'utf8');
  assert.match(html, /<script src="\/admin\/meta-setup\/setup\.js" defer/);
  assert.match(html, /id="meta-integration-setup"[^>]*hidden/);
  assert.match(html, /id="meta-operator-access-status"[^>]*role="status"/);
  assert.match(html, /<form[^>]*id="meta-operator-form"[^>]*method="post"/);
  assert.match(html, /name="client_secret"[^>]*type="password"/);
  assert.match(html, /name="ig_page_config_id"[^>]*aria-describedby="meta-ig-config-help"/);
  assert.match(html, /Instagram stays not ready while this is blank/);
  assert.doesNotMatch(html, /http-equiv="refresh"|\/workspace\/channels\/#meta-integration-setup/);
});

async function operatorAccess(responses) {
  const accessStatus = {hidden: false, textContent: ''};
  const signIn = {hidden: true};
  const saveStatus = {textContent: ''};
  const setupStatus = {};
  const panel = {
    hidden: true,
    querySelector(selector) {
      const match = selector.match(/data-setup-status="([^"]+)"/);
      return setupStatus[match[1]] ||= {textContent: ''};
    },
  };
  const submit = {disabled: false};
  let submitForm;
  const form = {
    elements: {
      client_id: {value: '123'}, client_secret: {value: 'synthetic-form-value'},
      fb_config_id: {value: '456'}, ig_page_config_id: {value: ''},
    },
    querySelector() { return submit; },
    addEventListener(_event, callback) { submitForm = () => callback({preventDefault() {}}); },
    reset() {},
  };
  const calls = [];
  vm.runInNewContext(setupSource, {
    window: {},
    location: {host: 'dev.marketing.goodmorning.mx'},
    document: {
      documentElement: {lang: 'en'},
      querySelector(selector) {
        return {
          '#meta-integration-setup': panel, '#meta-operator-access-status': accessStatus,
          '#meta-operator-signin': signIn, '#meta-operator-form': form, '#meta-operator-status': saveStatus,
        }[selector];
      },
    },
    async fetch(url, options) {
      calls.push({url, options});
      const [status, data] = responses.shift();
      return {status, ok: status >= 200 && status < 300, async json() { return data; }};
    },
  });
  await new Promise(setImmediate);
  return {accessStatus, signIn, panel, setupStatus, saveStatus, form, calls, submitForm};
}

test('operator access denial leaves the form hidden and prevents submission', async () => {
  const {accessStatus, panel, calls, submitForm} = await operatorAccess([[403, {detail: {code: 'operator_not_designated'}}]]);
  assert.equal(accessStatus.hidden, false);
  assert.match(accessStatus.textContent, /not designated/i);
  assert.equal(panel.hidden, true);
  assert.equal(calls.length, 1);
  await submitForm();
  assert.equal(calls.length, 1);
});

test('a signed-out operator can sign in and return to the dedicated page', async () => {
  const {accessStatus, signIn, panel, calls} = await operatorAccess([[401, {}], [401, {}]]);
  assert.equal(panel.hidden, true);
  assert.equal(signIn.hidden, false);
  assert.match(accessStatus.textContent, /return to this page/i);
  assert.equal(calls[1].options.method, 'POST');
  assert.equal(new URL(calls[1].url).pathname, '/auth/session/refresh');
});

test('eligible operator saves Facebook-only settings with the exact DEV callback and sees readiness', async () => {
  const {accessStatus, panel, setupStatus, saveStatus, form, calls, submitForm} = await operatorAccess([
    [401, {}], [200, {}],
    [200, {client_id_present: false, client_secret_present: false, facebook_ready: false, instagram_page_ready: false}],
    [200, {client_id_present: true, client_secret_present: true, facebook_ready: true, instagram_page_ready: false}],
  ]);
  assert.equal(accessStatus.hidden, true);
  assert.equal(panel.hidden, false);
  assert.equal(setupStatus.facebook.textContent, 'Not ready');
  await submitForm();
  const {url, options} = calls.at(-1);
  assert.equal(url, 'https://api.dev.marketing.goodmorning.mx/admin/meta-integration');
  assert.equal(options.method, 'PUT');
  assert.equal(options.credentials, 'include');
  assert.equal(options.cache, 'no-store');
  const payload = JSON.parse(options.body);
  assert.equal(payload.ig_page_config_id, '');
  assert.equal(payload.fb_redirect_uri, 'https://dev.marketing.goodmorning.mx/workspace/channels/oauth/');
  assert.equal(payload.ig_redirect_uri, payload.fb_redirect_uri);
  assert.equal(form.elements.client_secret.value, '');
  assert.match(saveStatus.textContent, /Settings saved/i);
  assert.equal(setupStatus['client-id'].textContent, 'Ready');
  assert.equal(setupStatus.secret.textContent, 'Ready');
  assert.equal(setupStatus.facebook.textContent, 'Ready');
  assert.equal(setupStatus.instagram.textContent, 'Not ready');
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

test('DEV Page-linked callback logs only recognized permission names and the unknown count', async () => {
  const state = 'A'.repeat(43);
  for (const [hostname, method, emits] of [
    ['dev.marketing.goodmorning.mx', 'facebook_page', true],
    ['marketing.goodmorning.mx', 'facebook_page', false],
    ['dev.marketing.goodmorning.mx', 'unified', false],
  ]) {
    const entries = [];
    const status = {};
    vm.runInNewContext(source, {
      window: {},
      URLSearchParams,
      location: {hostname, host: hostname, search: '?code=synthetic&state=' + state, pathname: '/workspace/channels/oauth/'},
      history: {replaceState() {}},
      sessionStorage: {
        getItem: () => JSON.stringify({platform: 'instagram', method, state}),
        removeItem() {},
      },
      console: {info: (...fields) => entries.push(fields)},
      document: {
        documentElement: {lang: 'en'},
        querySelector: selector => selector === '#meta-oauth-status' ? status : {},
      },
      fetch: async () => ({ok: false, status: 400, json: async () => ({detail: {
        code: 'permissions_unsupported',
        permission_diagnostic: {recognized: ['synthetic-private-text', 'pages_manage_posts'], unknown_count: 1},
      }})}),
    });
    await new Promise(setImmediate);
    assert.deepEqual(entries, emits ? [['DEV Instagram extra permissions', 'pages_manage_posts', 'Unrecognized count', 1]] : []);
    assert.match(status.textContent, /outside the GoodMarketing setup/);
  }
});

test('DEV Page-linked callback exposes only allowlisted provider diagnostic stages', async () => {
  const state = 'A'.repeat(43);
  for (const [hostname, method, detail, expectedStage] of [
    ['dev.marketing.goodmorning.mx', 'facebook_page', {diagnostic_stage: 'permission_inspection'}, 'permission_inspection'],
    ['dev.marketing.goodmorning.mx', 'facebook_page', {diagnostic_stage: 'provider_redirect_error'}, 'provider_api_error'],
    ['dev.marketing.goodmorning.mx', 'facebook_page', {}, 'provider_api_error'],
    ['marketing.goodmorning.mx', 'facebook_page', {diagnostic_stage: 'permission_inspection'}, undefined],
    ['dev.marketing.goodmorning.mx', 'unified', {diagnostic_stage: 'permission_inspection'}, undefined],
    ['dev.marketing.goodmorning.mx', 'facebook_page', {diagnostic_stage: 'https://private.invalid'}, 'provider_api_error'],
  ]) {
    const status = {dataset: {}};
    vm.runInNewContext(source, {
      window: {}, URLSearchParams,
      location: {hostname, host: hostname, search: '?code=synthetic&state=' + state, pathname: '/workspace/channels/oauth/'},
      history: {replaceState() {}},
      sessionStorage: {getItem: () => JSON.stringify({platform: 'instagram', method, state}), removeItem() {}},
      console: {info() {}},
      document: {documentElement: {lang: 'en'}, querySelector: selector => selector === '#meta-oauth-status' ? status : {}},
      fetch: async () => ({ok: false, status: 502, json: async () => ({detail})}),
    });
    await new Promise(setImmediate);
    assert.equal(status.dataset.diagnosticStage || undefined, expectedStage);
    assert.match(status.textContent, /Meta authorization could not be completed/);
  }
});

test('DEV Page-linked provider redirect errors set a fixed stage without parsing provider text', () => {
  for (const [hostname, method, expectedStage] of [
    ['dev.marketing.goodmorning.mx', 'facebook_page', 'provider_redirect_error'],
    ['marketing.goodmorning.mx', 'facebook_page', undefined],
    ['dev.marketing.goodmorning.mx', 'unified', undefined],
  ]) {
    const status = {dataset: {}};
    vm.runInNewContext(source, {
      window: {}, URLSearchParams,
      location: {hostname, host: hostname, search: '?error=temporarily_unavailable&error_description=private', pathname: '/workspace/channels/oauth/'},
      history: {replaceState() {}},
      sessionStorage: {getItem: () => JSON.stringify({platform: 'instagram', method, state: 'unused'}), removeItem() {}},
      document: {documentElement: {lang: 'en'}, querySelector: selector => selector === '#meta-oauth-status' ? status : {}},
      fetch() { assert.fail('redirect errors must not contact the API'); },
    });
    assert.equal(status.dataset.diagnosticStage || undefined, expectedStage);
    assert.doesNotMatch(status.textContent, /private/);
  }
});
