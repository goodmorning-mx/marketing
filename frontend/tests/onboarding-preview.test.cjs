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

test('preview keeps a versioned browser-local draft and exposes clearing', () => {
  assert.match(script, /gm-manual-onboarding-preview-v1/);
  assert.match(script, /localStorage\.setItem\(STORAGE_KEY/);
  assert.match(script, /localStorage\.removeItem\(STORAGE_KEY\)/);
  assert.match(html, /id="clear-draft"/);
  assert.match(script, /companyBible:\{id:makeId\(\),entityType:companyTemplate\.entityType,version:companyTemplate\.version,status:"Draft",lastUpdated:/);
  assert.match(script, /confirmations\.push\(\{values:coreValues\(\),revision:draft\.companyBible\.version,confirmedAt:new Date\(\)\.toISOString\(\),context:"local-preview"\}\)/);
  assert.doesNotMatch(script, /ownerId|accountId|verifiedBy|verifier:/i);
});

test('six provisional steps and bilingual labels are present', () => {
  assert.match(script, /const names = \["Company", "Brand identity", "Brand voice and audience", "Products and services", "Business context", "Review"\]/);
  assert.match(script, /const namesEs = \["Empresa", "Identidad de marca", "Voz de marca y audiencia", "Productos y servicios", "Contexto del negocio", "Revisión"\]/);
  assert.match(css, /@media\(max-width:900px\)/);
  assert.match(css, /@media\(max-width:520px\)/);
  assert.match(css, /\.manual-preview #stepper\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /flex:1 1 0;width:auto;min-width:0;grid-template-columns:28px;justify-items:center/);
  assert.match(css, /\.wizard-heading\{gap:10px;flex-wrap:wrap\}/);
  assert.match(script, /b\.disabled=i>draft\.step/);
  assert.match(script, /"Review your Bible drafts"/);
  assert.match(script, /"Revisa tus borradores de Biblia"/);
  assert.match(script, /addBible\(host,c\.bCompany/);
  assert.match(script, /addBible\(host,c\.bBrand/);
  assert.match(script, /addBible\(host,c\.bAudience/);
  assert.match(script, /addBible\(host,c\.bProducts/);
  assert.match(script, /addBible\(host,c\.bBusiness/);
  assert.match(script, /addBible\(host,c\.bMarketing/);
  assert.match(script, /name:"What name do customers know your business by\?"/);
  assert.match(script, /name:"¿Qué nombre conocen tus clientes\?"/);
  assert.ok(script.includes('const coreValues=()=>Object.fromEntries(companyTemplate.coreFields'));
  assert.match(script, /customerTypes:\[\]/);
  assert.match(script, /\["individuals","businesses","government","other"\]/);
  assert.match(script, /draft\.offerings\.push\(\{id:makeId\(\),kind:"",name:"",photo:""\}\)/);
  assert.match(script, /button\.disabled=!coreComplete\(\)\|\|isConfirmed\(\)/);
});

test('optional values remain unset and offering drafts require an explicit type and name', () => {
  assert.match(script, /sameName:false/);
  assert.match(script, /formality:null/);
  assert.match(script, /const qualifies=o=>Boolean\(\(o\.kind==="product"\|\|o\.kind==="service"\)&&String\(o\.name\|\|""\)\.trim\(\)\)/);
  assert.match(script, /photo:\s*""/);
  assert.match(script, /delivery:\[\],location:"",representative:"",goal:""/);
});

test('optional images are reduced and stored only in the browser-local draft', () => {
  assert.match(script, /canvas\.toDataURL\("image\/webp",\.75\)/);
  assert.match(script, /data\.length>170000/);
  assert.match(script, /localStorage\.setItem\(STORAGE_KEY/);
  assert.doesNotMatch(script, /XMLHttpRequest|sendBeacon|GMAuth|openrouter|\/api\//i);
});
