const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const destinations = [
  ['media-gallery', 'Media Gallery', 'Galería multimedia'],
  ['create-content', 'Create Content', 'Crear contenido'],
  ['paid-ads', 'Paid Ads', 'Anuncios pagados'],
];
const workspacePages = [];
function collect(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, item.name);
    if (item.isDirectory()) collect(file);
    else if (item.name === 'index.html') workspacePages.push(file);
  }
}
collect(path.join(root, 'workspace'));

test('each workspace navigation has all three destinations after existing links', () => {
  for (const file of workspacePages) {
    const html = fs.readFileSync(file, 'utf8');
    const nav = html.match(/<nav class="side-nav"[\s\S]*?<\/nav>/)?.[0];
    if (!nav) continue;
    assert.match(html, /\/auth\.js\?v=workspace-navigation-2/, file);
    assert.match(html, /\/workspace\/workspace\.css\?v=sidebar-grip-1/, file);
    const paths = [...nav.matchAll(/href="(\/workspace\/[^"]+\/)"/g)].map((match) => match[1]);
    assert.deepEqual(paths.slice(-3), destinations.map(([slug]) => `/workspace/${slug}/`), file);
  }
});

test('new destinations are authenticated shell pages with localized active links and headings', () => {
  for (const [slug, en, es] of destinations) {
    const html = fs.readFileSync(path.join(root, 'workspace', slug, 'index.html'), 'utf8');
    assert.match(html, /src="\/auth\.js/);
    assert.match(html, /class="app-shell"/);
    assert.match(html, new RegExp(`<a class="active" aria-current="page" href="/workspace/${slug}/">`));
    assert.match(html, new RegExp(`<h1[^>]*data-en="${en}" data-es="${es}"`));
    assert.match(html, /class="workspace-shortcut"/);
  }
});

test('navigation order uses scoped storage with pointer, touch, and keyboard drag controls', () => {
  const auth = fs.readFileSync(path.join(root, 'auth.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'workspace/workspace.css'), 'utf8');
  assert.match(auth, /goodmarketing:\$\{identity\.organization_id\}:\$\{identity\.user_id\}:\$\{name\}/);
  assert.match(auth, /workspace-navigation-order/);
  assert.match(auth, /JSON\.parse\(localStorage\.getItem/);
  assert.match(auth, /Array\.isArray\(saved\)/);
  assert.match(auth, /new Set\(saved\.filter/);
  assert.match(auth, /rowById\.has\(id\)/);
  assert.match(auth, /side-nav-drag-handle/);
  assert.match(auth, /addEventListener\('pointerdown'/);
  assert.match(auth, /addEventListener\('pointermove'/);
  assert.match(auth, /addEventListener\('pointerup'/);
  assert.match(auth, /addEventListener\('pointercancel'/);
  assert.match(auth, /setPointerCapture/);
  assert.match(auth, /aria-pressed/);
  assert.match(auth, /ArrowUp/);
  assert.match(auth, /ArrowDown/);
  assert.match(auth, /event\.key === 'Escape'/);
  assert.match(auth, /aria-live/);
  assert.match(auth, /nav\.insertBefore/);
  assert.match(css, /\.side-nav-drag-handle/);
  assert.match(css, /touch-action:none/);
  assert.doesNotMatch(auth, /side-nav-move/);
  assert.doesNotMatch(css, /side-nav-move/);
});

test('nginx normalizes the three direct routes and protects workspace pages', () => {
  const nginx = fs.readFileSync(path.join(root, 'nginx.conf'), 'utf8');
  for (const [slug] of destinations) assert.match(nginx, new RegExp(`location = /workspace/${slug} \\{ return 301 /workspace/${slug}/; \\}`));
  assert.match(nginx, /location \/workspace\/ \{\s*auth_request \/_gm_auth_check;/);
});
