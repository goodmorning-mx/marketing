const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'onboarding-preview/index.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'onboarding-preview/preview.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'onboarding-preview/preview.css'), 'utf8');
const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');

test('manual preview is directly served without workspace authentication or provider code', () => {
  assert.match(html, /href="\/workspace\/workspace\.css"/);
  assert.match(html, /src="\/onboarding-preview\/preview\.js"/);
  assert.doesNotMatch(html, /auth\.js|workspace\/onboarding\/setup\.js|workspace\/workspace\.js/);
  assert.match(html, /id="start-manual"/);
  assert.match(html, /Set up with AI/);
  assert.match(html, /disabled aria-disabled="true"/);
  assert.doesNotMatch(script, /fetch\s*\(|XMLHttpRequest|sendBeacon|GMAuth|openrouter/i);
  assert.match(dockerfile, /COPY onboarding-preview \/usr\/share\/nginx\/html\/onboarding-preview/);
});

test('preview keeps a versioned browser-local draft and exposes clearing', () => {
  assert.match(script, /gm-manual-onboarding-preview-v1/);
  assert.match(script, /localStorage\.setItem\(STORAGE_KEY/);
  assert.match(script, /localStorage\.removeItem\(STORAGE_KEY\)/);
  assert.match(html, /id="clear-draft"/);
});

test('six provisional steps and bilingual labels are present', () => {
  assert.match(script, /const names = \["Company", "Brand identity", "Brand voice and audience", "Products and services", "Business context", "Review"\]/);
  assert.match(script, /const namesEs = \["Empresa", "Identidad de marca", "Voz de marca y audiencia", "Productos y servicios", "Contexto del negocio", "Revisión"\]/);
  assert.match(css, /\.manual-preview \.stepper\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(script, /b\.disabled = i > draft\.step/);
  assert.match(script, /"Review your Bible drafts"/);
  assert.match(script, /"Revisa tus borradores de Biblia"/);
  assert.match(script, /addBible\(c\.bCompany/);
  assert.match(script, /addBible\(c\.bBrand/);
  assert.match(script, /addBible\(c\.bAudience/);
  assert.match(script, /addBible\(c\.bProducts/);
  assert.match(script, /addBible\(c\.bBusiness/);
  assert.match(script, /addBible\(c\.bMarketing/);
});
