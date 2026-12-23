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

test('manual preview stays signed out, local, and AI-disabled', () => {
  assert.match(html, /href="\/workspace\/workspace\.css"/);
  assert.match(html, /src="\/onboarding-preview\/preview\.js\?v=\d+"/);
  assert.doesNotMatch(html, /auth\.js|workspace\/onboarding\/setup\.js|workspace\/workspace\.js/);
  assert.match(html, /id="start-manual"/);
  assert.match(html, /Set up with AI/);
  assert.match(html, /disabled aria-disabled="true"/);
  assert.match(script, /fetch\("\/templates\/bibles\/company\/profile\.json", \{ credentials: "omit" \}\)/);
  assert.match(script, /localStorage\.setItem\(STORAGE_KEY/);
  assert.doesNotMatch(script, /XMLHttpRequest|sendBeacon|GMAuth|openrouter|\/api\//i);
  assert.match(dockerfile, /COPY onboarding-preview \/usr\/share\/nginx\/html\/onboarding-preview/);
  assert.match(dockerfile, /COPY templates\/bibles\/company \/usr\/share\/nginx\/html\/templates\/bibles\/company/);
  assert.equal(companyTemplate.entityType, 'Company');
  assert.deepEqual(companyTemplate.coreFields.map((field) => field.key), ['commercialName', 'description', 'companyType', 'primaryCustomer']);
  assert.equal(companyTemplate.legalNameInference, false);
  assert.deepEqual(companyTemplate, repositoryCompanyTemplate);
});

test('Company save accepts only a name while explicit confirmation keeps four core answers', () => {
  assert.match(script, /gm-manual-onboarding-preview-v1/);
  assert.match(script, /nameRequired:/);
  assert.match(script, /disabled=!draft\.companyName\.trim\(\)/);
  assert.match(script, /coreFields\.map\(/);
  assert.match(script, /confirmations\.push\(\{values:coreValues\(\),revision:draft\.companyBible\.version/);
  assert.match(script, /revision===draft\.companyBible\.version/);
  assert.match(script, /commercialName|primaryCustomer/);
  assert.match(script, /companyName:"Business name"/);
  assert.match(script, /offerType:"What do you offer\?"/);
  assert.match(script, /moreCompany:"More company details"/);
  const companyStep = script.slice(script.indexOf('function renderCompany('), script.indexOf('function colorHex('));
  const offeringsStep = script.slice(script.indexOf('function renderOfferings('), script.indexOf('function addValues('));
  assert.ok(companyStep.indexOf('input("companyName"') < companyStep.indexOf('input("description"'), 'business description follows business name');
  assert.ok(companyStep.indexOf('input("description"') < companyStep.indexOf('c().moreCompany'), 'business description is outside More company details');
  assert.doesNotMatch(companyStep, /choiceGroup\(c\(\)\.offerType/);
  assert.match(offeringsStep, /choiceGroup\(c\(\)\.offerType/);
  assert.match(html, /id="clear-draft"/);
});

test('additional company details are bilingual, optional, saved, and reviewed', () => {
  const companyStep = script.slice(script.indexOf('function renderCompany('), script.indexOf('function colorHex('));
  for (const field of [
    ['yearEstablished', 'Year established', 'Año de fundación', '#year-established'],
    ['founders', 'Founder(s)', 'Fundador(es)', '#company-founders'],
    ['employeeCount', 'Number of employees', 'Número de empleados', '#employee-count'],
    ['website', 'Website', 'Sitio web', '#company-website']
  ]) {
    const [key, en, es, selector] = field;
    assert.match(script, new RegExp(`${key}:""`));
    assert.ok(script.includes(`${key}:"${en}"`), `missing English label for ${key}`);
    assert.ok(script.includes(`${key}:"${es}"`), `missing Spanish label for ${key}`);
    assert.ok(companyStep.includes(`input("${key}"`), `${key} is rendered in Company details`);
    assert.ok(script.includes(`[c().${key},draft.${key}]`), `${key} appears in Company review`);
    assert.ok(script.includes(`[c().${key},"${selector}"]`), `${key} can be edited from optional gaps`);
  }
});

test('six bilingual steps keep brand, audience, offerings, and context separate', () => {
  assert.match(script, /steps:\["Company","Brand","Audience","Products and services","Business context","Review"\]/);
  assert.match(script, /steps:\["Empresa","Marca","Audiencia","Productos y servicios","Contexto del negocio","Revisión"\]/);
  for (const text of ['How do you sound?', 'Mostly casual', 'Balanced', 'Mostly formal', 'Visual style', 'Price position', 'Approach', 'Which customers?', 'What do they want?', 'What matters when they buy?', 'What are these answers based on?', 'Language name']) assert.ok(script.includes(text), `missing requested copy: ${text}`);
  for (const text of ['¿Cómo se expresa tu marca?', 'Mayormente informal', 'Equilibrada', 'Mayormente formal', '¿Qué clientes?', '¿Qué buscan?', '¿En qué se basan estas respuestas?', 'Nombre del idioma']) assert.ok(script.includes(text), `missing Spanish copy: ${text}`);
  assert.match(script, /function renderBrand\(/);
  assert.match(script, /function renderAudience\(/);
  assert.match(script, /function renderOfferings\(/);
  assert.match(script, /function renderContext\(/);
  assert.match(script, /function renderReview\(/);
  assert.match(script, /btn\(c\(\)\.returnReview/);
});

test('formality and audience migrations preserve old information without false defaults', () => {
  assert.match(script, /formality:null/);
  assert.match(script, /old\.formality===0\)draft\.formality="casual"/);
  assert.match(script, /old\.formality===4\)draft\.formality="formal"/);
  assert.match(script, /draft\.legacyFormality=old\.formality/);
  assert.match(script, /Previous tone choices|Tonos anteriores/);
  assert.match(script, /A previous voice answer is preserved/);
  assert.match(script, /draft\.tones=Array\.isArray\(old\.tones\)\?old\.tones:\(old\.tone\?\[old\.tone\]:\[\]\)/);
  assert.match(script, /draft\.audienceSpecific=old\.customer/);
  assert.match(script, /draft\.desiredOutcome="other";draft\.outcomeOther=String\(old\.desiredOutcome\)/);
  assert.match(script, /draft\.languages=\[\.\.\.new Set/);
  assert.match(script, /draft\.formality\?c\(\)\[draft\.formality\]:""/);
  assert.ok(script.includes("{products:c().product,services:c().service,both:c().both})[draft.companyType]"));
});

test('audience profile attributes claims and excludes unanswered buying factors', () => {
  assert.match(script, /function audienceProfile\(/);
  assert.match(script, /sourceEstimate:"You estimate"/);
  assert.match(script, /sourceConversations:"As you report it, customer conversations suggest"/);
  assert.match(script, /sourceUnspecified:"Source unspecified"/);
  assert.match(script, /value&&value!=="unknown"/);
  assert.match(script, /they want to \$\{outcome\.toLowerCase\(\)\}/);
  assert.match(script, /c\(\)\[key\]\.toLowerCase\(\)\} is \$\{c\(\)\[value\]\.toLowerCase\(\)\}/);
  assert.match(script, /audienceText\(\)/);
  assert.match(script, /audienceProfile\(\)/);
});

test('brand colors, repeatable offerings, languages, and review destinations remain editable', () => {
  for (const token of ['suggestedPalette', 'getImageData', 'colorButton(color)', 'function addColor', 'draft.palette.splice(index,1)', 'photos:[]', 'item.difference', 'draft.offerings.push', 'serviceAreas', 'goalTimeframe', 'custom-language-name', 'toLocaleLowerCase', '#add-offering']) assert.ok(script.includes(token), `missing preview feature: ${token}`);
  assert.match(script, /image is analyzed on this device and is not saved or uploaded/);
  assert.match(script, /\["visualStyle",c\(\)\.visualStyle/);
  assert.match(script, /\["pricePosition",c\(\)\.pricePosition/);
  assert.match(script, /\["approach",c\(\)\.approach/);
  assert.match(script, /\.closest\("details"\)\.open=true/);
  assert.match(script, /\$\("step-content"\)\.querySelector\(selector\)/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media\(max-width:520px\)/);
  assert.match(css, /\.review-gaps/);
});

test('redesigned DEV preview preserves the signed-out boundary and catalog storage', () => {
  const design = fs.readFileSync(path.join(root, 'onboarding-preview/next/index.html'), 'utf8');
  const designScript = fs.readFileSync(path.join(root, 'onboarding-preview/next/design.js'), 'utf8');
  const designCss = fs.readFileSync(path.join(root, 'onboarding-preview/next/design.css'), 'utf8');

  assert.match(design, /Development preview\. Registration and payment are simulated\. Use sample information\./);
  assert.match(design, /href="\/onboarding-preview\/index\.html"/);
  assert.match(design, /href="\/onboarding-preview\/next\/design\.css\?v=\d+"/);
  assert.match(design, /src="\/onboarding-preview\/next\/design\.js\?v=\d+"/);
  assert.doesNotMatch(design, /src="[^"]*(?:auth\.js|workspace\/onboarding\/setup\.js|workspace\/workspace\.js)/);
  assert.doesNotMatch(designScript, /\bfetch\(|XMLHttpRequest|sendBeacon|GMAuth|\/api\//i);
  assert.match(designScript, /indexedDB\.open\("goodmarketing-onboarding-preview", 1\)/);
  assert.match(designScript, /indexedDB\.open\("goodmarketing-onboarding-profile-preview", profileVersion\)/);
  assert.match(designScript, /\["dev\.marketing\.goodmorning\.mx", "localhost", "127\.0\.0\.1", "\[::1\]"\]\.includes\(window\.location\.hostname\)/);
  assert.match(designScript, /if \(!developmentPreview\) return/);
  assert.match(design, /data-preview-next hidden/);

  for (const step of ['company', 'brand', 'products', 'marketing', 'channels', 'media', 'review']) {
    assert.match(design, new RegExp('data-step="' + step + '"'));
  }
  assert.match(design, /data-company-review-details/);
  assert.match(designScript, /function renderCompanyReview\(\)/);
  assert.match(designScript, /Math\.round\(group\.weight \* providedCount \/ group\.rows\.length\)/);
  assert.match(designScript, /defaultIndex: -1/);
  assert.match(designScript, /data-overview-open-source/);
  assert.match(design, /Overall Strength/);
  assert.match(designCss, /flex-wrap:wrap/);
  for (const asset of ['gsap.min.js', 'accordion-gallery.js', 'liquid-slider.js']) {
    assert.ok(design.includes(`/onboarding-preview/next/${asset}?v=`), `missing preview asset: ${asset}`);
    assert.ok(fs.existsSync(path.join(root, 'onboarding-preview/next', asset)), `asset missing from preview: ${asset}`);
    assert.ok(design.indexOf(`/onboarding-preview/next/${asset}?v=`) < design.indexOf('/onboarding-preview/next/design.js?v='), `asset must load before the preview: ${asset}`);
  }
  assert.match(designCss, /font-family:'Instrument Sans'/);
  assert.match(designCss, /\[data-theme=dark\]/);
});
