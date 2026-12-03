const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'onboarding-preview/index.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'onboarding-preview/preview.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'onboarding-preview/preview.css'), 'utf8');
const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
const companyTemplate = JSON.parse(fs.readFileSync(path.join(root, 'templates/bibles/company/profile.json'), 'utf8'));
const repositoryCompanyTemplate = JSON.parse(fs.readFileSync(path.join(root, '..', 'templates/bibles/company/profile.json'), 'utf8'));

test('manual preview is directly served without workspace authentication or provider code', () => {
  assert.match(html, /href="\/workspace\/workspace\.css"/);
  assert.match(html, /src="\/onboarding-preview\/preview\.js"/);
  assert.doesNotMatch(html, /auth\.js|workspace\/onboarding\/setup\.js|workspace\/workspace\.js/);
  assert.match(html, /id="start-manual"/);
  assert.match(html, /Set up with AI/);
  assert.match(html, /disabled aria-disabled="true"/);
  assert.match(script, /fetch\("\/templates\/bibles\/company\/profile\.json", \{ credentials: "omit" \}\)/);
  assert.doesNotMatch(script, /XMLHttpRequest|sendBeacon|GMAuth|openrouter|\/api\//i);
  assert.match(dockerfile, /COPY onboarding-preview \/usr\/share\/nginx\/html\/onboarding-preview/);
  assert.match(dockerfile, /COPY templates\/bibles\/company \/usr\/share\/nginx\/html\/templates\/bibles\/company/);
  assert.equal(companyTemplate.entityType, 'Company');
  assert.deepEqual(companyTemplate.coreFields.map((field) => field.key), ['commercialName', 'description', 'companyType', 'primaryCustomer']);
  assert.equal(companyTemplate.legalNameInference, false);
  assert.deepEqual(companyTemplate, repositoryCompanyTemplate);
});

test('drafts retain the browser-local key and Company identity with legacy tone migration', () => {
  assert.match(script, /gm-manual-onboarding-preview-v1/);
  assert.match(script, /localStorage\.setItem\(STORAGE_KEY/);
  assert.match(script, /localStorage\.removeItem\(STORAGE_KEY\)/);
  assert.match(html, /id="clear-draft"/);
  assert.match(script, /companyBible:\{id:makeId\(\),entityType:companyTemplate\.entityType,version:1,status:"Draft",lastUpdated:/);
  assert.match(script, /draft\.tones=Array\.isArray\(old\.tones\)\?old\.tones:\(old\.tone\?\[old\.tone\]:\[\]\)/);
  assert.match(script, /item\.kind=kind\.value;persist\(\)/);
  assert.match(script, /photos:\[\]/);
  assert.match(script, /confirmations\.push\(\{values:coreValues\(\),revision:draft\.companyBible\.version,confirmedAt:new Date\(\)\.toISOString\(\),context:"local-preview"\}\)/);
  assert.doesNotMatch(script, /ownerId|accountId|verifiedBy|verifier:/i);
});

test('the six steps remain bilingual and audience answers have one edit destination', () => {
  assert.match(script, /steps:\["Company","Brand identity","Brand voice and audience","Products and services","Business context","Review"\]/);
  assert.match(script, /steps:\["Empresa","Identidad de marca","Voz de marca y audiencia","Productos y servicios","Contexto del negocio","Revisión"\]/);
  assert.match(script, /b\.disabled=i>draft\.step/);
  assert.match(script, /reviewTitle:"Review your Bible drafts"/);
  assert.match(script, /reviewTitle:"Revisa tus borradores de Biblia"/);
  assert.match(script, /makeInput\("customer",c\(\)\.customer,true,\{id:"audience-label"\}\)/);
  assert.match(script, /makeInput\("desiredOutcome",c\(\)\.desiredOutcome,true,\{id:"audience-outcome"\}\)/);
  assert.match(script, /choices\("audienceScope"/);
  assert.match(script, /\[c\(\)\.audienceTitle,draft\.customer\]/);
  assert.match(script, /button\(c\(\)\.returnReview/);
});

test('optional enrichment stays local, editable, and does not alter the Company draft requirement', () => {
  for (const token of ['industry-options', 'industryOther', 'suggestColors', 'getImageData', 'palette', 'max:3', 'addProduct', 'addService', 'difference', 'reachLevels', 'serviceAreas', 'languages', 'goalTimeframe', 'review-gaps']) {
    assert.ok(script.includes(token), `missing preview feature: ${token}`);
  }
  assert.match(script, /if\(!draft\.companyName\.trim\(\)\)/);
  assert.match(script, /disabled=!draft\.companyName\.trim\(\)/);
  assert.match(script, /companyBible:\{\.\.\.clean\(\)\.companyBible,\.\.\.\(old\.companyBible\|\|\{\}\)\}/);
  assert.match(script, /credentials: "omit"/);
  assert.doesNotMatch(script, /fetch\([^)]*(?:POST|method)|sendBeacon|XMLHttpRequest|\/api\//i);
  assert.match(css, /@media\(max-width:520px\)/);
  assert.match(css, /\.offering-detail:not\(\[open\]\) summary/);
  assert.match(css, /\.review-gaps/);
});
